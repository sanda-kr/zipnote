/** Shared policy contains no credentials and is safe to import in the form. */
import { monthlyRegions } from "../monthly/regions";
export const TRIAL_DAYS = 30;
export const TRIAL_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;
export const PRIVACY_VERSION = "2026-12-07";
export const CUSTOMER_COOKIE = "zipnote_customer_session";

export type TrialState = {
  plan: "free" | "trial" | "pro" | "expired";
  expiry: string | null;
  interested: boolean;
};

export type Enrollment = {
  email: string;
  privacyVersion: typeof PRIVACY_VERSION;
  interestRegions: string[];
  monthlyReportOptIn: boolean;
  reportCadence: "monthly";
  marketingOptIn: boolean;
};

export class TrialError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "TrialError";
  }
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || /[\u0000-\u001f\u007f]/.test(email)) return null;
  const parts = email.split("@");
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  if (
    !local ||
    local.length > 64 ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..") ||
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) ||
    !domain.includes(".") ||
    domain.length > 253 ||
    !domain.split(".").every((label) =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label),
    )
  )
    return null;
  return email;
}

export function enrollment(value: Record<string, unknown>): Enrollment {
  const email = normalizeEmail(value.email);
  if (!email) throw new TrialError("이메일 주소를 확인해 주세요.");
  if (value.privacyAccepted !== true)
    throw new TrialError("이메일 수집·이용에 동의해 주세요.");
  if (value.privacyVersion !== PRIVACY_VERSION)
    throw new TrialError("안내 내용이 갱신되었습니다. 새로고침 후 다시 동의해 주세요.");
  if (typeof value.marketingOptIn !== "boolean")
    throw new TrialError("소식 수신 선택을 확인해 주세요.");
  const regions = value.interestRegions;
  if (
    !Array.isArray(regions) ||
    regions.length < 1 ||
    regions.length > 3 ||
    new Set(regions).size !== regions.length ||
    regions.some((code) => typeof code !== "string" || !monthlyRegions.some((region) => region.code === code))
  )
    throw new TrialError("관심 지역을 1곳부터 3곳까지 선택해 주세요. 현재 서울 25개 구를 지원합니다.");
  if (typeof value.monthlyReportOptIn !== "boolean")
    throw new TrialError("월간 지역 리포트 수신 여부를 확인해 주세요.");
  return {
    email,
    privacyVersion: PRIVACY_VERSION,
    interestRegions: regions,
    monthlyReportOptIn: value.monthlyReportOptIn,
    reportCadence: "monthly",
    marketingOptIn: value.marketingOptIn,
  };
}

/** Expiry is derived from the immutable server start, never from a retry. */
export function trialState(
  source: { plan?: string; started?: string; until?: string },
  now = Date.now(),
): TrialState {
  const started = Date.parse(source.started ?? "");
  const isTrial = source.plan === "trial";
  const isPro = source.plan === "pro";
  const until = isPro
    ? Date.parse(source.until ?? "")
    : isTrial && Number.isFinite(started)
      ? started + TRIAL_MS
      : Number.NaN;
  const active =
    Number.isFinite(now) &&
    Number.isFinite(until) &&
    until > now &&
    (isPro || (isTrial && started <= now));
  return {
    plan: active ? (isPro ? "pro" : "trial") : "expired",
    expiry: Number.isFinite(until) ? new Date(until).toISOString() : null,
    interested: false,
  };
}
