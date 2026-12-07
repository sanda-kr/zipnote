import "server-only";
import { setTimeout } from "node:timers/promises";
import type { MailSettings } from "./mail-policy";
import { MonthlyMailError } from "./mail-policy";
import type { MailSender } from "./mail-worker";

/** No SDK retries: the durable per-month claim, not a 24h vendor cache, is authoritative. */
export function resendMailSender(settings: MailSettings): MailSender {
  let lastAttempt = 0;
  return async (message, idempotencyKey) => {
    if (settings.dryRun || !settings.providerKey) throw new MonthlyMailError("LIVE_NOT_ENABLED", "미리보기 모드에서는 이메일을 보내지 않습니다.");
    // Space sequential submissions; the provider's own quota remains authoritative.
    const pause = 600 - (Date.now() - lastAttempt);
    if (pause > 0) await setTimeout(pause);
    lastAttempt = Date.now();
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: `Bearer ${settings.providerKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(message), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
      });
      if (response.ok) {
        const data: unknown = await response.json();
        if (data && typeof data === "object" && "id" in data && typeof data.id === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(data.id))
          return { state: "accepted", providerId: data.id };
        return { state: "unknown", code: "PROVIDER_RECEIPT_MISSING" };
      }
      // Even definite rejection remains a terminal row until an operator reviews it.
      if (response.status >= 400 && response.status < 500 && ![408, 409].includes(response.status))
        return { state: "rejected", code: `PROVIDER_HTTP_${response.status}` };
      return { state: "unknown", code: `PROVIDER_HTTP_${response.status}` };
    } catch { return { state: "unknown", code: "PROVIDER_RESPONSE_UNCERTAIN" }; }
  };
}
