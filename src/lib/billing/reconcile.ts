import {
  BILLING_CURRENCY, BILLING_PRICE, BillingError, billingCycleKey, billingEventKey,
  billingOrderSchema, paymentSnapshotSchema,
  type BillingCycleBinding, type BillingStore, type MerchantConfiguration,
  type PaidGuideEntitlement, type ReconcileOutcome, type VerifiedPaymentEvent,
} from "./contracts";

/** Only the verified PortOne adapter should call this function in production. */
export async function reconcileVerifiedPayment(
  store: BillingStore,
  merchant: MerchantConfiguration,
  event: VerifiedPaymentEvent,
  providerPayment: unknown,
  now = Date.now(),
) {
  if (!Number.isFinite(now) || !/^[A-Za-z0-9:_.-]{1,200}$/.test(event.id) || !/^[a-f0-9]{64}$/.test(event.bodySha256))
    throw new BillingError("INVALID_EVENT", "결제 알림 형식을 확인할 수 없습니다.");
  if (event.storeId !== merchant.storeId)
    throw new BillingError("STORE_MISMATCH", "허용된 상점의 결제 알림이 아닙니다.", 403);
  const parsedPayment = paymentSnapshotSchema.safeParse(providerPayment);
  if (!parsedPayment.success)
    throw new BillingError("UNSUPPORTED_PAYMENT", "결제 상태를 안전하게 확인할 수 없습니다.", 503);
  const payment = parsedPayment.data;
  if (payment.id !== event.paymentId || payment.storeId !== merchant.storeId || payment.channel.key !== merchant.channelKey)
    throw new BillingError("PAYMENT_IDENTITY_MISMATCH", "결제 상점과 주문 정보가 일치하지 않습니다.", 403);
  if (payment.channel.type !== "LIVE")
    throw new BillingError("TEST_PAYMENT_REJECTED", "테스트 결제는 유료 이용권을 발급하지 않습니다.", 403);
  if (payment.currency !== BILLING_CURRENCY || payment.amount.total !== BILLING_PRICE)
    throw new BillingError("AMOUNT_MISMATCH", "결제 금액과 통화가 상품과 일치하지 않습니다.", 409);

  const eventKey = billingEventKey(event);
  const processedAt = new Date(now).toISOString();
  return store.transaction(async (transaction) => {
    const [seen, rawOrder] = await Promise.all([
      transaction.getEvent(eventKey), transaction.getOrder(payment.id),
    ]);
    if (seen) {
      if (seen.bodySha256 !== event.bodySha256 || seen.paymentId !== payment.id || seen.storeId !== event.storeId)
        throw new BillingError("EVENT_ID_CONFLICT", "같은 결제 알림의 내용이 변경되었습니다.", 409);
      return { outcome: "duplicate" as const, uid: seen.uid, cycleId: seen.cycleId };
    }
    if (!rawOrder) throw new BillingError("ORDER_NOT_FOUND", "서버가 발행한 주문을 찾을 수 없습니다.", 409);
    const parsedOrder = billingOrderSchema.safeParse(rawOrder);
    if (!parsedOrder.success) throw new BillingError("INVALID_ORDER", "저장된 주문을 운영자가 확인해야 합니다.", 409);
    const order = parsedOrder.data;
    if (order.paymentId !== payment.id || order.storeId !== merchant.storeId || order.channelKey !== merchant.channelKey)
      throw new BillingError("ORDER_MISMATCH", "서버 주문과 결제 정보가 일치하지 않습니다.", 409);

    const key = billingCycleKey(order.uid, order.cycleId);
    // Firestore requires all reads before any write in this transaction.
    const [binding, paymentBinding, entitlement] = await Promise.all([
      transaction.getBinding(key), transaction.getPaymentBinding(payment.id), transaction.getEntitlement(order.uid, order.cycleId),
    ]);
    const fixedIdentity = {
      schemaVersion: 1 as const, provider: "portone-v2" as const,
      uid: order.uid, cycleId: order.cycleId, paymentId: order.paymentId, plan: order.plan,
      amount: order.amount, currency: order.currency, storeId: order.storeId, channelKey: order.channelKey,
      startsAt: order.startsAt, endsAt: order.endsAt,
    };
    if (binding && Object.entries(fixedIdentity).some(([field, value]) => binding[field as keyof BillingCycleBinding] !== value))
      throw new BillingError("CYCLE_IDENTITY_CONFLICT", "이미 발급된 결제 주기의 소유자·기간·주문을 변경할 수 없습니다.", 409);
    if (paymentBinding && Object.entries(fixedIdentity).some(([field, value]) => paymentBinding[field as keyof BillingCycleBinding] !== value))
      throw new BillingError("PAYMENT_IDENTITY_CONFLICT", "같은 결제를 다른 사용자나 주기의 이용권으로 사용할 수 없습니다.", 409);
    if (Boolean(binding) !== Boolean(entitlement) || Boolean(binding) !== Boolean(paymentBinding))
      throw new BillingError("LEDGER_INCONSISTENT", "결제 원장과 이용권을 운영자가 대조해야 합니다.", 409);
    if (entitlement && (
      entitlement.uid !== order.uid || entitlement.cycleId !== order.cycleId || entitlement.paymentId !== order.paymentId ||
      entitlement.startsAt !== order.startsAt || entitlement.endsAt !== order.endsAt || entitlement.plan !== "pro" ||
      entitlement.source !== "paid" || entitlement.paymentVerified !== true ||
      !["paid", "revoked"].includes(entitlement.status)
    )) throw new BillingError("ENTITLEMENT_IDENTITY_CONFLICT", "저장된 이용권의 고정 정보를 확인해야 합니다.", 409);

    const disputed = payment.disputes?.some((dispute) => dispute.status !== "RESOLVED") ?? false;
    const refunded = payment.amount.cancelled > 0 || payment.status === "CANCELLED" || payment.status === "PARTIAL_CANCELLED";
    const revoke = refunded || disputed;
    const paid = payment.status === "PAID";
    if (/^Transaction\.(PartialCancelled|Cancelled|DisputeCreated)$/.test(event.type) && !revoke)
      throw new BillingError("PROVIDER_STATE_PENDING", "결제사 상태가 알림과 일치할 때 다시 확인합니다.", 503);
    if (event.type === "Transaction.Paid" && !paid && !revoke)
      throw new BillingError("PROVIDER_STATE_PENDING", "결제사에서 승인 상태가 확인될 때 다시 시도합니다.", 503);
    if (paid && !revoke && (
      payment.amount.paid !== order.amount || payment.amount.discount !== 0 || payment.amount.taxFree !== 0 ||
      !payment.paidAt || Date.parse(payment.paidAt) < Date.parse(order.createdAt) ||
      Date.parse(payment.paidAt) > Date.parse(order.expiresAt)
    )) throw new BillingError("PAYMENT_TERMS_MISMATCH", "승인 금액과 결제 가능 기간을 확인해야 합니다.", 409);

    let outcome: ReconcileOutcome = "ignored";
    if (revoke || paid) {
      if (!binding) {
        const newBinding = { ...fixedIdentity, boundAt: processedAt };
        transaction.createBinding(key, newBinding);
        transaction.createPaymentBinding(payment.id, newBinding);
      }
      const base: PaidGuideEntitlement = entitlement ?? {
        uid: order.uid, source: "paid", cycleId: order.cycleId, plan: "pro", paymentId: order.paymentId,
        startsAt: order.startsAt, endsAt: order.endsAt, status: "paid", paymentVerified: true,
        verifiedAt: processedAt, providerEventId: event.id,
      };
      if (entitlement?.status === "revoked") {
        // Revocation is terminal. An older PAID snapshot cannot restore a credit.
        outcome = "already-revoked";
      } else if (revoke) {
        outcome = "revoked";
        transaction.putEntitlement({ ...base, status: "revoked", revokedAt: processedAt,
          revocationEventId: event.id, revocationReason: refunded ? "refund" : "dispute" });
      } else if (entitlement) {
        outcome = "already-granted";
      } else {
        outcome = "granted";
        transaction.putEntitlement(base);
      }
    }
    transaction.createEvent(eventKey, {
      schemaVersion: 1, provider: "portone-v2", providerEventId: event.id, bodySha256: event.bodySha256,
      paymentId: payment.id, storeId: payment.storeId, uid: order.uid, cycleId: order.cycleId,
      providerStatus: payment.status, providerUpdatedAt: payment.updatedAt, amount: payment.amount.total,
      cancelledAmount: payment.amount.cancelled, outcome, processedAt,
    });
    return { outcome, uid: order.uid, cycleId: order.cycleId };
  });
}
