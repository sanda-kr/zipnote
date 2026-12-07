import "server-only";
import { createHash } from "node:crypto";
import { applicationDefault, cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import config from "../research/firebase-web.json";
import { normalizeEmail, TRIAL_MS } from "../research/trial-policy";
import { billingCycleKey, billingDocumentId, billingEventKey } from "../billing/contracts";
import { activePaidProjection, verifiedActivePaidGrant } from "../billing/paid-entitlement";
import { readPortOneConfiguration } from "../billing/portone";
import { validMaintenanceSecret } from "./maintenance-auth";
import {
  GuideCreditError,
  paidCycleDocumentId,
  type GuideActor,
  type GuideCycle,
  type GuideEntitlement,
  type GuideLedgerStore,
  type GuideRecord,
} from "./credit-ledger";

type AdminConfiguration =
  | { kind: "service-account"; projectId: string; clientEmail: string; privateKey: string }
  | { kind: "adc" };

function configuration(): AdminConfiguration | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (raw) {
    let service: Record<string, unknown>;
    try { service = JSON.parse(raw); }
    catch { throw new GuideCreditError("ADMIN_CONFIGURATION", "AI 이용권 저장소 설정을 확인해 주세요.", 503); }
    if (
      service?.project_id !== config.projectId ||
      typeof service.client_email !== "string" ||
      !/^[^@\s]+@[^@\s]+\.iam\.gserviceaccount\.com$/.test(service.client_email) ||
      typeof service.private_key !== "string" ||
      !service.private_key.includes("BEGIN PRIVATE KEY")
    ) throw new GuideCreditError("ADMIN_CONFIGURATION", "집노트 전용 서버 인증 설정이 필요합니다.", 503);
    return { kind: "service-account", projectId: config.projectId, clientEmail: service.client_email, privateKey: service.private_key.replace(/\\n/g, "\n") };
  }
  // Never silently adopt an unrelated host's default Google credentials.
  if (process.env.ZIPNOTE_FIREBASE_USE_ADC === "true") return { kind: "adc" };
  return null;
}

/** Configuration presence is not a claim that the remote IAM grant was tested. */
export function adminLedgerConfigured() {
  try { return configuration() !== null; } catch { return false; }
}

/** Set only after the authenticated daily maintenance job has been checked. */
export function guideCreditMaintenanceReady() {
  return process.env.ZIPNOTE_GUIDE_RETENTION_CONFIRMED === "true" &&
    validMaintenanceSecret(process.env.CRON_SECRET);
}

function iso(value: unknown) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string" && Number.isFinite(Date.parse(value))) return new Date(value).toISOString();
  return null;
}

async function authorizeEntitlement(db: Firestore, transaction: Transaction, actor: GuideActor, grant: GuideEntitlement) {
  if (grant.source === "trial") {
    const owner = await transaction.get(db.collection("owners").doc(actor.uid));
    const ticket: unknown = owner.data()?.ticket;
    if (typeof ticket !== "string" || !/^[a-f0-9]{64}$/.test(ticket))
      throw new GuideCreditError("TRIAL_OWNERSHIP", "이 계정에 연결된 체험 이용권을 확인해 주세요.", 403);
    const trial = await transaction.get(db.collection("trials").doc(ticket));
    const data = trial.data();
    const started = iso(data?.started);
    if (
      grant.cycleId !== "trial" || data?.owner !== actor.uid || data?.plan !== "trial" ||
      !started || grant.startsAt !== started || grant.endsAt !== new Date(Date.parse(started) + TRIAL_MS).toISOString()
    ) throw new GuideCreditError("TRIAL_OWNERSHIP", "체험 시작일과 이용 기간을 확인해 주세요.", 403);
    return;
  }
  // This collection can only be written by a verified payment webhook/admin.
  // No client plan flag or submitted date grants a paid credit.
  const billing = await transaction.get(db.collection("guide_entitlements").doc(actor.uid).collection("cycles").doc(paidCycleDocumentId(grant.cycleId)));
  const now = Date.now();
  const data = activePaidProjection(billing.data(), actor.uid, now);
  const merchant = readPortOneConfiguration(process.env);
  if (!data || !merchant || data.cycleId !== grant.cycleId || data.startsAt !== grant.startsAt || data.endsAt !== grant.endsAt)
    throw new GuideCreditError("PAID_ENTITLEMENT_REQUIRED", "검증된 결제 주기의 이용권이 필요합니다.", 403);
  // Re-read the original payment bindings and grant in the credit transaction.
  // Discovery before reservation must not authorize a changed or revoked cycle.
  const [cycleBinding, paymentBinding, grantEvent] = await Promise.all([
    transaction.get(db.collection("billing_cycles").doc(billingCycleKey(actor.uid, data.cycleId))),
    transaction.get(db.collection("billing_payment_bindings").doc(billingDocumentId(data.paymentId))),
    transaction.get(db.collection("billing_events").doc(billingEventKey({ storeId: merchant.storeId, id: data.providerEventId }))),
  ]);
  if (!verifiedActivePaidGrant({ uid: actor.uid, now, merchant, projection: data, cycleBinding: cycleBinding.data(), paymentBinding: paymentBinding.data(), grantEvent: grantEvent.data() }))
    throw new GuideCreditError("PAID_ENTITLEMENT_REQUIRED", "검증된 결제 주기의 이용권이 필요합니다.", 403);
}

function adapter(app: App): GuideLedgerStore {
  const db = getFirestore(app);
  const cycles = db.collection("guide_credit_cycles");
  const redemptions = db.collection("guide_trial_redemptions");
  const reports = (uid: string) => db.collection("guide_reports").doc(uid).collection("items");
  return {
    async assertIssuanceReady() {
      if (!guideCreditMaintenanceReady())
        throw new GuideCreditError("GUIDE_MAINTENANCE_REQUIRED", "AI 가이드 자동 생성은 운영 준비 중입니다. 사용권은 차감되지 않았습니다.", 503);
      const health = await db.collection("maintenance_status").doc("guide_redemptions").get();
      const completedAt = iso(health.data()?.completedAt);
      if (!completedAt || Date.parse(completedAt) > Date.now() || Date.parse(completedAt) < Date.now() - 48 * 3600000 || health.data()?.policyVersion !== "2026-12-07")
        throw new GuideCreditError("GUIDE_MAINTENANCE_REQUIRED", "AI 가이드 운영 상태를 확인하고 있습니다. 사용권은 차감되지 않았습니다.", 503);
    },
    async verifyActor(actor) {
      if (!actor.emailVerified)
        throw new GuideCreditError("EMAIL_VERIFICATION_REQUIRED", "이메일 소유 확인이 필요합니다.", 403);
      const user = await getAuth(app).getUser(actor.uid);
      if (user.disabled || !user.emailVerified || !user.email)
        throw new GuideCreditError("EMAIL_VERIFICATION_REQUIRED", "이메일 소유 확인을 완료한 계정으로 이용해 주세요.", 403);
      const email = normalizeEmail(user.email);
      if (!email) throw new GuideCreditError("EMAIL_VERIFICATION_REQUIRED", "인증한 이메일을 확인해 주세요.", 403);
      return { emailFingerprint: createHash("sha256").update(email).digest("hex") };
    },
    async transaction(work) {
      return db.runTransaction(async (transaction) => work({
        authorize: (actor, grant) => authorizeEntitlement(db, transaction, actor, grant),
        getCycle: async (key) => {
          const document = await transaction.get(cycles.doc(key));
          return document.exists ? document.data() as GuideCycle : null;
        },
        putCycle: (key, cycle) => { transaction.set(cycles.doc(key), cycle); },
        getReport: async (id, uid) => {
          const document = await transaction.get(reports(uid).doc(id));
          return document.exists ? document.data() as GuideRecord : null;
        },
        createReport: (id, report) => { transaction.create(reports(report.uid).doc(id), report); },
        getTrialRedemption: async (emailFingerprint) => {
          const document = await transaction.get(redemptions.doc(emailFingerprint));
          if (!document.exists) return null;
          return { uid: String(document.data()?.uid ?? ""), expiresAt: iso(document.data()?.expiresAt) ?? "" };
        },
        putTrialRedemption: (emailFingerprint, redemption) => {
          transaction.set(redemptions.doc(emailFingerprint), {
            uid: redemption.uid, expiresAt: Timestamp.fromDate(new Date(redemption.expiresAt)),
            createdAt: FieldValue.serverTimestamp(), policyVersion: "2026-12-07",
          });
        },
      }), { maxAttempts: 5 });
    },
    async readReport(id, uid) {
      const document = await reports(uid).doc(id).get();
      return document.exists ? document.data() as GuideRecord : null;
    },
    async listReports(uid, limit) {
      const snapshot = await reports(uid).orderBy("completedAt", "desc").limit(limit).get();
      return snapshot.docs.map((document) => document.data() as GuideRecord);
    },
  };
}

export function getLedgerAdminApp(): App | null {
  const setup = configuration();
  if (!setup) return null;
  if (process.env.NODE_ENV === "production" && (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST))
    throw new GuideCreditError("EMULATOR_NOT_ALLOWED", "운영 인증 저장소 설정을 확인해 주세요.", 503);
  try {
    const existing = getApps().find((app) => app.name === "zipnote-guide-ledger");
    if (existing && existing.options.projectId !== config.projectId) throw new Error();
    const app = existing ?? initializeApp({
      projectId: config.projectId,
      credential: setup.kind === "service-account"
        ? cert({ projectId: setup.projectId, clientEmail: setup.clientEmail, privateKey: setup.privateKey })
        : applicationDefault(),
    }, "zipnote-guide-ledger");
    return app;
  } catch {
    throw new GuideCreditError("ADMIN_CONFIGURATION", "AI 이용권 저장소에 연결할 서버 인증을 확인해 주세요.", 503);
  }
}

let cached: GuideLedgerStore | null = null;
export function getAdminLedger(): GuideLedgerStore | null {
  const app = getLedgerAdminApp();
  if (!app) return null;
  cached ??= adapter(app);
  return cached;
}

/** Separate maintenance, independent of mail delivery and model availability. */
export async function purgeExpiredTrialRedemptions(limit = 200) {
  const app = getLedgerAdminApp();
  if (!app) return { enabled: false, removed: 0, moreMayRemain: false };
  const db = getFirestore(app);
  const batchSize = Math.max(1, Math.min(500, Math.floor(limit)));
  const query = db.collection("guide_trial_redemptions").where("expiresAt", "<=", Timestamp.now()).orderBy("expiresAt").limit(batchSize);
  const removed = await db.runTransaction(async (transaction) => {
    const expired = await transaction.get(query);
    for (const document of expired.docs) transaction.delete(document.ref);
    return expired.size;
  }, { maxAttempts: 5 });
  if (removed < batchSize) await db.collection("maintenance_status").doc("guide_redemptions").set({
    completedAt: FieldValue.serverTimestamp(), policyVersion: "2026-12-07", removed,
  });
  return { enabled: true, removed, moreMayRemain: removed === batchSize };
}
