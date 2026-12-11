import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { monthlyRegions } from "./regions";
import type { MonthlyEdition } from "./editions";
import { normalizeEmail, PRIVACY_VERSION, TRIAL_MS } from "../research/trial-policy";

export class MonthlyMailError extends Error {
  constructor(public readonly code: string, message: string, public readonly status = 503) {
    super(message);
    this.name = "MonthlyMailError";
  }
}
export const validMailUid = (uid: unknown): uid is string => typeof uid === "string" && /^[-A-Za-z0-9_]{12,128}$/.test(uid);
export const deliveryKey = (month: string, uid: string) => createHash("sha256").update(month + "\0" + uid).digest("hex");
export const recipientFingerprint = (recipient: MailRecipient) => createHash("sha256").update(JSON.stringify(recipient)).digest("hex");

export function kstDay(now: number) {
  if (!Number.isFinite(now)) throw new MonthlyMailError("INVALID_TIME", "현재 발행 시점을 확인할 수 없습니다.");
  return new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** No backlog: a forgotten release flag can never mail an old issue next month. */
export function releasedMailEdition(editions: readonly MonthlyEdition[], releaseMonth: string | undefined, now: number) {
  const today = kstDay(now), month = today.slice(0, 7);
  const edition = editions.filter((entry) => entry.status === "published").toSorted((a, b) => b.month.localeCompare(a.month))[0];
  if (!edition || edition.month !== month || releaseMonth !== month ||
      !/^\d{4}-\d{2}-\d{2}$/.test(edition.published) || edition.published > today ||
      edition.published.slice(0, 7) !== month || edition.sourceIssue > edition.published)
    throw new MonthlyMailError("EDITION_NOT_RELEASED", "이번 달 발행본과 발송 승인 설정을 확인해 주세요.");
  return edition;
}

export function verifyCron(authorization: string | null, secret: string | undefined) {
  if (!secret || secret.length < 32 || secret.length > 512 || /\s/.test(secret))
    throw new MonthlyMailError("CRON_NOT_CONFIGURED", "예약 작업 인증이 설정되지 않았습니다.");
  const expected = Buffer.from("Bearer " + secret);
  const received = Buffer.from(authorization ?? "");
  if (expected.length !== received.length || !timingSafeEqual(expected, received))
    throw new MonthlyMailError("UNAUTHORIZED", "예약 작업 인증이 필요합니다.", 401);
}

export type MailRunInput = { dryRun: boolean; limit: number; cursor: string | null };
export function mailRunInput(body: unknown): MailRunInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new MonthlyMailError("INVALID_REQUEST", "JSON 요청 형식을 확인해 주세요.", 400);
  const input = body as Record<string, unknown>;
  if (Object.keys(input).some((key) => !["dryRun", "limit", "cursor"].includes(key)) ||
      (input.dryRun !== undefined && typeof input.dryRun !== "boolean") ||
      (input.limit !== undefined && (!Number.isInteger(input.limit) || (input.limit as number) < 1 || (input.limit as number) > 10)) ||
      (input.cursor !== undefined && input.cursor !== null && !validMailUid(input.cursor)))
    throw new MonthlyMailError("INVALID_REQUEST", "발송 작업 입력을 확인해 주세요. 한 번에 최대 10개 계정을 확인합니다.", 400);
  return { dryRun: input.dryRun !== false, limit: input.limit === undefined ? 5 : input.limit as number, cursor: input.cursor as string | null ?? null };
}

export type MailSettings = { origin: string; from: string; signingKey: string; providerKey: string | null; dryRun: boolean };
export function mailSettings(env: Record<string, string | undefined>, dryRun: boolean): MailSettings {
  if (env.MONTHLY_EMAIL_ENABLED !== "true") throw new MonthlyMailError("MONTHLY_EMAIL_DISABLED", "월간 이메일 자동 발송은 아직 활성화되지 않았습니다.");
  if (!dryRun && env.MONTHLY_EMAIL_MODE !== "live") throw new MonthlyMailError("LIVE_NOT_ENABLED", "월간 이메일은 미리보기 모드입니다.");
  let origin: string;
  try {
    const parsed = new URL(env.APP_URL ?? "");
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash) throw Error();
    origin = parsed.origin;
  } catch { throw new MonthlyMailError("ORIGIN_NOT_CONFIGURED", "HTTPS 서비스 주소를 설정해 주세요."); }
  const from = normalizeEmail(env.MONTHLY_EMAIL_FROM);
  if (!from || from.endsWith("@resend.dev") || from.endsWith("@example.com"))
    throw new MonthlyMailError("SENDER_NOT_CONFIGURED", "인증된 전용 발신 이메일 주소를 설정해 주세요.");
  const signingKey = env.MONTHLY_EMAIL_UNSUBSCRIBE_SECRET;
  if (!signingKey || signingKey.length < 32 || signingKey.length > 512 || /\s/.test(signingKey))
    throw new MonthlyMailError("UNSUBSCRIBE_NOT_CONFIGURED", "수신해지 서명키를 설정해 주세요.");
  const providerKey = env.RESEND_API_KEY ?? null;
  if (!dryRun && (!providerKey || !/^re_[A-Za-z0-9_-]{16,}$/.test(providerKey) || env.MONTHLY_EMAIL_ONE_CLICK_READY !== "true"))
    throw new MonthlyMailError("PROVIDER_NOT_READY", "발송 공급자와 수신해지 헤더 검증을 마친 뒤 활성화해 주세요.");
  return { origin, from, signingKey, providerKey, dryRun };
}

export type MailIdentity = { uid: string; email: string | null; emailVerified: boolean; disabled: boolean };
export type MailSubscriber = {
  email: string | null; interestRegions: unknown; monthlyReportOptIn: unknown;
  reportCadence: unknown; privacyVersion: unknown; privacyAcceptedAt: string | null; revision: string;
};
export type MailGrant = { source: "trial" | "paid"; cycleId: string; startsAt: string; endsAt: string };
export type MailRecipient = { uid: string; email: string; regions: string[]; revision: string; grant: MailGrant };
export type MailTrial = { ticket: string; owner: unknown; plan: unknown; started: string | null };
/** Paid grants use the shared billing verifier, never a client or projection boolean. */
export function activeTrialMailGrant(uid: string, trial: MailTrial | null, now: number): MailGrant | null {
  const started = Date.parse(trial?.started ?? "");
  if (trial && /^[a-f0-9]{64}$/.test(trial.ticket) && trial.owner === uid && trial.plan === "trial" &&
      Number.isFinite(started) && started <= now && now < started + TRIAL_MS)
    return { source: "trial", cycleId: "trial", startsAt: new Date(started).toISOString(), endsAt: new Date(started + TRIAL_MS).toISOString() };
  return null;
}
export function eligibleMailRecipient(identity: MailIdentity, subscriber: MailSubscriber | null, grant: MailGrant | null, now: number): MailRecipient | null {
  if (!validMailUid(identity.uid) || identity.disabled || !identity.emailVerified || !subscriber || !grant) return null;
  const email = normalizeEmail(subscriber.email), authEmail = normalizeEmail(identity.email);
  const consent = Date.parse(subscriber.privacyAcceptedAt ?? "");
  const starts = Date.parse(grant.startsAt), ends = Date.parse(grant.endsAt);
  if (!email || email !== authEmail || subscriber.monthlyReportOptIn !== true || subscriber.reportCadence !== "monthly" ||
      subscriber.privacyVersion !== PRIVACY_VERSION || !Number.isFinite(consent) || consent > now || !subscriber.revision ||
      !Number.isFinite(starts) || !Number.isFinite(ends) || starts > now || ends <= now || ends <= starts) return null;
  const regions = subscriber.interestRegions;
  if (!Array.isArray(regions) || regions.length < 1 || regions.length > 3 || new Set(regions).size !== regions.length ||
      regions.some((code) => typeof code !== "string" || !monthlyRegions.some((region) => region.code === code))) return null;
  return { uid: identity.uid, email, regions: [...regions] as string[], revision: subscriber.revision, grant };
}

function unsubscribeMac(uid: string, secret: string) {
  return createHmac("sha256", secret).update("zipnote:monthly-unsubscribe:v1:" + uid).digest();
}
export function unsubscribeToken(uid: string, secret: string) {
  if (!validMailUid(uid) || secret.length < 32) throw new MonthlyMailError("INVALID_UNSUBSCRIBE", "수신해지 서명 설정을 확인해 주세요.");
  return "v1." + uid + "." + unsubscribeMac(uid, secret).toString("base64url");
}
/** No email address or account credential is present; this token can only opt out. */
export function unsubscribeUid(token: unknown, secrets: readonly string[]) {
  if (typeof token !== "string" || token.length > 190) return null;
  const [version, uid, signature, extra] = token.split(".");
  if (version !== "v1" || !validMailUid(uid) || extra !== undefined || !/^[A-Za-z0-9_-]{43}$/.test(signature ?? "")) return null;
  const received = Buffer.from(signature, "base64url");
  if (received.length !== 32 || received.toString("base64url") !== signature) return null;
  return secrets.slice(0, 2).some((secret) => secret.length >= 32 && timingSafeEqual(unsubscribeMac(uid, secret), received)) ? uid : null;
}

export async function limitedRequestBody(request: Request, maxBytes = 4096) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new MonthlyMailError("REQUEST_TOO_LARGE", "요청 크기를 초과했습니다.", 413);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks).toString("utf8");
}

export async function unsubscribeRequestMode(request: Request): Promise<"one-click" | "manual"> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("application/x-www-form-urlencoded") && !contentType.startsWith("multipart/form-data"))
    throw new MonthlyMailError("INVALID_REQUEST", "수신해지 확인 양식을 사용해 주세요.", 415);
  const body = await limitedRequestBody(request);
  let form: FormData;
  try { form = await new Request("https://zipnote.invalid/form", { method: "POST", headers: { "Content-Type": contentType }, body }).formData(); }
  catch { throw new MonthlyMailError("INVALID_REQUEST", "수신해지 양식을 확인해 주세요.", 400); }
  if (form.getAll("List-Unsubscribe").length === 1 && form.get("List-Unsubscribe") === "One-Click") return "one-click";
  if (form.getAll("confirm").length !== 1 || form.get("confirm") !== "monthly" || request.headers.get("origin") !== new URL(request.url).origin)
    throw new MonthlyMailError("INVALID_REQUEST", "수신해지 확인 버튼을 눌러 주세요.", 403);
  return "manual";
}
