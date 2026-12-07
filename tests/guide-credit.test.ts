import assert from "node:assert/strict";
import test from "node:test";
import {
  completeGuideCredit,
  getGuideCreditStatus,
  getOwnedGuide,
  GUIDE_LEASE_MS,
  TRIAL_REDEMPTION_RETENTION_MS,
  GuideCreditError,
  guideCycleKey,
  listOwnedGuides,
  releaseGuideCredit,
  reserveGuideCredit,
  type GuideActor,
  type GuideCycle,
  type GuideEntitlement,
  type GuideLedgerStore,
  type GuideRecord,
  type GuideReservation,
  type GuideTransaction,
} from "../src/lib/guide/credit-ledger";

const actor = { uid: "firebase_reader_123456789", emailVerified: true };
const grant: GuideEntitlement = { source: "trial", cycleId: "trial", startsAt: "2026-12-07T00:00:00.000Z", endsAt: "2027-01-06T00:00:00.000Z" };
const now = Date.parse("2026-12-08T00:00:00Z");
const input = { requestId: "request_00000000000001", inputHash: "a".repeat(64) };

/** Serial, atomic test store models the transaction contract without credentials. */
class MemoryLedger implements GuideLedgerStore {
  cycles = new Map<string, GuideCycle>();
  reports = new Map<string, GuideRecord>();
  redemptions = new Map<string, { uid: string; expiresAt: string }>();
  authorized = new Map([[actor.uid + "/trial/trial", grant]]);
  verified = new Set([actor.uid]);
  failCommit = false;
  private queue: Promise<unknown> = Promise.resolve();
  assertIssuanceReady() {}
  async verifyActor(current: GuideActor) {
    if (!current.emailVerified || !this.verified.has(current.uid)) throw new GuideCreditError("EMAIL_VERIFICATION_REQUIRED", "확인 필요", 403);
    return { emailFingerprint: "f".repeat(64) };
  }
  transaction<T>(work: (transaction: GuideTransaction) => Promise<T>): Promise<T> {
    const result = this.queue.then(async () => {
      const cycles = structuredClone(this.cycles);
      const reports = structuredClone(this.reports);
      const redemptions = structuredClone(this.redemptions);
      const value = await work({
        authorize: async (current, entitlement) => {
          const actual = this.authorized.get(current.uid + "/" + entitlement.source + "/" + entitlement.cycleId);
          if (!actual || JSON.stringify(actual) !== JSON.stringify(entitlement)) throw new GuideCreditError("ENTITLEMENT_REQUIRED", "저장된 이용권 없음", 403);
        },
        getCycle: async (key) => cycles.get(key) ?? null,
        putCycle: (key, cycle) => { cycles.set(key, structuredClone(cycle)); },
        getReport: async (id, uid) => reports.get(uid + "/" + id) ?? null,
        createReport: (id, report) => {
          const key = report.uid + "/" + id;
          if (reports.has(key)) throw Error("report already exists");
          reports.set(key, structuredClone(report));
        },
        getTrialRedemption: async (key) => redemptions.get(key) ?? null,
        putTrialRedemption: (key, value) => { redemptions.set(key, structuredClone(value)); },
      });
      if (this.failCommit) throw Error("simulated transaction failure");
      this.cycles = cycles;
      this.reports = reports;
      this.redemptions = redemptions;
      return value;
    });
    this.queue = result.then(() => undefined, () => undefined);
    return result;
  }
  async readReport(id: string, uid: string) { return this.reports.get(uid + "/" + id) ?? null; }
  async listReports(uid: string, limit: number) { return [...this.reports.values()].filter((report) => report.uid === uid).sort((a, b) => b.completedAt.localeCompare(a.completedAt)).slice(0, limit); }
}
async function reserved(store: MemoryLedger, request = input, at = now) {
  const result = await reserveGuideCredit(store, actor, grant, request, at);
  assert.equal(result.status, "reserved");
  return result.status === "reserved" ? result.reservation : assert.fail("reservation missing");
}

test("미인증 사용자·저장소가 확인하지 않은 UID·조작한 기간·스스로 만든 유료 주기는 크레딧을 받지 못한다", async () => {
  const store = new MemoryLedger();
  await assert.rejects(reserveGuideCredit(store, { ...actor, emailVerified: false }, grant, input, now), { code: "EMAIL_VERIFICATION_REQUIRED" });
  store.verified.clear();
  await assert.rejects(reserveGuideCredit(store, actor, grant, input, now), { code: "EMAIL_VERIFICATION_REQUIRED" });
  store.verified.add(actor.uid);
  await assert.rejects(reserveGuideCredit(store, actor, { ...grant, endsAt: "2027-02-06T00:00:00.000Z" }, input, now), { code: "ENTITLEMENT_REQUIRED" });
  await assert.rejects(reserveGuideCredit(store, actor, { ...grant, cycleId: "trial-again" }, input, now), { code: "INVALID_TRIAL_CYCLE" });
  await assert.rejects(reserveGuideCredit(store, actor, { ...grant, source: "paid", cycleId: "payment-created-by-client" }, input, now), { code: "ENTITLEMENT_REQUIRED" });
  assert.equal(store.cycles.size, 0);
});

test("동시에 들어온 동일 요청 24개가 하나의 생성만 예약하고 완료 재시도는 같은 보고서를 반환한다", async () => {
  const store = new MemoryLedger();
  const results = await Promise.all(Array.from({ length: 24 }, () => reserveGuideCredit(store, actor, grant, input, now)));
  assert.equal(results.filter((result) => result.status === "reserved").length, 1);
  assert.equal(results.filter((result) => result.status === "running").length, 23);
  const result = results.find((entry) => entry.status === "reserved")!;
  assert.equal(result.status, "reserved");
  if (result.status !== "reserved") return;
  const report = await completeGuideCredit(store, result.reservation, { title: "서울 두 지역 비교", sources: [] }, now + 1000);
  const repeated = await completeGuideCredit(store, result.reservation, { title: "다른 결과로 덮어쓰기 시도" }, now + 2000);
  assert.deepEqual(repeated, report);
  assert.equal(store.reports.size, 1);
  assert.deepEqual(await reserveGuideCredit(store, actor, grant, input, now + 3000), { status: "completed", reportId: report.id });
  await assert.rejects(reserveGuideCredit(store, actor, grant, { ...input, requestId: "request_00000000000002" }, now + 3000), { code: "CREDIT_USED" });
});

test("경합하는 다른 요청이나 같은 키의 다른 입력은 추가 생성을 시작하지 못한다", async () => {
  const store = new MemoryLedger();
  await reserved(store);
  await assert.rejects(reserveGuideCredit(store, actor, grant, { ...input, requestId: "request_00000000000002" }, now), { code: "GUIDE_IN_PROGRESS" });
  await assert.rejects(reserveGuideCredit(store, actor, grant, { ...input, inputHash: "b".repeat(64) }, now), { code: "IDEMPOTENCY_CONFLICT" });
  assert.equal(store.cycles.size, 1);
});

test("실패는 크레딧을 돌려주되 3번 실패하면 운영 확인 전 추가 비용 발생을 막는다", async () => {
  const store = new MemoryLedger();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const reservation = await reserved(store, input, now + attempt * 1000);
    await releaseGuideCredit(store, reservation, "GATEWAY_FAILED", now + attempt * 1000 + 1);
    await releaseGuideCredit(store, reservation, "GATEWAY_FAILED", now + attempt * 1000 + 2);
  }
  const status = await getGuideCreditStatus(store, actor, grant, now + 4000);
  assert.equal(status.state, "review_required");
  assert.equal(status.remaining, 1);
  assert.equal(status.creditAvailable, false);
  assert.equal(status.failureCount, 3);
  await assert.rejects(reserveGuideCredit(store, actor, grant, input, now + 5000), { code: "RETRY_LIMIT", status: 429 });
  assert.equal(store.reports.size, 0);
});

test("시간 초과된 예약은 재시도할 수 있고 이전 작업의 늦은 완료나 해제는 새 작업을 변경하지 못한다", async () => {
  const store = new MemoryLedger();
  const old = await reserved(store);
  const current = await reserved(store, input, now + GUIDE_LEASE_MS + 1);
  assert.notEqual(current.jobId, old.jobId);
  await releaseGuideCredit(store, old, "LATE_FAILURE", now + GUIDE_LEASE_MS + 2);
  assert.equal(store.cycles.get(old.cycleKey)?.reservation?.jobId, current.jobId);
  await assert.rejects(completeGuideCredit(store, old, { text: "늦은 결과" }, now + GUIDE_LEASE_MS + 3), { code: "STALE_RESERVATION" });
  assert.equal((await getGuideCreditStatus(store, actor, grant, now + GUIDE_LEASE_MS + 4)).failureCount, 1);
});

test("예약 만료만 반복해도 3번으로 제한되며 크레딧이 무한 재발급되지 않는다", async () => {
  const store = new MemoryLedger();
  await reserved(store);
  await reserved(store, input, now + GUIDE_LEASE_MS + 1);
  await reserved(store, input, now + 2 * GUIDE_LEASE_MS + 2);
  const time = now + 3 * GUIDE_LEASE_MS + 3;
  await assert.rejects(reserveGuideCredit(store, actor, grant, input, time), { code: "RETRY_LIMIT" });
  assert.equal((await getGuideCreditStatus(store, actor, grant, time)).state, "review_required");
});

test("크레딧 소진과 보고서 기록이 한 트랜잭션이며 저장 실패 시 두 기록 모두 남지 않는다", async () => {
  const store = new MemoryLedger();
  const reservation = await reserved(store);
  store.failCommit = true;
  await assert.rejects(completeGuideCredit(store, reservation, { text: "결과" }, now + 1000), /transaction failure/);
  assert.equal(store.reports.size, 0);
  assert.equal(store.cycles.get(reservation.cycleKey)?.state, "reserved");
  store.failCommit = false;
  await releaseGuideCredit(store, reservation, "PERSIST_FAILED", now + 2000);
  assert.equal((await getGuideCreditStatus(store, actor, grant, now + 3000)).creditAvailable, true);
});

test("기간 직전 예약한 작업은 제한 시간 안에 완료할 수 있고 보고서는 기간 만료 후에도 소유자만 읽는다", async () => {
  const store = new MemoryLedger();
  const end = Date.parse(grant.endsAt);
  const reservation = await reserved(store, input, end - 1000);
  const report = await completeGuideCredit(store, reservation, { text: "완료" }, end + 1000);
  assert.equal((await getGuideCreditStatus(store, actor, grant, end + 2000)).state, "expired");
  assert.equal((await getOwnedGuide(store, actor.uid, report.id))?.id, report.id);
  assert.equal(await getOwnedGuide(store, "different_reader_123456", report.id), null);
  assert.equal((await listOwnedGuides(store, actor.uid)).length, 1);
  await assert.rejects(reserveGuideCredit(store, actor, grant, input, end), { code: "CYCLE_EXPIRED" });
});

test("검증된 다음 결제 주기는 새 1크레딧만 제공하고 이전 미사용분을 더하지 않는다", async () => {
  const store = new MemoryLedger();
  const paid: GuideEntitlement = { source: "paid", cycleId: "billing:invoice_0002", startsAt: "2027-01-06T00:00:00.000Z", endsAt: "2027-02-06T00:00:00.000Z" };
  store.authorized.set(actor.uid + "/paid/" + paid.cycleId, paid);
  const time = Date.parse("2027-01-07T00:00:00Z");
  assert.equal((await getGuideCreditStatus(store, actor, grant, time)).remaining, 0);
  assert.equal((await getGuideCreditStatus(store, actor, paid, time)).remaining, 1);
  const result = await reserveGuideCredit(store, actor, paid, input, time);
  assert.equal(result.status, "reserved");
  if (result.status === "reserved") await completeGuideCredit(store, result.reservation, { title: "다음 주기" }, time + 1000);
  await assert.rejects(reserveGuideCredit(store, actor, paid, { ...input, requestId: "request_00000000000002" }, time + 2000), { code: "CREDIT_USED" });
  assert.equal(store.cycles.get(guideCycleKey(actor.uid, paid))?.state, "completed");
});

test("실패 원인에는 임의 제공자 본문·이메일·비밀값을 기록하지 않는다", async () => {
  const store = new MemoryLedger();
  const reservation: GuideReservation = await reserved(store);
  await releaseGuideCredit(store, reservation, "provider body includes reader@example.com", now + 1000);
  assert.equal(store.cycles.get(reservation.cycleKey)?.lastFailure?.code, "GENERATION_FAILED");
});

test("인증 계정을 삭제하고 같은 이메일의 새 UID를 만들어도 체험 AI를 다시 예약할 수 없다", async () => {
  const store = new MemoryLedger();
  const original = await reserved(store);
  await releaseGuideCredit(store, original, "GENERATION_FAILED", now + 1000);
  const replacement = { uid: "replacement_uid_123456789", emailVerified: true };
  store.verified.delete(actor.uid);
  store.verified.add(replacement.uid);
  store.authorized.set(replacement.uid + "/trial/trial", grant);
  await assert.rejects(reserveGuideCredit(store, replacement, grant, input, now + 2000), { code: "TRIAL_ALREADY_LINKED" });
  assert.equal(store.redemptions.size, 1);
});

test("정리 작업이 준비되지 않은 저장소는 AI 비용 발생 전에 예약을 거절한다", async () => {
  const store = new MemoryLedger();
  store.assertIssuanceReady = () => { throw new GuideCreditError("GUIDE_MAINTENANCE_REQUIRED", "준비 중", 503); };
  await assert.rejects(reserveGuideCredit(store, actor, grant, input, now), { code: "GUIDE_MAINTENANCE_REQUIRED" });
  assert.equal(store.cycles.size, 0);
  assert.equal(store.redemptions.size, 0);
});

test("체험 이메일 중복 방지 기간은 최초 예약부터 365일이며 실패 재시도로 연장되지 않는다", async () => {
  const store = new MemoryLedger();
  const first = await reserved(store);
  const expiry = store.redemptions.get("f".repeat(64))!.expiresAt;
  assert.equal(Date.parse(expiry), now + TRIAL_REDEMPTION_RETENTION_MS);
  await releaseGuideCredit(store, first, "GATEWAY_FAILED", now + 1000);
  await reserved(store, input, now + 2000);
  assert.equal(store.redemptions.get("f".repeat(64))!.expiresAt, expiry);
  const next = { uid: "replacement_uid_123456789", emailVerified: true };
  const later = Date.parse(expiry);
  const fresh: GuideEntitlement = { source: "trial", cycleId: "trial", startsAt: new Date(later).toISOString(), endsAt: new Date(later + 30 * 86400000).toISOString() };
  store.verified.add(next.uid);
  store.authorized.set(next.uid + "/trial/trial", fresh);
  const result = await reserveGuideCredit(store, next, fresh, input, later + 1);
  assert.equal(result.status, "reserved");
  assert.equal(store.redemptions.get("f".repeat(64))!.uid, next.uid);
});
