import "server-only";
import config from "./firebase-web.json";
import { authorization, customerIdentity, customerSession, firebaseRequest, firestorePath, firestoreUrl, type CustomerSession } from "./customer";
import { assertLinkedIdentity, nextEmailLinkAttempt } from "./email-auth-policy";
import { TrialError } from "./trial-policy";
import { siteUrl } from "../seo";

const identityUrl = "https://identitytoolkit.googleapis.com/v1/accounts:";
export async function firebaseEmailAuthRequest(method: "sendOobCode" | "signInWithEmailLink", body: Record<string, unknown>) {
  const response = await fetch(`${identityUrl}${method}?key=${config.apiKey}`, {
    method: "POST", headers: { "Content-Type": "application/json", "X-Firebase-Locale": "ko" },
    body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(12000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = typeof data.error?.message === "string" ? data.error.message.split(" : ")[0] : "";
    if (["OPERATION_NOT_ALLOWED", "UNAUTHORIZED_DOMAIN", "INVALID_CONTINUE_URI", "MISSING_CONTINUE_URI", "CONFIGURATION_NOT_FOUND"].includes(code))
      throw new TrialError("이메일 인증 기능을 준비 중입니다. 잠시 후 다시 시도해 주세요.", 503);
    if (response.status === 429 || ["TOO_MANY_ATTEMPTS_TRY_LATER", "QUOTA_EXCEEDED"].includes(code))
      throw new TrialError("인증 요청이 많습니다. 잠시 후 다시 시도해 주세요.", 429);
    if (response.status >= 500) throw new TrialError("인증 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
    // Never disclose account existence or fall back to creating/merging another UID.
    throw new TrialError(method === "sendOobCode"
      ? "인증 링크를 보내지 못했습니다. 등록한 주소와 요청 상태를 확인해 주세요."
      : "인증 링크가 만료되었거나 이 계정에서 사용할 수 없습니다. 신청한 브라우저에서 새 링크를 요청해 주세요.", 400);
  }
  return data;
}

/** Persistent per-UID reservation, enforced independently by Firestore rules. */
async function reserveEmailLinkAttempt(session: CustomerSession) {
  const name = `${firestorePath}/emailLinkRequests/${session.uid}`;
  const document = await firebaseRequest(`${firestoreUrl}/emailLinkRequests/${session.uid}`, { headers: authorization(session) });
  const fields = document?.fields;
  const prior = document ? {
    requestedAt: fields?.requestedAt?.timestampValue ?? "",
    windowStartedAt: fields?.windowStartedAt?.timestampValue ?? "",
    attempts: Number(fields?.attempts?.integerValue),
  } : null;
  const next = nextEmailLinkAttempt(prior);
  if (document && typeof document.updateTime !== "string") throw new TrialError("인증 요청을 확인하지 못했습니다.", 503);
  await firebaseRequest(`${firestoreUrl}:commit`, {
    method: "POST", headers: { "Content-Type": "application/json", ...authorization(session) },
    body: JSON.stringify({ writes: [{
      update: { name, fields: {
        attempts: { integerValue: String(next.attempts) },
        ...(!next.resetWindow ? { windowStartedAt: { timestampValue: prior!.windowStartedAt } } : {}),
      } },
      updateTransforms: [
        { fieldPath: "requestedAt", setToServerValue: "REQUEST_TIME" },
        ...(next.resetWindow ? [{ fieldPath: "windowStartedAt", setToServerValue: "REQUEST_TIME" }] : []),
      ],
      currentDocument: document ? { updateTime: document.updateTime } : { exists: false },
    }] }),
  });
}

export async function sendCustomerEmailLink(session: CustomerSession, email: string) {
  const identity = await customerIdentity(session);
  if (identity.emailVerified && identity.email === email) return { sent: false, verified: true };
  if (identity.emailVerified && identity.email !== email)
    throw new TrialError("인증한 계정의 이메일과 등록한 주소가 다릅니다. 먼저 등록 정보를 확인해 주세요.", 409);
  await reserveEmailLinkAttempt(session);
  await firebaseEmailAuthRequest("sendOobCode", {
    requestType: "EMAIL_SIGNIN", email,
    continueUrl: new URL("/auth/verify", siteUrl).href,
    canHandleCodeInApp: true,
    // Omit dynamicLinkDomain: web email links use the default Firebase Hosting domain.
  });
  return { sent: true, verified: false };
}

export async function completeCustomerEmailLink(session: CustomerSession, email: string, oobCode: string) {
  const current = await customerIdentity(session);
  if (current.emailVerified && current.email === email) return session;
  if (current.emailVerified && current.email !== email)
    throw new TrialError("인증한 계정의 이메일과 등록한 주소가 다릅니다. 먼저 등록 정보를 확인해 주세요.", 409);
  const result = await firebaseEmailAuthRequest("signInWithEmailLink", { email, oobCode, idToken: session.idToken });
  if (result.localId !== session.uid || typeof result.refreshToken !== "string")
    throw new TrialError("기존 계정에 이메일을 연결하지 못했습니다.", 403);
  const linked = await customerSession(result.refreshToken);
  if (linked.uid !== session.uid) throw new TrialError("기존 계정을 확인하지 못했습니다.", 403);
  assertLinkedIdentity(session.uid, email, await customerIdentity(linked));
  return linked;
}
