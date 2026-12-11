import { createHash, randomBytes } from "node:crypto";

export const GUIDE_LEASE_MS = 5 * 60 * 1000;
export const GUIDE_MAX_FAILURES = 3;
export const TRIAL_REDEMPTION_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export type GuideActor = { uid: string; emailVerified: boolean };
export type GuideEntitlement = {
  source: "trial" | "paid";
  cycleId: string;
  startsAt: string;
  endsAt: string;
};
export type GuideReservation = {
  uid: string;
  cycleKey: string;
  cycleId: string;
  requestId: string;
  inputHash: string;
  jobId: string;
  leaseExpiresAt: string;
};
export type GuideRecord = {
  id: string;
  uid: string;
  cycleId: string;
  requestId: string;
  inputHash: string;
  completedAt: string;
  payload: Record<string, unknown>;
};
export type GuideCycle = {
  schemaVersion: 1;
  uid: string;
  source: "trial" | "paid";
  cycleId: string;
  startsAt: string;
  endsAt: string;
  state: "available" | "reserved" | "completed";
  reservation: GuideReservation | null;
  result: { reportId: string; requestId: string; inputHash: string } | null;
  lastFailure: { requestId: string; inputHash: string; code: string; at: string } | null;
  failureCount: number;
};
export type GuideTransaction = {
  /** Must compare the grant with trusted trial / verified billing records. */
  authorize: (actor: GuideActor, entitlement: GuideEntitlement) => Promise<void>;
  getCycle: (key: string) => Promise<GuideCycle | null>;
  putCycle: (key: string, cycle: GuideCycle) => void;
  getReport: (id: string, uid: string) => Promise<GuideRecord | null>;
  createReport: (id: string, report: GuideRecord) => void;
  getTrialRedemption: (emailFingerprint: string) => Promise<{ uid: string; expiresAt: string } | null>;
  putTrialRedemption: (emailFingerprint: string, redemption: { uid: string; expiresAt: string }) => void;
};
export type GuideLedgerStore = {
  /** Real stores must check current Firebase Auth state, not a form boolean. */
  verifyActor: (actor: GuideActor) => Promise<{ emailFingerprint: string }>;
  assertIssuanceReady: () => void | Promise<void>;
  transaction: <T>(work: (transaction: GuideTransaction) => Promise<T>) => Promise<T>;
  readReport: (id: string, uid: string) => Promise<GuideRecord | null>;
  listReports: (uid: string, limit: number) => Promise<GuideRecord[]>;
};

export class GuideCreditError extends Error {
  constructor(public readonly code: string, message: string, public readonly status = 409) {
    super(message);
    this.name = "GuideCreditError";
  }
}

const validUid = (uid: string) => /^[-A-Za-z0-9_]{12,128}$/.test(uid);
const validId = (id: string) => /^[A-Za-z0-9_-]{16,128}$/.test(id);
export const guideCycleKey = (uid: string, grant: GuideEntitlement) =>
  createHash("sha256").update(uid + "\0" + grant.source + "\0" + grant.cycleId).digest("hex");
export const paidCycleDocumentId = (cycleId: string) => createHash("sha256").update(cycleId).digest("hex");

function validateGrant(actor: GuideActor, grant: GuideEntitlement, now: number) {
  if (!validUid(actor.uid) || actor.emailVerified !== true)
    throw new GuideCreditError("EMAIL_VERIFICATION_REQUIRED", "이메일 소유 확인을 완료한 뒤 AI 가이드를 이용해 주세요.", 403);
  if (!grant || !["trial", "paid"].includes(grant.source) || !/^[A-Za-z0-9:_-]{1,160}$/.test(grant.cycleId))
    throw new GuideCreditError("ENTITLEMENT_REQUIRED", "사용 가능한 이용권을 확인할 수 없습니다.", 403);
  if (grant.source === "trial" && grant.cycleId !== "trial")
    throw new GuideCreditError("INVALID_TRIAL_CYCLE", "체험 크레딧은 계정당 한 번 제공됩니다.", 403);
  const start = Date.parse(grant.startsAt), end = Date.parse(grant.endsAt);
  if (!Number.isFinite(now) || !Number.isFinite(start) || !Number.isFinite(end) || start > now || end <= now || end <= start)
    throw new GuideCreditError("CYCLE_EXPIRED", "현재 이용 기간에 사용할 수 있는 크레딧이 없습니다.", 403);
}

function matchesCycle(cycle: GuideCycle, actor: GuideActor, grant: GuideEntitlement) {
  if (cycle.schemaVersion !== 1 || !["available", "reserved", "completed"].includes(cycle.state) || !Number.isInteger(cycle.failureCount) || cycle.failureCount < 0 || cycle.uid !== actor.uid || cycle.source !== grant.source || cycle.cycleId !== grant.cycleId || cycle.startsAt !== grant.startsAt || cycle.endsAt !== grant.endsAt)
    throw new GuideCreditError("CYCLE_MISMATCH", "이용권 기간을 다시 확인해 주세요.", 409);
}

export type GuideReservationResult =
  | { status: "reserved"; reservation: GuideReservation }
  | { status: "running"; jobId: string; leaseExpiresAt: string }
  | { status: "completed"; reportId: string };

/** AI calls happen only AFTER this transaction commits, never in its callback. */
export async function reserveGuideCredit(
  store: GuideLedgerStore,
  actor: GuideActor,
  grant: GuideEntitlement,
  input: { requestId: string; inputHash: string },
  now = Date.now(),
): Promise<GuideReservationResult> {
  validateGrant(actor, grant, now);
  if (!validId(input.requestId) || !/^[a-f0-9]{64}$/.test(input.inputHash))
    throw new GuideCreditError("INVALID_REQUEST", "가이드 요청 식별자를 확인해 주세요.", 400);
  await store.assertIssuanceReady();
  const identity = await store.verifyActor(actor);
  if (!/^[a-f0-9]{64}$/.test(identity.emailFingerprint))
    throw new GuideCreditError("VERIFIED_IDENTITY_REQUIRED", "이메일 확인 정보를 다시 확인해 주세요.", 403);
  const key = guideCycleKey(actor.uid, grant);
  // Reusing this ID if Firestore retries the transaction is intentional.
  const reservation: GuideReservation = {
    uid: actor.uid, cycleKey: key, cycleId: grant.cycleId,
    requestId: input.requestId, inputHash: input.inputHash,
    jobId: randomBytes(32).toString("hex"),
    leaseExpiresAt: new Date(now + GUIDE_LEASE_MS).toISOString(),
  };
  return store.transaction(async (transaction) => {
    await transaction.authorize(actor, grant);
    const existing = await transaction.getCycle(key);
    const redemption = grant.source === "trial" ? await transaction.getTrialRedemption(identity.emailFingerprint) : null;
    if (redemption && !Number.isFinite(Date.parse(redemption.expiresAt)))
      throw new GuideCreditError("REDEMPTION_STATE", "체험 사용 기록을 확인해 주세요.", 503);
    if (redemption && Date.parse(redemption.expiresAt) > now && redemption.uid !== actor.uid)
      throw new GuideCreditError("TRIAL_ALREADY_LINKED", "이 이메일의 체험 AI 가이드는 기존 계정에 연결되어 있습니다. 운영팀에 확인해 주세요.", 403);
    let failures = existing?.failureCount ?? 0;
    if (existing) {
      matchesCycle(existing, actor, grant);
      if (existing.state === "completed" && existing.result) {
        if (existing.result.requestId === input.requestId && existing.result.inputHash === input.inputHash)
          return { status: "completed", reportId: existing.result.reportId };
        throw new GuideCreditError("CREDIT_USED", "이번 이용 기간의 AI 가이드를 이미 만들었습니다. 완성한 보고서는 계속 열람할 수 있습니다.", 402);
      }
      if (existing.state === "reserved" && existing.reservation) {
        const prior = existing.reservation;
        if (prior.requestId === input.requestId && prior.inputHash !== input.inputHash)
          throw new GuideCreditError("IDEMPOTENCY_CONFLICT", "같은 요청으로 다른 내용을 제출할 수 없습니다.");
        if (Date.parse(prior.leaseExpiresAt) > now) {
          if (prior.requestId === input.requestId)
            return { status: "running", jobId: prior.jobId, leaseExpiresAt: prior.leaseExpiresAt };
          throw new GuideCreditError("GUIDE_IN_PROGRESS", "이미 가이드를 만들고 있습니다. 완료 후 확인해 주세요.");
        }
        failures += 1;
      }
      if (existing.lastFailure?.requestId === input.requestId && existing.lastFailure.inputHash !== input.inputHash)
        throw new GuideCreditError("IDEMPOTENCY_CONFLICT", "다른 조건으로 다시 만들 때는 새 요청을 시작해 주세요.");
    }
    if (failures >= GUIDE_MAX_FAILURES)
      throw new GuideCreditError("RETRY_LIMIT", "보고서 생성이 반복해서 실패했습니다. 크레딧은 차감하지 않았으며, 운영팀 확인 후 다시 이용할 수 있습니다.", 429);
    if (grant.source === "trial" && (!redemption || Date.parse(redemption.expiresAt) <= now))
      transaction.putTrialRedemption(identity.emailFingerprint, { uid: actor.uid, expiresAt: new Date(now + TRIAL_REDEMPTION_RETENTION_MS).toISOString() });
    transaction.putCycle(key, {
      schemaVersion: 1, uid: actor.uid, source: grant.source, cycleId: grant.cycleId,
      startsAt: grant.startsAt, endsAt: grant.endsAt, state: "reserved", reservation,
      result: null, lastFailure: existing?.lastFailure ?? null, failureCount: failures,
    });
    return { status: "reserved", reservation };
  });
}

function sameReservation(cycle: GuideCycle, reservation: GuideReservation) {
  return cycle.uid === reservation.uid && cycle.cycleId === reservation.cycleId &&
    cycle.state === "reserved" && cycle.reservation?.jobId === reservation.jobId &&
    cycle.reservation.requestId === reservation.requestId && cycle.reservation.inputHash === reservation.inputHash;
}

export async function completeGuideCredit(
  store: GuideLedgerStore,
  reservation: GuideReservation,
  payload: Record<string, unknown>,
  now = Date.now(),
): Promise<GuideRecord> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload))
    throw new GuideCreditError("INVALID_REPORT", "보고서 내용을 확인할 수 없습니다.", 502);
  const encoded = JSON.stringify(payload);
  if (Buffer.byteLength(encoded, "utf8") > 750_000)
    throw new GuideCreditError("REPORT_TOO_LARGE", "보고서 저장 크기를 초과했습니다.", 502);
  const report: GuideRecord = {
    id: reservation.jobId, uid: reservation.uid, cycleId: reservation.cycleId,
    requestId: reservation.requestId, inputHash: reservation.inputHash,
    completedAt: new Date(now).toISOString(), payload: JSON.parse(encoded),
  };
  return store.transaction(async (transaction) => {
    const cycle = await transaction.getCycle(reservation.cycleKey);
    const existing = await transaction.getReport(report.id, reservation.uid);
    if (existing) {
      if (existing.uid !== reservation.uid || existing.requestId !== reservation.requestId || existing.inputHash !== reservation.inputHash)
        throw new GuideCreditError("REPORT_OWNERSHIP_MISMATCH", "보고서 소유 정보를 확인할 수 없습니다.", 403);
      if (cycle?.state === "completed" && cycle.result?.reportId === existing.id) return existing;
      throw new GuideCreditError("REPORT_STATE_MISMATCH", "보고서 저장 상태를 확인해 주세요.");
    }
    if (!cycle || !sameReservation(cycle, reservation))
      throw new GuideCreditError("STALE_RESERVATION", "다른 요청이 이 크레딧을 사용 중입니다. 상태를 다시 확인해 주세요.");
    if (Date.parse(reservation.leaseExpiresAt) <= now)
      throw new GuideCreditError("RESERVATION_EXPIRED", "보고서 생성 시간이 초과되었습니다. 다시 시도해 주세요.");
    transaction.createReport(report.id, report);
    transaction.putCycle(reservation.cycleKey, {
      ...cycle, state: "completed", reservation: null,
      result: { reportId: report.id, requestId: report.requestId, inputHash: report.inputHash },
      lastFailure: null,
    });
    return report;
  });
}

/** Only a trusted server job may release its matching reservation. */
export async function releaseGuideCredit(
  store: GuideLedgerStore,
  reservation: GuideReservation,
  reasonCode: string,
  now = Date.now(),
) {
  const code = /^[A-Z0-9_]{1,64}$/.test(reasonCode) ? reasonCode : "GENERATION_FAILED";
  await store.transaction(async (transaction) => {
    const cycle = await transaction.getCycle(reservation.cycleKey);
    if (!cycle || !sameReservation(cycle, reservation)) return;
    transaction.putCycle(reservation.cycleKey, {
      ...cycle, state: "available", reservation: null, result: null,
      failureCount: cycle.failureCount + 1,
      lastFailure: { requestId: reservation.requestId, inputHash: reservation.inputHash, code, at: new Date(now).toISOString() },
    });
  });
}

export async function getOwnedGuide(store: GuideLedgerStore, uid: string, reportId: string) {
  if (!validUid(uid) || !/^[a-f0-9]{64}$/.test(reportId)) return null;
  const report = await store.readReport(reportId, uid);
  return report?.uid === uid ? report : null;
}

export type GuideCreditStatus = {
  state: "available" | "running" | "completed" | "expired" | "review_required";
  creditAvailable: boolean;
  remaining: 0 | 1;
  failureCount: number;
  reportId: string | null;
  leaseExpiresAt: string | null;
};

export async function getGuideCreditStatus(
  store: GuideLedgerStore,
  actor: GuideActor,
  grant: GuideEntitlement,
  now = Date.now(),
): Promise<GuideCreditStatus> {
  try { validateGrant(actor, grant, now); }
  catch (error) {
    if (error instanceof GuideCreditError && error.code === "CYCLE_EXPIRED")
      return { state: "expired", creditAvailable: false, remaining: 0, failureCount: 0, reportId: null, leaseExpiresAt: null };
    throw error;
  }
  const identity = await store.verifyActor(actor);
  return store.transaction(async (transaction) => {
    await transaction.authorize(actor, grant);
    const cycle = await transaction.getCycle(guideCycleKey(actor.uid, grant));
    const redemption = grant.source === "trial" ? await transaction.getTrialRedemption(identity.emailFingerprint) : null;
    if (redemption && Date.parse(redemption.expiresAt) > now && redemption.uid !== actor.uid)
      throw new GuideCreditError("TRIAL_ALREADY_LINKED", "이 이메일의 체험 AI 가이드는 기존 계정에 연결되어 있습니다. 운영팀에 확인해 주세요.", 403);
    if (!cycle) return { state: "available", creditAvailable: true, remaining: 1, failureCount: 0, reportId: null, leaseExpiresAt: null };
    matchesCycle(cycle, actor, grant);
    if (cycle.state === "completed")
      return { state: "completed", creditAvailable: false, remaining: 0, failureCount: cycle.failureCount, reportId: cycle.result?.reportId ?? null, leaseExpiresAt: null };
    const running = cycle.state === "reserved" && cycle.reservation !== null && Date.parse(cycle.reservation.leaseExpiresAt) > now;
    const failures = cycle.failureCount + (cycle.state === "reserved" && !running ? 1 : 0);
    if (running) return { state: "running", creditAvailable: false, remaining: 1, failureCount: failures, reportId: null, leaseExpiresAt: cycle.reservation!.leaseExpiresAt };
    if (failures >= GUIDE_MAX_FAILURES) return { state: "review_required", creditAvailable: false, remaining: 1, failureCount: failures, reportId: null, leaseExpiresAt: null };
    return { state: "available", creditAvailable: true, remaining: 1, failureCount: failures, reportId: null, leaseExpiresAt: null };
  });
}

export async function listOwnedGuides(store: GuideLedgerStore, uid: string, limit = 20) {
  if (!validUid(uid)) return [];
  const records = await store.listReports(uid, Math.min(50, Math.max(1, Math.floor(limit))));
  return records.filter((report) => report.uid === uid).sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}
