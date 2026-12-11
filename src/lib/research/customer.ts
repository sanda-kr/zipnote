import "server-only";
import config from "./firebase-web.json";
import { normalizeEmail, TrialError, type Enrollment } from "./trial-policy";

export const firestorePath = `projects/${config.projectId}/databases/(default)/documents`;
export const firestoreUrl = `https://firestore.googleapis.com/v1/${firestorePath}`;

export type CustomerSession = {
  uid: string;
  idToken: string;
  refreshToken: string;
  email?: string | null;
  emailVerified?: boolean;
};

export type Customer = {
  email: string;
  emailVerified: boolean;
  interestRegions: string[];
  monthlyReportOptIn: boolean;
  reportCadence: "monthly";
  marketingOptIn: boolean;
  privacyVersion: string;
};

type CustomerDocument = {
  fields?: {
    email?: { stringValue?: string };
    emailVerified?: { booleanValue?: boolean };
    interestRegions?: { arrayValue?: { values?: { stringValue?: string }[] } };
    monthlyReportOptIn?: { booleanValue?: boolean };
    marketingOptIn?: { booleanValue?: boolean };
    privacyVersion?: { stringValue?: string };
  };
};

export async function firebaseRequest(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    ...options,
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 404) return null;
  if (!response.ok)
    throw new TrialError("저장소에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  if (response.status === 204) return null;
  return response.json();
}

/** Google verifies the refresh token's signature, project and current user. */
export async function customerSession(token: unknown): Promise<CustomerSession> {
  if (typeof token !== "string" || token.length < 50 || token.length > 4096 || /\s/.test(token))
    throw new TrialError("고객 정보 관리 세션을 확인할 수 없습니다. 다시 등록해 주세요.", 401);
  const response = await fetch(
    `https://securetoken.googleapis.com/v1/token?key=${config.apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    },
  );
  if (!response.ok)
    throw new TrialError(
      response.status >= 500
        ? "인증 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요."
        : "고객 정보 관리 세션이 만료되었습니다. 이 기기에서 로그아웃 후 다시 등록해 주세요.",
      response.status >= 500 ? 503 : 401,
    );
  const data = await response.json();
  if (
    typeof data.user_id !== "string" ||
    !/^[-A-Za-z0-9_]{12,128}$/.test(data.user_id) ||
    typeof data.id_token !== "string" ||
    typeof data.refresh_token !== "string"
  )
    throw new TrialError("고객 정보 관리 세션을 확인할 수 없습니다.", 401);
  // securetoken's project_id is a project *number* in its documented response.
  // This JWT came directly from Google's successful refresh response, not the
  // request body. Google has already verified the refresh token. Check the
  // returned token's audience/issuer/subject before accepting our project.
  let claims: { aud?: string; iss?: string; sub?: string; exp?: number; email?: string; email_verified?: boolean };
  try {
    claims = JSON.parse(Buffer.from(data.id_token.split(".")[1], "base64url").toString("utf8"));
  } catch {
    throw new TrialError("고객 정보 관리 세션을 확인할 수 없습니다.", 401);
  }
  if (
    claims.aud !== config.projectId ||
    claims.iss !== `https://securetoken.google.com/${config.projectId}` ||
    claims.sub !== data.user_id ||
    typeof claims.exp !== "number" ||
    claims.exp * 1000 <= Date.now()
  ) throw new TrialError("고객 정보 관리 세션을 확인할 수 없습니다.", 401);
  return { uid: data.user_id, idToken: data.id_token, refreshToken: data.refresh_token, email: normalizeEmail(claims.email), emailVerified: claims.email_verified === true };
}

export async function customerIdentity(session: CustomerSession) {
  const response = await firebaseRequest(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${config.apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken: session.idToken }),
  });
  const user = response?.users?.[0];
  if (!user || user.localId !== session.uid)
    throw new TrialError("고객 인증 정보를 확인할 수 없습니다.", 401);
  return { uid: session.uid, email: normalizeEmail(user.email), emailVerified: user.emailVerified === true };
}

export function authorization(session: CustomerSession) {
  return { Authorization: `Bearer ${session.idToken}` };
}

export async function customer(session: CustomerSession): Promise<Customer | null> {
  const document: CustomerDocument | null = await firebaseRequest(
    `${firestoreUrl}/subscribers/${session.uid}`,
    { headers: authorization(session) },
  );
  if (!document) return null;
  const email = normalizeEmail(document.fields?.email?.stringValue);
  if (!email) throw new TrialError("등록 정보를 다시 확인해 주세요.", 503);
  return {
    email,
    emailVerified: document.fields?.emailVerified?.booleanValue === true && session.emailVerified === true && session.email === email,
    interestRegions: (document.fields?.interestRegions?.arrayValue?.values ?? []).flatMap((value) => typeof value.stringValue === "string" ? [value.stringValue] : []),
    monthlyReportOptIn: document.fields?.monthlyReportOptIn?.booleanValue === true,
    reportCadence: "monthly",
    marketingOptIn: document.fields?.marketingOptIn?.booleanValue === true,
    privacyVersion: document.fields?.privacyVersion?.stringValue ?? "",
  };
}

export function customerWrite(
  session: CustomerSession,
  input: Enrollment,
  existing: Customer | null,
) {
  if (session.emailVerified === true && session.email !== input.email)
    throw new TrialError("인증한 계정의 이메일로 등록해 주세요. 이메일 변경은 운영팀에 문의할 수 있습니다.", 409);
  const renewed = !existing || existing.email !== input.email || existing.privacyVersion !== input.privacyVersion;
  return {
    update: {
      name: `${firestorePath}/subscribers/${session.uid}`,
      fields: {
        email: { stringValue: input.email },
        emailVerified: { booleanValue: session.emailVerified === true && session.email === input.email },
        interestRegions: { arrayValue: { values: input.interestRegions.map((code) => ({ stringValue: code })) } },
        monthlyReportOptIn: { booleanValue: input.monthlyReportOptIn },
        reportCadence: { stringValue: "monthly" },
        privacyVersion: { stringValue: input.privacyVersion },
        marketingOptIn: { booleanValue: input.marketingOptIn },
      },
    },
    ...(existing ? { updateMask: { fieldPaths: ["email", "emailVerified", "interestRegions", "monthlyReportOptIn", "reportCadence", "privacyVersion", "marketingOptIn"] } } : {}),
    updateTransforms: [
      { fieldPath: "marketingUpdatedAt", setToServerValue: "REQUEST_TIME" },
      { fieldPath: "monthlyUpdatedAt", setToServerValue: "REQUEST_TIME" },
      ...(renewed ? [{ fieldPath: "privacyAcceptedAt", setToServerValue: "REQUEST_TIME" }] : []),
      ...(!existing ? [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }] : []),
    ],
    currentDocument: { exists: existing !== null },
  };
}

export async function saveCustomer(session: CustomerSession, input: Enrollment) {
  const existing = await customer(session);
  if (existing?.email === input.email && existing.privacyVersion === input.privacyVersion && existing.marketingOptIn === input.marketingOptIn && existing.monthlyReportOptIn === input.monthlyReportOptIn && existing.interestRegions.join(",") === input.interestRegions.join(","))
    return existing;
  await firebaseRequest(`${firestoreUrl}:commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authorization(session) },
    body: JSON.stringify({ writes: [customerWrite(session, input, existing)] }),
  });
  const stored = await customer(session);
  if (!stored || stored.email !== input.email || stored.marketingOptIn !== input.marketingOptIn || stored.monthlyReportOptIn !== input.monthlyReportOptIn || stored.interestRegions.join(",") !== input.interestRegions.join(","))
    throw new TrialError("등록 정보를 저장하지 못했습니다. 다시 시도해 주세요.", 503);
  return stored;
}

export async function setMarketing(session: CustomerSession, enabled: boolean) {
  if (!(await customer(session))) throw new TrialError("등록한 이메일이 없습니다.", 404);
  await firebaseRequest(`${firestoreUrl}:commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authorization(session) },
    body: JSON.stringify({ writes: [{
      update: {
        name: `${firestorePath}/subscribers/${session.uid}`,
        fields: { marketingOptIn: { booleanValue: enabled } },
      },
      updateMask: { fieldPaths: ["marketingOptIn"] },
      updateTransforms: [{ fieldPath: "marketingUpdatedAt", setToServerValue: "REQUEST_TIME" }],
      currentDocument: { exists: true },
    }] }),
  });
  return customer(session);
}

export async function deleteCustomer(session: CustomerSession) {
  await firebaseRequest(`${firestoreUrl}/subscribers/${session.uid}`, {
    method: "DELETE",
    headers: authorization(session),
  });
  if (await customer(session))
    throw new TrialError("등록 정보 삭제를 완료하지 못했습니다. 다시 시도해 주세요.", 503);
}

/** The security rule separately checks verified Firebase token email equality. */
export async function markCustomerVerified(session: CustomerSession, email: string) {
  const [identity, stored] = await Promise.all([customerIdentity(session), customer(session)]);
  const normalized = normalizeEmail(email);
  if (!identity.emailVerified || !normalized || identity.email !== normalized || stored?.email !== normalized)
    throw new TrialError("등록한 이메일의 소유 확인을 완료해 주세요.", 403);
  await firebaseRequest(`${firestoreUrl}:commit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authorization(session) },
    body: JSON.stringify({ writes: [{
      update: { name: `${firestorePath}/subscribers/${session.uid}`, fields: { emailVerified: { booleanValue: true } } },
      updateMask: { fieldPaths: ["emailVerified"] },
      currentDocument: { exists: true },
    }] }),
  });
  return customer(session);
}
