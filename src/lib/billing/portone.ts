import { PaymentClient, Webhook } from "@portone/server-sdk";
import { z } from "zod";
import { BillingError, billingDocumentId, paymentIdSchema, type BillingStore, type MerchantConfiguration } from "./contracts";
import { reconcileVerifiedPayment } from "./reconcile";

export type PortOneConfiguration = MerchantConfiguration & { apiSecret: string; webhookSecret: string };
export type WebhookHeaders = Record<string, string | string[] | undefined>;
const transactionEvent = z.object({
  type: z.string().startsWith("Transaction."),
  data: z.object({ paymentId: paymentIdSchema, storeId: z.string().min(1).max(200) }),
});
const relevantEvents = new Set([
  "Transaction.Paid", "Transaction.PartialCancelled", "Transaction.Cancelled",
  "Transaction.DisputeCreated", "Transaction.DisputeResolved",
]);

/** Presence check only; credentials and merchant approval have NOT been verified. */
export function readPortOneConfiguration(environment: Readonly<Record<string, string | undefined>>): PortOneConfiguration | null {
  const storeId = environment.PORTONE_STORE_ID?.trim();
  const channelKey = environment.PORTONE_CHANNEL_KEY?.trim();
  const apiSecret = environment.PORTONE_API_SECRET?.trim();
  const webhookSecret = environment.PORTONE_WEBHOOK_SECRET?.trim();
  if (!storeId || !channelKey || !apiSecret || !webhookSecret) return null;
  return { storeId, channelKey, apiSecret, webhookSecret };
}

/**
 * Server library with injected credentials; never import into a client component.
 * The only SDK operations used are signature verification and READ getPayment.
 * fetchPayment is a read-only testing/integration seam, not browser input.
 */
export async function processPortOneWebhook(input: {
  rawBody: string;
  headers: WebhookHeaders;
  configuration: PortOneConfiguration;
  store: BillingStore;
  fetchPayment?: (paymentId: string, storeId: string) => Promise<unknown>;
}, now = Date.now()) {
  if (Buffer.byteLength(input.rawBody, "utf8") > 64 * 1024)
    throw new BillingError("BODY_TOO_LARGE", "결제 알림 본문이 허용 크기를 초과했습니다.", 413);
  let verified: unknown;
  try {
    // Must be exact request.text(): parsing/stringifying JSON changes the signature.
    verified = await Webhook.verify(input.configuration.webhookSecret, input.rawBody, input.headers);
  } catch (error) {
    if (error instanceof Webhook.InvalidInputError)
      throw new BillingError("WEBHOOK_CONFIGURATION", "서버의 결제 알림 인증 설정을 확인해야 합니다.", 503);
    throw new BillingError("INVALID_WEBHOOK_SIGNATURE", "결제 알림의 서명을 확인할 수 없습니다.", 401);
  }
  const envelope = z.object({ type: z.string() }).safeParse(verified);
  if (!envelope.success || !relevantEvents.has(envelope.data.type)) return { outcome: "unsupported-event" as const };
  const parsed = transactionEvent.safeParse(verified);
  if (!parsed.success) throw new BillingError("INVALID_EVENT", "결제 알림의 주문 정보를 확인할 수 없습니다.");
  const webhook = parsed.data;
  if (webhook.data.storeId !== input.configuration.storeId)
    throw new BillingError("STORE_MISMATCH", "허용된 상점의 결제 알림이 아닙니다.", 403);
  const entry = Object.entries(input.headers).find(([name]) => name.toLowerCase() === "webhook-id");
  const eventId = Array.isArray(entry?.[1]) ? entry[1][0] : entry?.[1];
  if (!eventId) throw new BillingError("INVALID_EVENT", "결제 알림 식별자가 없습니다.");

  const fetchPayment = input.fetchPayment ?? ((paymentId: string, storeId: string) =>
    PaymentClient({ secret: input.configuration.apiSecret }).getPayment({ paymentId, storeId }));
  let payment: unknown;
  try { payment = await fetchPayment(webhook.data.paymentId, input.configuration.storeId); }
  catch { throw new BillingError("PAYMENT_LOOKUP_FAILED", "결제사 승인 정보를 다시 조회해야 합니다.", 503); }
  return reconcileVerifiedPayment(input.store, input.configuration, {
    id: eventId, type: webhook.type, paymentId: webhook.data.paymentId,
    storeId: webhook.data.storeId, bodySha256: billingDocumentId(input.rawBody),
  }, payment, now);
}
