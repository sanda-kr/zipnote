import { createHash } from "node:crypto";
import { z } from "zod";

/** Server contract only. No checkout, charge, or subscription is enabled here. */
export const BILLING_PRICE = 19_800;
export const BILLING_CURRENCY = "KRW";
export const paymentIdSchema = z.string().regex(/^[A-Za-z0-9_-]{6,64}$/);
const identifier = z.string().min(1).max(200).regex(/^[A-Za-z0-9:_.-]+$/);
const instant = z.iso.datetime({ offset: true }).transform((value) => new Date(value).toISOString());

/** Written once by a future authenticated SERVER order issuer, never by a browser. */
export const billingOrderSchema = z.object({
  schemaVersion: z.literal(1),
  provider: z.literal("portone-v2"),
  paymentId: paymentIdSchema,
  uid: z.string().regex(/^[-A-Za-z0-9_]{12,128}$/),
  plan: z.literal("pro"),
  cycleId: z.string().regex(/^[A-Za-z0-9:_-]{1,160}$/),
  startsAt: instant,
  endsAt: instant,
  createdAt: instant,
  expiresAt: instant,
  amount: z.literal(BILLING_PRICE),
  currency: z.literal(BILLING_CURRENCY),
  storeId: identifier,
  channelKey: identifier,
}).strict().superRefine((order, context) => {
  const duration = Date.parse(order.endsAt) - Date.parse(order.startsAt);
  // Monthly cycle dates come from the server invoice; never from webhook arrival.
  if (duration < 28 * 86_400_000 || duration > 31 * 86_400_000)
    context.addIssue({ code: "custom", message: "A monthly invoice needs 28–31 day boundaries." });
  if (Date.parse(order.expiresAt) <= Date.parse(order.createdAt))
    context.addIssue({ code: "custom", message: "Order payment window is invalid." });
});

export type BillingOrder = z.infer<typeof billingOrderSchema>;
export type MerchantConfiguration = { storeId: string; channelKey: string };
export type VerifiedPaymentEvent = {
  id: string;
  type: string;
  paymentId: string;
  storeId: string;
  bodySha256: string;
};

export const paymentSnapshotSchema = z.object({
  id: paymentIdSchema,
  status: z.enum(["PAID", "CANCELLED", "PARTIAL_CANCELLED", "READY", "FAILED", "PAY_PENDING", "VIRTUAL_ACCOUNT_ISSUED"]),
  version: z.literal("V2"),
  storeId: identifier,
  channel: z.object({ key: identifier, type: z.enum(["LIVE", "TEST"]) }),
  currency: z.string(),
  amount: z.object({
    total: z.number().int().nonnegative(),
    paid: z.number().int().nonnegative(),
    cancelled: z.number().int().nonnegative(),
    discount: z.number().int().nonnegative(),
    taxFree: z.number().int().nonnegative(),
  }),
  paidAt: instant.optional(),
  updatedAt: instant,
  // Future dispute states are treated as unresolved, not silently accepted.
  disputes: z.array(z.object({ status: z.string() })).optional(),
}).superRefine((payment, context) => {
  if (payment.status === "PAID" && !payment.disputes)
    context.addIssue({ code: "custom", message: "Paid payment must include its dispute status." });
});
export type PaymentSnapshot = z.infer<typeof paymentSnapshotSchema>;

export type BillingCycleBinding = {
  schemaVersion: 1;
  provider: "portone-v2";
  uid: string;
  cycleId: string;
  paymentId: string;
  plan: "pro";
  amount: number;
  currency: "KRW";
  storeId: string;
  channelKey: string;
  startsAt: string;
  endsAt: string;
  boundAt: string;
};

/** Read model for the existing guide ledger; immutable identity, mutable status. */
export type PaidGuideEntitlement = {
  uid: string;
  source: "paid";
  cycleId: string;
  plan: "pro";
  paymentId: string;
  startsAt: string;
  endsAt: string;
  status: "paid" | "revoked";
  paymentVerified: true;
  verifiedAt: string;
  providerEventId: string;
  revokedAt?: string;
  revocationEventId?: string;
  revocationReason?: "refund" | "dispute";
};

export type ReconcileOutcome = "granted" | "already-granted" | "revoked" | "already-revoked" | "ignored";
export type BillingAuditEvent = {
  schemaVersion: 1;
  provider: "portone-v2";
  providerEventId: string;
  bodySha256: string;
  paymentId: string;
  storeId: string;
  uid: string;
  cycleId: string;
  providerStatus: PaymentSnapshot["status"];
  providerUpdatedAt: string;
  amount: number;
  cancelledAmount: number;
  outcome: ReconcileOutcome;
  processedAt: string;
};

export type BillingTransaction = {
  getOrder(paymentId: string): Promise<BillingOrder | null>;
  getEvent(eventKey: string): Promise<BillingAuditEvent | null>;
  getBinding(bindingKey: string): Promise<BillingCycleBinding | null>;
  getPaymentBinding(paymentId: string): Promise<BillingCycleBinding | null>;
  getEntitlement(uid: string, cycleId: string): Promise<PaidGuideEntitlement | null>;
  createEvent(eventKey: string, event: BillingAuditEvent): void;
  createBinding(bindingKey: string, binding: BillingCycleBinding): void;
  createPaymentBinding(paymentId: string, binding: BillingCycleBinding): void;
  putEntitlement(entitlement: PaidGuideEntitlement): void;
};
export type BillingStore = {
  transaction<T>(work: (transaction: BillingTransaction) => Promise<T>): Promise<T>;
};

export class BillingError extends Error {
  constructor(public readonly code: string, message: string, public readonly status = 400) {
    super(message);
    this.name = "BillingError";
  }
}

export function billingDocumentId(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export const billingEventKey = (event: Pick<VerifiedPaymentEvent, "storeId" | "id">) =>
  billingDocumentId(`portone-v2\0${event.storeId}\0${event.id}`);
export const billingCycleKey = (uid: string, cycleId: string) =>
  billingDocumentId(`${uid}\0${cycleId}`);
