import "server-only";
import { randomBytes } from "node:crypto";
import { getAuth, type Auth } from "firebase-admin/auth";
import { FieldPath, FieldValue, Timestamp, getFirestore, type Firestore, type Transaction } from "firebase-admin/firestore";
import { getLedgerAdminApp } from "../guide/admin-ledger";
import { paidCycleDocumentId } from "../guide/credit-ledger";
import { activePaidGuideEntitlement } from "../billing/firestore";
import { activePaidProjection, verifiedActivePaidGrant } from "../billing/paid-entitlement";
import { billingCycleKey, billingDocumentId, billingEventKey } from "../billing/contracts";
import { readPortOneConfiguration } from "../billing/portone";
import {
  activeTrialMailGrant, deliveryKey, eligibleMailRecipient, MonthlyMailError, recipientFingerprint, validMailUid,
  type MailGrant, type MailIdentity, type MailRecipient, type MailSubscriber, type MailTrial,
} from "./mail-policy";
import type { MonthlyMailStore } from "./mail-worker";

function iso(value: unknown) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  return typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
}
function admin() {
  const app = getLedgerAdminApp();
  if (!app) throw new MonthlyMailError("ADMIN_NOT_CONFIGURED", "월간 이메일 저장소의 서버 인증이 필요합니다.");
  return { db: getFirestore(app), auth: getAuth(app) };
}
async function identity(auth: Auth, uid: string): Promise<MailIdentity | null> {
  if (!validMailUid(uid)) return null;
  try {
    const user = await auth.getUser(uid);
    return { uid: user.uid, email: user.email ?? null, emailVerified: user.emailVerified, disabled: user.disabled };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "auth/user-not-found") return null;
    throw error;
  }
}

/** Reads grant and consent in the same transaction that can reserve a delivery. */
async function readRecipient(db: Firestore, transaction: Transaction, actor: MailIdentity, now: number, discoveredPaid: MailGrant | null): Promise<MailRecipient | null> {
  if (!actor.emailVerified || actor.disabled) return null;
  const subscriberDoc = await transaction.get(db.collection("subscribers").doc(actor.uid));
  if (!subscriberDoc.exists) return null;
  const data = subscriberDoc.data()!;
  if (data.monthlyReportOptIn !== true) return null;
  const subscriber: MailSubscriber = {
    email: typeof data.email === "string" ? data.email : null,
    interestRegions: data.interestRegions, monthlyReportOptIn: data.monthlyReportOptIn, reportCadence: data.reportCadence,
    privacyVersion: data.privacyVersion, privacyAcceptedAt: iso(data.privacyAcceptedAt), revision: subscriberDoc.updateTime!.toDate().toISOString(),
  };
  const owner = await transaction.get(db.collection("owners").doc(actor.uid));
  const ticket: unknown = owner.data()?.ticket;
  let trial: MailTrial | null = null;
  if (typeof ticket === "string" && /^[a-f0-9]{64}$/.test(ticket)) {
    const document = await transaction.get(db.collection("trials").doc(ticket));
    const record = document.data();
    if (record) trial = { ticket, owner: record.owner, plan: record.plan, started: iso(record.started) };
  }
  let grant = activeTrialMailGrant(actor.uid, trial, now);
  if (!grant && discoveredPaid?.source === "paid") {
    const merchant = readPortOneConfiguration(process.env);
    if (!merchant) return null;
    const document = await transaction.get(db.collection("guide_entitlements").doc(actor.uid).collection("cycles").doc(paidCycleDocumentId(discoveredPaid.cycleId)));
    const projection = activePaidProjection(document.data(), actor.uid, now);
    if (!projection || projection.cycleId !== discoveredPaid.cycleId || projection.startsAt !== discoveredPaid.startsAt || projection.endsAt !== discoveredPaid.endsAt) return null;
    // Discovery is insufficient: revocation, payment and grant-event records are
    // read again in this transaction, before a delivery reservation can be written.
    const [cycleBinding, paymentBinding, grantEvent] = await Promise.all([
      transaction.get(db.collection("billing_cycles").doc(billingCycleKey(actor.uid, projection.cycleId))),
      transaction.get(db.collection("billing_payment_bindings").doc(billingDocumentId(projection.paymentId))),
      transaction.get(db.collection("billing_events").doc(billingEventKey({ storeId: merchant.storeId, id: projection.providerEventId }))),
    ]);
    grant = verifiedActivePaidGrant({ uid: actor.uid, now, merchant, projection, cycleBinding: cycleBinding.data(), paymentBinding: paymentBinding.data(), grantEvent: grantEvent.data() });
  }
  return eligibleMailRecipient(actor, subscriber, grant, now);
}

export function monthlyMailStore(): MonthlyMailStore {
  const { db, auth } = admin();
  const deliveries = db.collection("monthly_deliveries");
  const currentRecipient = async (uid: string, now: number) => {
    const actor = await identity(auth, uid);
    if (!actor || !actor.emailVerified || actor.disabled) return null;
    const paid = await activePaidGuideEntitlement(uid);
    return db.runTransaction((transaction) => readRecipient(db, transaction, actor, now, paid), { readOnly: true });
  };
  return {
    async page(cursor, limit) {
      let query = db.collection("subscribers").where("monthlyReportOptIn", "==", true).orderBy(FieldPath.documentId()).limit(limit + 1);
      if (cursor) query = query.startAfter(cursor);
      const snapshot = await query.get();
      return { uids: snapshot.docs.slice(0, limit).map((document) => document.id), more: snapshot.size > limit };
    },
    recipient: currentRecipient,
    async alreadyAttempted(uid, month) { return (await deliveries.doc(deliveryKey(month, uid)).get()).exists; },
    async claim(recipient, draft, now) {
      const actor = await identity(auth, recipient.uid);
      if (!actor) return "ineligible";
      const key = deliveryKey(draft.month, recipient.uid), attemptId = randomBytes(24).toString("hex");
      const ref = deliveries.doc(key);
      return db.runTransaction(async (transaction) => {
        const existing = await transaction.get(ref);
        if (existing.exists) return "duplicate" as const;
        const current = await readRecipient(db, transaction, actor, now, recipient.grant.source === "paid" ? recipient.grant : null);
        if (!current || recipientFingerprint(current) !== recipientFingerprint(recipient)) return "ineligible" as const;
        transaction.create(ref, {
          schemaVersion: 1, uid: recipient.uid, month: draft.month, sourceIssue: draft.sourceIssue, regions: recipient.regions,
          contentHash: draft.contentHash, idempotencyKey: draft.idempotencyKey, attemptId,
          status: "attempting", createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
        });
        return { key, attemptId };
      }, { maxAttempts: 5 });
    },
    async confirm(recipient, now) {
      const current = await currentRecipient(recipient.uid, now);
      return !!current && recipientFingerprint(current) === recipientFingerprint(recipient);
    },
    async settle(claim, outcome) {
      const ref = deliveries.doc(claim.key);
      await db.runTransaction(async (transaction) => {
        const current = await transaction.get(ref);
        const record = current.data();
        if (!record || record.attemptId !== claim.attemptId || record.status !== "attempting")
          throw new MonthlyMailError("DELIVERY_STATE_MISMATCH", "발송 기록 상태를 확인해 주세요.");
        transaction.update(ref, {
          status: outcome.state,
          ...(outcome.state === "accepted" ? { providerId: outcome.providerId } : { outcomeCode: outcome.code }),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }, { maxAttempts: 5 });
    },
  };
}

/** Idempotent and limited to monthly consent; never creates a deleted subscriber. */
export async function unsubscribeMonthly(uid: string) {
  if (!validMailUid(uid)) throw new MonthlyMailError("INVALID_UNSUBSCRIBE", "수신해지 링크를 확인해 주세요.", 400);
  const { db } = admin();
  const ref = db.collection("subscribers").doc(uid);
  await db.runTransaction(async (transaction) => {
    const current = await transaction.get(ref);
    if (current.exists && current.data()?.monthlyReportOptIn === true)
      transaction.update(ref, { monthlyReportOptIn: false, monthlyUpdatedAt: FieldValue.serverTimestamp() });
  }, { maxAttempts: 5 });
}
