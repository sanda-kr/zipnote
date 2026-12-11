import { normalizeEmail, TrialError } from "./trial-policy";

export type EmailLinkAttempt = { requestedAt: string; windowStartedAt: string; attempts: number };
export function nextEmailLinkAttempt(record: EmailLinkAttempt | null, now = Date.now()) {
  if (!record) return { attempts: 1, resetWindow: true };
  const requested = Date.parse(record.requestedAt), start = Date.parse(record.windowStartedAt);
  if (!Number.isFinite(requested) || !Number.isFinite(start) || start > requested || requested > now + 10000 || !Number.isInteger(record.attempts) || record.attempts < 1 || record.attempts > 5)
    throw new TrialError("인증 요청 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  if (now - requested < 60_000)
    throw new TrialError("인증 링크는 1분에 한 번 요청할 수 있습니다. 잠시 후 다시 시도해 주세요.", 429);
  if (now - start >= 24 * 60 * 60_000) return { attempts: 1, resetWindow: true };
  if (record.attempts >= 5)
    throw new TrialError("인증 링크 요청 횟수를 모두 사용했습니다. 첫 요청 후 24시간이 지나면 다시 요청할 수 있습니다.", 429);
  return { attempts: record.attempts + 1, resetWindow: false };
}

export function emailLinkInput(value: Record<string, unknown>, registeredEmail: string) {
  const email = normalizeEmail(value.email);
  if (!email || email !== normalizeEmail(registeredEmail))
    throw new TrialError("체험을 신청할 때 등록한 이메일 주소를 입력해 주세요.");
  if (typeof value.oobCode !== "string" || value.oobCode.length < 16 || value.oobCode.length > 2048 || /[\s\u0000-\u001f\u007f]/.test(value.oobCode))
    throw new TrialError("인증 링크를 확인할 수 없습니다. 메일의 링크를 다시 열어 주세요.");
  return { email, oobCode: value.oobCode };
}

export function assertLinkedIdentity(expectedUid: string, email: string, result: { uid: string; email: string | null; emailVerified: boolean }) {
  if (result.uid !== expectedUid || result.email !== normalizeEmail(email) || result.emailVerified !== true)
    throw new TrialError("기존 계정의 이메일 확인을 완료하지 못했습니다. 신청한 브라우저에서 다시 열어 주세요.", 403);
}
