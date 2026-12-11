import { z } from "zod";
import type { GuideEntitlement } from "../guide/credit-ledger";
import { BILLING_CURRENCY, BILLING_PRICE, paymentIdSchema, type MerchantConfiguration } from "./contracts";

const instant = z.iso.datetime({ offset: true }).transform((value) => new Date(value).toISOString());
const paidProjectionSchema = z.object({
  uid: z.string().regex(/^[-A-Za-z0-9_]{12,128}$/), source: z.literal("paid"), plan: z.literal("pro"),
  cycleId: z.string().regex(/^[A-Za-z0-9:_-]{1,160}$/), paymentId: paymentIdSchema,
  startsAt: instant, endsAt: instant, status: z.literal("paid"), paymentVerified: z.literal(true),
  verifiedAt: instant, providerEventId: z.string().regex(/^[A-Za-z0-9:_.-]{1,200}$/),
});
const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;

/** A projection alone is insufficient: discovery must also find the original grant. */
export function activePaidProjection(value: unknown, uid: string, now: number) {
  const parsed = paidProjectionSchema.safeParse(value);
  if (!parsed.success || parsed.data.uid !== uid || !Number.isFinite(now)) return null;
  const { startsAt, endsAt, verifiedAt } = parsed.data;
  const duration = Date.parse(endsAt) - Date.parse(startsAt);
  if (Date.parse(startsAt) > now || Date.parse(endsAt) <= now || Date.parse(verifiedAt) > now ||
      duration < 28 * 86_400_000 || duration > 31 * 86_400_000) return null;
  return parsed.data;
}

export function verifiedActivePaidGrant(input: {
  uid: string;
  now: number;
  merchant: MerchantConfiguration;
  projection: unknown;
  cycleBinding: unknown;
  paymentBinding: unknown;
  grantEvent: unknown;
}): GuideEntitlement | null {
  const projection = activePaidProjection(input.projection, input.uid, input.now);
  if (!projection) return null;
  const cycle = record(input.cycleBinding);
  const payment = record(input.paymentBinding);
  const event = record(input.grantEvent);
  if (!cycle || !payment || !event) return null;
  const identity = {
    schemaVersion: 1, provider: "portone-v2", uid: projection.uid, cycleId: projection.cycleId,
    paymentId: projection.paymentId, plan: "pro", startsAt: projection.startsAt, endsAt: projection.endsAt,
    amount: BILLING_PRICE, currency: BILLING_CURRENCY, storeId: input.merchant.storeId, channelKey: input.merchant.channelKey,
  };
  if (Object.entries(identity).some(([key, value]) => cycle[key] !== value || payment[key] !== value)) return null;
  if (
    event.schemaVersion !== 1 || event.provider !== "portone-v2" || event.outcome !== "granted" ||
    event.uid !== projection.uid || event.cycleId !== projection.cycleId || event.paymentId !== projection.paymentId ||
    event.storeId !== input.merchant.storeId || event.providerEventId !== projection.providerEventId ||
    event.providerStatus !== "PAID" || event.amount !== BILLING_PRICE || event.cancelledAmount !== 0 ||
    typeof event.bodySha256 !== "string" || !/^[a-f0-9]{64}$/.test(event.bodySha256) ||
    event.processedAt !== projection.verifiedAt
  ) return null;
  return { source: "paid", cycleId: projection.cycleId, startsAt: projection.startsAt, endsAt: projection.endsAt };
}
