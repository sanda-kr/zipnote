import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  billingCycleKey, billingDocumentId, type BillingAuditEvent, type BillingCycleBinding,
  type BillingOrder, type BillingStore, type BillingTransaction, type PaidGuideEntitlement,
  type PaymentSnapshot, type VerifiedPaymentEvent,
} from "../src/lib/billing/contracts";
import { processPortOneWebhook, readPortOneConfiguration, type WebhookHeaders } from "../src/lib/billing/portone";
import { reconcileVerifiedPayment } from "../src/lib/billing/reconcile";
import { verifiedActivePaidGrant } from "../src/lib/billing/paid-entitlement";

// Entirely synthetic fixtures. No production credentials, network, or charge API.
const merchant = { storeId: "store-synthetic-fixture", channelKey: "channel-key-synthetic-fixture" };
const order: BillingOrder = {
  schemaVersion: 1, provider: "portone-v2", paymentId: "zipnote_synthetic_order_001",
  uid: "firebase_test_reader_12345", plan: "pro", cycleId: "invoice:2027-01:synthetic-001",
  startsAt: "2027-01-06T04:00:00.000Z", endsAt: "2027-02-06T04:00:00.000Z",
  createdAt: "2027-01-06T03:55:00.000Z", expiresAt: "2027-01-06T04:10:00.000Z",
  amount: 19_800, currency: "KRW", ...merchant,
};
const payment: PaymentSnapshot = {
  id: order.paymentId, status: "PAID", version: "V2", storeId: merchant.storeId,
  channel: { key: merchant.channelKey, type: "LIVE" }, currency: "KRW",
  amount: { total: 19_800, paid: 19_800, cancelled: 0, discount: 0, taxFree: 0 },
  paidAt: "2027-01-06T04:00:00.000Z", updatedAt: "2027-01-06T04:00:00.000Z", disputes: [],
};
const now = Date.parse("2027-01-06T04:01:00.000Z");
const event = (id = "evt_synthetic_001", type = "Transaction.Paid"): VerifiedPaymentEvent => ({
  id, type, paymentId: order.paymentId, storeId: merchant.storeId, bodySha256: billingDocumentId(id + type),
});
const entitlementKey = (uid: string, cycleId: string) => `${uid}/${cycleId}`;

/** Serial atomic store models concurrent transaction retries without cloud access. */
class MemoryBillingStore implements BillingStore {
  orders = new Map([[order.paymentId, structuredClone(order)]]);
  events = new Map<string, BillingAuditEvent>();
  bindings = new Map<string, BillingCycleBinding>();
  paymentBindings = new Map<string, BillingCycleBinding>();
  entitlements = new Map<string, PaidGuideEntitlement>();
  failCommit = false;
  private queue: Promise<unknown> = Promise.resolve();
  transaction<T>(work: (transaction: BillingTransaction) => Promise<T>): Promise<T> {
    const result = this.queue.then(async () => {
      const events = structuredClone(this.events);
      const bindings = structuredClone(this.bindings);
      const paymentBindings = structuredClone(this.paymentBindings);
      const entitlements = structuredClone(this.entitlements);
      let wrote = false;
      const reading = () => { assert.equal(wrote, false, "Firestore reads must precede writes"); };
      const create = <V>(map: Map<string, V>, key: string, value: V) => {
        wrote = true;
        assert.equal(map.has(key), false, "immutable record cannot be overwritten");
        map.set(key, structuredClone(value));
      };
      const value = await work({
        getOrder: async (id) => { reading(); return structuredClone(this.orders.get(id) ?? null); },
        getEvent: async (key) => { reading(); return events.get(key) ?? null; },
        getBinding: async (key) => { reading(); return bindings.get(key) ?? null; },
        getPaymentBinding: async (id) => { reading(); return paymentBindings.get(id) ?? null; },
        getEntitlement: async (uid, cycleId) => { reading(); return entitlements.get(entitlementKey(uid, cycleId)) ?? null; },
        createEvent: (key, value) => create(events, key, value),
        createBinding: (key, value) => create(bindings, key, value),
        createPaymentBinding: (key, value) => create(paymentBindings, key, value),
        putEntitlement: (value) => { wrote = true; entitlements.set(entitlementKey(value.uid, value.cycleId), structuredClone(value)); },
      });
      if (this.failCommit) throw Error("synthetic atomic commit failure");
      this.events = events;
      this.bindings = bindings;
      this.paymentBindings = paymentBindings;
      this.entitlements = entitlements;
      return value;
    });
    this.queue = result.then(() => undefined, () => undefined);
    return result;
  }
  current() { return this.entitlements.get(entitlementKey(order.uid, order.cycleId)); }
}

const secretBytes = Buffer.from("synthetic-local-webhook-fixture-only-32");
const configuration = { ...merchant, apiSecret: "synthetic-unused-api-secret", webhookSecret: `whsec_${secretBytes.toString("base64")}` };
function signedInput(body?: string, timestamp = Math.floor(Date.now() / 1000)) {
  const rawBody = body ?? JSON.stringify({ type: "Transaction.Paid", timestamp: new Date().toISOString(),
    data: { paymentId: order.paymentId, storeId: merchant.storeId, transactionId: "transaction-synthetic" } }, null, 2);
  const id = "msg_synthetic_webhook_001";
  // Fixture producer only. Production verification ALWAYS uses the official SDK.
  const signature = createHmac("sha256", secretBytes).update(`${id}.${timestamp}.${rawBody}`).digest("base64");
  const headers: WebhookHeaders = { "webhook-id": id, "webhook-timestamp": String(timestamp), "webhook-signature": `v1,${signature}` };
  return { rawBody, headers };
}

test("공식 SDK가 원문 서명을 검증하고 서버 주문의 소유자·개인 결제 주기로만 발급한다", async () => {
  const store = new MemoryBillingStore();
  const result = await processPortOneWebhook({ ...signedInput(), configuration, store,
    fetchPayment: async (id, storeId) => {
      assert.equal(id, order.paymentId); assert.equal(storeId, merchant.storeId);
      return { ...payment, customer: { id: "attacker" }, customData: '{"uid":"attacker","credits":100}' };
    },
  }, now);
  assert.equal(result.outcome, "granted");
  assert.equal(store.current()?.uid, order.uid);
  assert.equal(store.current()?.startsAt, order.startsAt);
  assert.equal(store.current()?.endsAt, order.endsAt);
  assert.equal(store.current()?.paymentVerified, true);
  assert.equal(store.current()?.providerEventId, "msg_synthetic_webhook_001");
  assert.equal(store.bindings.size, 1);
  assert.equal(JSON.stringify([...store.events.values()]).includes("attacker"), false);
});

test("서명 누락·원문 변조·만료된 서명은 결제 조회나 저장 전에 차단한다", async () => {
  let lookups = 0;
  const valid = signedInput();
  for (const input of [
    { ...valid, headers: {} },
    { ...valid, rawBody: valid.rawBody + " " },
    signedInput(undefined, Math.floor(Date.now() / 1000) - 601),
  ]) {
    const store = new MemoryBillingStore();
    await assert.rejects(processPortOneWebhook({ ...input, configuration, store, fetchPayment: async () => { lookups++; return payment; } }, now), { code: "INVALID_WEBHOOK_SIGNATURE", status: 401 });
    assert.equal(store.events.size, 0);
  }
  assert.equal(lookups, 0);
});

test("서명 있는 알림도 다른 상점·모르는 주문에는 이용권을 주지 않는다", async () => {
  const store = new MemoryBillingStore();
  store.orders.clear();
  await assert.rejects(reconcileVerifiedPayment(store, merchant, event(), payment, now), { code: "ORDER_NOT_FOUND" });
  await assert.rejects(reconcileVerifiedPayment(store, merchant, { ...event(), storeId: "store-another" }, payment, now), { code: "STORE_MISMATCH" });
  assert.equal(store.entitlements.size, 0);
});

test("금액·통화·채널·결제ID·V2·실연동 조건을 모두 확인한다", async () => {
  const cases: [unknown, string][] = [
    [{ ...payment, currency: "USD" }, "AMOUNT_MISMATCH"],
    [{ ...payment, amount: { ...payment.amount, total: 1 } }, "AMOUNT_MISMATCH"],
    [{ ...payment, channel: { ...payment.channel, key: "channel-key-other" } }, "PAYMENT_IDENTITY_MISMATCH"],
    [{ ...payment, channel: { ...payment.channel, type: "TEST" } }, "TEST_PAYMENT_REJECTED"],
    [{ ...payment, id: "other_payment_id" }, "PAYMENT_IDENTITY_MISMATCH"],
    [{ ...payment, storeId: "store-other" }, "PAYMENT_IDENTITY_MISMATCH"],
    [{ ...payment, version: "V1" }, "UNSUPPORTED_PAYMENT"],
    [{ ...payment, status: "FUTURE_UNKNOWN_STATUS" }, "UNSUPPORTED_PAYMENT"],
  ];
  for (const [snapshot, code] of cases) {
    const store = new MemoryBillingStore();
    await assert.rejects(reconcileVerifiedPayment(store, merchant, event(), snapshot, now), { code });
    assert.equal(store.entitlements.size, 0);
  }
});

test("실승인 금액 부족·미합의 할인·기간 밖 결제는 발급하지 않는다", async () => {
  for (const snapshot of [
    { ...payment, amount: { ...payment.amount, paid: 100 } },
    { ...payment, amount: { ...payment.amount, discount: 100 } },
    { ...payment, paidAt: "2027-01-06T03:00:00.000Z" },
    { ...payment, paidAt: "2027-01-06T05:00:00.000Z" },
  ]) await assert.rejects(reconcileVerifiedPayment(new MemoryBillingStore(), merchant, event(), snapshot, now), { code: "PAYMENT_TERMS_MISMATCH" });
});

test("동시 중복 알림 24개는 단 한 번 발급하고 같은 주기를 늘리지 않는다", async () => {
  const store = new MemoryBillingStore();
  const results = await Promise.all(Array.from({ length: 24 }, () => reconcileVerifiedPayment(store, merchant, event(), payment, now)));
  assert.equal(results.filter((result) => result.outcome === "granted").length, 1);
  assert.equal(results.filter((result) => result.outcome === "duplicate").length, 23);
  assert.equal(store.events.size, 1);
  const original = structuredClone(store.current());
  assert.equal((await reconcileVerifiedPayment(store, merchant, event("evt_second_delivery"), payment, now + 86_400_000)).outcome, "already-granted");
  assert.deepEqual(store.current(), original);
  assert.equal(store.bindings.size, 1);
});

test("같은 이벤트ID를 다른 본문으로 재사용할 수 없다", async () => {
  const store = new MemoryBillingStore();
  await reconcileVerifiedPayment(store, merchant, event(), payment, now);
  await assert.rejects(reconcileVerifiedPayment(store, merchant, { ...event(), bodySha256: "f".repeat(64) }, payment, now), { code: "EVENT_ID_CONFLICT" });
  assert.equal(store.events.size, 1);
});

test("같은 결제를 다른 UID·다른 주기로 옮기거나 이미 발급된 기간을 늘릴 수 없다", async () => {
  for (const change of [
    { uid: "different_firebase_reader_12345" },
    { cycleId: "invoice:2027-02:tampered" },
    { startsAt: "2027-01-07T04:00:00.000Z", endsAt: "2027-02-07T04:00:00.000Z" },
  ]) {
    const store = new MemoryBillingStore();
    await reconcileVerifiedPayment(store, merchant, event(), payment, now);
    store.orders.set(order.paymentId, { ...order, ...change });
    await assert.rejects(reconcileVerifiedPayment(store, merchant, event("evt_changed_order"), payment, now), (error: unknown) =>
      error instanceof Error && "code" in error && ["CYCLE_IDENTITY_CONFLICT", "PAYMENT_IDENTITY_CONFLICT"].includes(String(error.code)));
    assert.equal(store.entitlements.size, 1);
    assert.equal(store.current()?.endsAt, order.endsAt);
  }
});

test("다른 결제로 같은 주기에 2번째 이용권을 발급할 수 없다", async () => {
  const store = new MemoryBillingStore();
  await reconcileVerifiedPayment(store, merchant, event(), payment, now);
  const id = "zipnote_synthetic_order_002";
  store.orders.set(id, { ...order, paymentId: id });
  await assert.rejects(reconcileVerifiedPayment(store, merchant, { ...event("evt_second_payment"), paymentId: id }, { ...payment, id }, now), { code: "CYCLE_IDENTITY_CONFLICT" });
  assert.equal(store.paymentBindings.size, 1);
});

test("전액·부분 환불은 이용권을 철회하고 늦은 PAID 알림으로 되살아나지 않는다", async () => {
  for (const amount of [19_800, 1_000]) {
    const store = new MemoryBillingStore();
    await reconcileVerifiedPayment(store, merchant, event(), payment, now);
    const originalBinding = structuredClone(store.bindings.get(billingCycleKey(order.uid, order.cycleId)));
    const result = await reconcileVerifiedPayment(store, merchant, event("evt_cancelled", "Transaction.Cancelled"), {
      ...payment, status: amount === 19_800 ? "CANCELLED" : "PARTIAL_CANCELLED", amount: { ...payment.amount, cancelled: amount },
    }, now + 1000);
    assert.equal(result.outcome, "revoked");
    assert.equal(store.current()?.status, "revoked");
    assert.equal(store.current()?.revocationReason, "refund");
    assert.equal((await reconcileVerifiedPayment(store, merchant, event("evt_late_paid"), payment, now + 2000)).outcome, "already-revoked");
    assert.equal(store.current()?.status, "revoked");
    assert.deepEqual(store.bindings.get(billingCycleKey(order.uid, order.cycleId)), originalBinding);
    assert.deepEqual([...store.events.values()].map((record) => record.outcome), ["granted", "revoked", "already-revoked"]);
  }
});

test("환불 알림이 승인 알림보다 먼저 와도 이용권이 발급되지 않는다", async () => {
  const store = new MemoryBillingStore();
  await reconcileVerifiedPayment(store, merchant, event("evt_refund_first", "Transaction.Cancelled"), {
    ...payment, status: "CANCELLED", amount: { ...payment.amount, cancelled: 19_800 },
  }, now);
  assert.equal((await reconcileVerifiedPayment(store, merchant, event(), payment, now + 1000)).outcome, "already-revoked");
  assert.equal(store.current()?.status, "revoked");
  assert.equal([...store.events.values()].some((record) => record.outcome === "granted"), false);
});

test("분쟁은 신규 사용을 중지하고 자동 복구하지 않는다", async () => {
  const store = new MemoryBillingStore();
  await reconcileVerifiedPayment(store, merchant, event(), payment, now);
  await reconcileVerifiedPayment(store, merchant, event("evt_dispute", "Transaction.DisputeCreated"), { ...payment, disputes: [{ status: "UNRESOLVED" }] }, now + 1);
  assert.equal(store.current()?.revocationReason, "dispute");
  await reconcileVerifiedPayment(store, merchant, event("evt_resolved", "Transaction.DisputeResolved"), { ...payment, disputes: [{ status: "RESOLVED" }] }, now + 2);
  assert.equal(store.current()?.status, "revoked");
});

test("알림보다 결제사 조회가 늦게 반영되면 재시도하고 조기 발급·이벤트 소진을 막는다", async () => {
  const store = new MemoryBillingStore();
  await assert.rejects(reconcileVerifiedPayment(store, merchant, event(), { ...payment, status: "PAY_PENDING" }, now), { code: "PROVIDER_STATE_PENDING", status: 503 });
  await assert.rejects(reconcileVerifiedPayment(store, merchant, event("evt_cancel", "Transaction.Cancelled"), payment, now), { code: "PROVIDER_STATE_PENDING", status: 503 });
  assert.equal(store.events.size, 0);
  assert.equal(store.entitlements.size, 0);
});

test("원장·이용권·이벤트 저장 중 하나라도 실패하면 전체를 롤백하고 재처리할 수 있다", async () => {
  const store = new MemoryBillingStore();
  store.failCommit = true;
  await assert.rejects(reconcileVerifiedPayment(store, merchant, event(), payment, now), /atomic commit failure/);
  assert.equal(store.events.size + store.bindings.size + store.paymentBindings.size + store.entitlements.size, 0);
  store.failCommit = false;
  assert.equal((await reconcileVerifiedPayment(store, merchant, event(), payment, now)).outcome, "granted");
});

test("불완전한 원장은 묵시적으로 재발급하지 않고 운영 확인으로 막는다", async () => {
  const store = new MemoryBillingStore();
  await reconcileVerifiedPayment(store, merchant, event(), payment, now);
  store.entitlements.clear();
  await assert.rejects(reconcileVerifiedPayment(store, merchant, event("evt_inconsistent"), payment, now), { code: "LEDGER_INCONSISTENT" });
  assert.equal(store.entitlements.size, 0);
});

test("결제사 조회 실패는 성공으로 기록하지 않는다", async () => {
  const store = new MemoryBillingStore();
  await assert.rejects(processPortOneWebhook({ ...signedInput(), configuration, store,
    fetchPayment: async () => { throw Error("synthetic network failure with secret data"); },
  }, now), { code: "PAYMENT_LOOKUP_FAILED", status: 503 });
  assert.equal(store.events.size, 0);
});

test("상점 설정이 일부라도 없으면 결제 어댑터 준비 상태가 아니다", () => {
  assert.equal(readPortOneConfiguration({}), null);
  assert.equal(readPortOneConfiguration({ PORTONE_STORE_ID: merchant.storeId, PORTONE_API_SECRET: "dummy" }), null);
  assert.deepEqual(readPortOneConfiguration({ PORTONE_STORE_ID: merchant.storeId, PORTONE_CHANNEL_KEY: merchant.channelKey,
    PORTONE_API_SECRET: configuration.apiSecret, PORTONE_WEBHOOK_SECRET: configuration.webhookSecret }), configuration);
});

test("유료 이용권 발견은 실제 grant 이벤트·양방향 원장이 모두 일치해야 한다", async () => {
  const store = new MemoryBillingStore();
  await reconcileVerifiedPayment(store, merchant, event(), payment, now);
  const input = { uid: order.uid, now, merchant, projection: store.current(),
    cycleBinding: store.bindings.get(billingCycleKey(order.uid, order.cycleId)),
    paymentBinding: store.paymentBindings.get(order.paymentId), grantEvent: [...store.events.values()][0] };
  assert.deepEqual(verifiedActivePaidGrant(input), { source: "paid", cycleId: order.cycleId, startsAt: order.startsAt, endsAt: order.endsAt });
  assert.equal(verifiedActivePaidGrant({ ...input, grantEvent: undefined }), null);
  assert.equal(verifiedActivePaidGrant({ ...input, paymentBinding: undefined }), null);
  assert.equal(verifiedActivePaidGrant({ ...input, cycleBinding: { ...input.cycleBinding, paymentId: "different_payment" } }), null);
  assert.equal(verifiedActivePaidGrant({ ...input, grantEvent: { ...input.grantEvent, outcome: "already-granted" } }), null);
  assert.equal(verifiedActivePaidGrant({ ...input, uid: "different_firebase_reader_12345" }), null);
  assert.equal(verifiedActivePaidGrant({ ...input, projection: { ...input.projection, status: "revoked" } }), null);
  assert.equal(verifiedActivePaidGrant({ ...input, now: Date.parse(order.endsAt) }), null);
  assert.equal(verifiedActivePaidGrant({ ...input, now: Date.parse(order.startsAt) - 1 }), null);
});
