import { createHash } from "node:crypto";
import type { MonthlyEdition } from "./editions";
import type { MonthlyReport } from "./model";
import { monthlyEmail, type MonthlyEmail } from "./mail-content";
import { deliveryKey, MonthlyMailError, type MailRecipient, type MailRunInput, type MailSettings } from "./mail-policy";

export type MailOutcome = { state: "accepted"; providerId: string } | { state: "unknown" | "rejected"; code: string };
export type MailClaim = { key: string; attemptId: string };
export type DeliveryDraft = { month: string; sourceIssue: string; contentHash: string; idempotencyKey: string };
export type MonthlyMailStore = {
  page: (cursor: string | null, limit: number) => Promise<{ uids: string[]; more: boolean }>;
  recipient: (uid: string, now: number) => Promise<MailRecipient | null>;
  alreadyAttempted: (uid: string, month: string) => Promise<boolean>;
  claim: (recipient: MailRecipient, draft: DeliveryDraft, now: number) => Promise<MailClaim | "duplicate" | "ineligible">;
  confirm: (recipient: MailRecipient, now: number) => Promise<boolean>;
  settle: (claim: MailClaim, outcome: MailOutcome | { state: "cancelled"; code: string }) => Promise<void>;
};
export type MailSender = (email: MonthlyEmail, idempotencyKey: string) => Promise<MailOutcome>;

/** Transport is injected; dry runs do not reserve, mutate preferences, or call it. */
export async function runMonthlyMail(options: {
  store: MonthlyMailStore; sender: MailSender; edition: MonthlyEdition; reports: ReadonlyMap<string, MonthlyReport>;
  settings: MailSettings; input: MailRunInput; clock?: () => number;
}) {
  const { store, sender, edition, reports, settings, input } = options;
  if (settings.dryRun !== input.dryRun) throw new MonthlyMailError("MODE_MISMATCH", "발송 모드 설정을 확인해 주세요.");
  const clock = options.clock ?? Date.now, started = clock();
  const page = await store.page(input.cursor, input.limit);
  const result = { month: edition.month, dryRun: input.dryRun, checked: 0, eligible: 0, previewed: 0, accepted: 0, skipped: 0, duplicate: 0, cancelled: 0, rejected: 0, unknown: 0, nextCursor: input.cursor, more: page.more };
  for (const uid of page.uids) {
    // Leave time to persist an uncertain transport result before the function deadline.
    if (clock() - started > 40_000) { result.more = true; break; }
    const recipient = await store.recipient(uid, clock());
    if (!recipient) { result.skipped += 1; }
    else if (await store.alreadyAttempted(uid, edition.month)) { result.duplicate += 1; }
    else {
      result.eligible += 1;
      const email = monthlyEmail(edition, recipient, reports, settings);
      if (input.dryRun) { result.previewed += 1; }
      else {
        const key = deliveryKey(edition.month, uid);
        const draft = { month: edition.month, sourceIssue: edition.sourceIssue, contentHash: createHash("sha256").update(JSON.stringify(email)).digest("hex"), idempotencyKey: `monthly/${edition.month}/${key}` };
        const claim = await store.claim(recipient, draft, clock());
        if (claim === "duplicate") result.duplicate += 1;
        else if (claim === "ineligible") result.skipped += 1;
        else {
          // The durable 'attempting' row already exists. It is NEVER automatically reclaimed.
          let outcome: MailOutcome | { state: "cancelled"; code: string };
          try {
            outcome = await store.confirm(recipient, clock())
              ? await sender(email, draft.idempotencyKey)
              : { state: "cancelled", code: "CONSENT_OR_ENTITLEMENT_CHANGED" };
          } catch { outcome = { state: "unknown", code: "TRANSPORT_OR_PREFLIGHT_UNCERTAIN" }; }
          try {
            await store.settle(claim, outcome);
            result[outcome.state] += 1;
          } catch {
            // A crash here must not make an accepted email eligible for another send.
            result.unknown += 1;
          }
          // Stop on uncertainty/rejection rather than consuming the rest of a problematic batch.
          if (outcome.state === "unknown" || outcome.state === "rejected" || result.unknown > 0) {
            result.checked += 1; result.nextCursor = uid;
            result.more = page.more || result.checked < page.uids.length;
            break;
          }
        }
      }
    }
    result.checked += 1;
    result.nextCursor = uid;
  }
  if (!result.more) result.nextCursor = null;
  return { ...result, status: result.unknown > 0 || result.rejected > 0 ? "needs_review" : input.dryRun ? "dry_run" : "complete" };
}
