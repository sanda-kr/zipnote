import "server-only";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getLedgerAdminApp } from "../guide/admin-ledger";
import { paidCycleDocumentId, type GuideEntitlement } from "../guide/credit-ledger";
import {
  BillingError, billingCycleKey, billingDocumentId, billingEventKey, type BillingAuditEvent, type BillingCycleBinding, type BillingOrder,
  type BillingStore, type PaidGuideEntitlement,
} from "./contracts";
import { activePaidProjection, verifiedActivePaidGrant } from "./paid-entitlement";
import { readPortOneConfiguration } from "./portone";

/** No remote operation occurs until transaction() is called with a verified event. */
export function createFirestoreBillingStore(db: Firestore): BillingStore {
  const orders = db.collection("billing_orders");
  const events = db.collection("billing_events");
  const cycles = db.collection("billing_cycles");
  const payments = db.collection("billing_payment_bindings");
  const entitlements = (uid: string, cycleId: string) =>
    db.collection("guide_entitlements").doc(uid).collection("cycles").doc(paidCycleDocumentId(cycleId));
  return {
    transaction: (work) => db.runTransaction(async (transaction) => work({
      getOrder: async (paymentId) => {
        const snapshot = await transaction.get(orders.doc(billingDocumentId(paymentId)));
        return snapshot.exists ? snapshot.data() as BillingOrder : null;
      },
      getEvent: async (key) => {
        const snapshot = await transaction.get(events.doc(key));
        return snapshot.exists ? snapshot.data() as BillingAuditEvent : null;
      },
      getBinding: async (key) => {
        const snapshot = await transaction.get(cycles.doc(key));
        return snapshot.exists ? snapshot.data() as BillingCycleBinding : null;
      },
      getPaymentBinding: async (paymentId) => {
        const snapshot = await transaction.get(payments.doc(billingDocumentId(paymentId)));
        return snapshot.exists ? snapshot.data() as BillingCycleBinding : null;
      },
      getEntitlement: async (uid, cycleId) => {
        const snapshot = await transaction.get(entitlements(uid, cycleId));
        return snapshot.exists ? snapshot.data() as PaidGuideEntitlement : null;
      },
      createEvent: (key, event) => { transaction.create(events.doc(key), event); },
      createBinding: (key, binding) => { transaction.create(cycles.doc(key), binding); },
      createPaymentBinding: (paymentId, binding) => { transaction.create(payments.doc(billingDocumentId(paymentId)), binding); },
      putEntitlement: (entitlement) => { transaction.set(entitlements(entitlement.uid, entitlement.cycleId), entitlement); },
    }), { maxAttempts: 5 }),
  };
}

export function getFirestoreBillingStore(): BillingStore | null {
  const app = getLedgerAdminApp();
  return app ? createFirestoreBillingStore(getFirestore(app)) : null;
}

/**
 * Server discovery only. reserveGuideCredit rechecks revocation inside its own
 * transaction; a payment callback or a client claim never reaches this grant.
 */
export async function activePaidGuideEntitlement(uid: string): Promise<GuideEntitlement | null> {
  if (!/^[-A-Za-z0-9_]{12,128}$/.test(uid)) return null;
  const merchant = readPortOneConfiguration(process.env);
  if (!merchant) return null;
  const app = getLedgerAdminApp();
  if (!app) return null;
  const db = getFirestore(app);
  const now = Date.now();
  // This adapter stores ISO strings, not client timestamps. Single-field index.
  const snapshot = await db.collection("guide_entitlements").doc(uid).collection("cycles")
    .where("endsAt", ">", new Date(now).toISOString()).orderBy("endsAt", "asc").limit(12).get();
  const grants = await Promise.all(snapshot.docs.map(async (document) => {
    const projection = activePaidProjection(document.data(), uid, now);
    if (!projection || document.id !== paidCycleDocumentId(projection.cycleId)) return null;
    const [cycleBinding, paymentBinding, grantEvent] = await Promise.all([
      db.collection("billing_cycles").doc(billingCycleKey(uid, projection.cycleId)).get(),
      db.collection("billing_payment_bindings").doc(billingDocumentId(projection.paymentId)).get(),
      db.collection("billing_events").doc(billingEventKey({ storeId: merchant.storeId, id: projection.providerEventId })).get(),
    ]);
    return verifiedActivePaidGrant({ uid, now, merchant, projection, cycleBinding: cycleBinding.data(),
      paymentBinding: paymentBinding.data(), grantEvent: grantEvent.data() });
  }));
  const active = grants.filter((grant): grant is GuideEntitlement => grant !== null);
  if (active.length > 1) throw new BillingError("OVERLAPPING_PAID_CYCLES", "겹치는 유료 이용 기간을 운영자가 확인해야 합니다.", 503);
  return active[0] ?? null;
}
