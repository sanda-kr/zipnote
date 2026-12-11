import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { normalizeEmail, TrialError } from "./trial-policy";
import type { CustomerSession } from "./customer";

export const LOGIN_CHALLENGE_MS = 15 * 60_000;
export const LOGIN_RATE_RETENTION_MS = 2 * 86_400_000;
export const LOGIN_SESSION_MS = 14 * 86_400_000;
export const LOGIN_REQUEST_COOKIE = "zipnote_login_request";
export const ACCOUNT_COOKIE = "zipnote_account_session";
export const LOGIN_MESSAGE = "이메일 소유 확인을 마친 기존 계정이 있으면 로그인 링크를 보냅니다. 요청한 이 브라우저에서 메일의 링크를 열어 주세요.";

export type LoginBudget = { startedAt: number; requestedAt: number; attempts: number };
export type LoginLimit = { windowMs: number; max: number; cooldownMs?: number };
export type LoginChallenge = { uid: string | null; emailKey: string; state: string; createdAt: number; expiresAt: number };

export function validLoginSecret(secret: unknown): secret is string {
  return typeof secret === "string" && /^[A-Za-z0-9_-]{32,256}$/.test(secret);
}
export function loginFingerprint(secret: string, kind: "email" | "ip" | "request" | "mail-proof", value: string) {
  if (!validLoginSecret(secret)) throw new TrialError("이메일 재로그인을 준비 중입니다.", 503);
  return createHmac("sha256", secret).update(`zipnote-login-v1/${kind}/${value}`).digest("hex");
}
/** Unknown and known addresses have the same failure path without mailbox proof. */
export function assertMailedLoginProof(record: { mailProofKey?: unknown } | null, proof: unknown, secret: string) {
  const valid = typeof proof === "string" && /^[a-f0-9]{64}$/.test(proof);
  const actual = loginFingerprint(secret, "mail-proof", valid ? proof : "invalid");
  const expected = typeof record?.mailProofKey === "string" && /^[a-f0-9]{64}$/.test(record.mailProofKey) ? record.mailProofKey : "0".repeat(64);
  if (!timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex")) || !valid)
    throw new TrialError("로그인 링크를 사용할 수 없습니다. 이 브라우저에서 새 로그인 링크를 요청해 주세요.", 400);
}
export function returningEmail(value: unknown) {
  const email = normalizeEmail(value);
  if (!email) throw new TrialError("이메일 주소를 확인해 주세요.");
  return email;
}
export function trustedLoginIp(headers: Headers, onVercel: boolean) {
  // Only Vercel's overwritten edge header is trusted. Local tests share one
  // bucket; user-supplied X-Forwarded-For must never provide an escape hatch.
  if (!onVercel) return "local-shared";
  const ip = headers.get("x-vercel-forwarded-for")?.trim();
  if (!ip || !isIP(ip)) throw new TrialError("로그인 요청 출처를 확인하지 못했습니다.", 503);
  return ip;
}
export function nextLoginBudget(record: LoginBudget | null, limit: LoginLimit, now = Date.now()): LoginBudget {
  if (record && (!Number.isFinite(record.startedAt) || !Number.isFinite(record.requestedAt) || record.startedAt > record.requestedAt || record.requestedAt > now || !Number.isInteger(record.attempts) || record.attempts < 1))
    throw new TrialError("로그인 요청 상태를 확인하지 못했습니다.", 503);
  if (record && (now - record.requestedAt < (limit.cooldownMs ?? 0) || (now - record.startedAt < limit.windowMs && record.attempts >= limit.max)))
    throw new TrialError("로그인 요청이 많습니다. 잠시 후 다시 시도해 주세요.", 429);
  return {
    startedAt: !record || now - record.startedAt >= limit.windowMs ? now : record.startedAt,
    requestedAt: now,
    attempts: !record || now - record.startedAt >= limit.windowMs ? 1 : record.attempts + 1,
  };
}
export function assertLoginChallenge(record: LoginChallenge | null, emailKey: string, now = Date.now()): string {
  if (!record || record.state !== "pending" || record.emailKey !== emailKey || !record.uid || !/^[-A-Za-z0-9_]{12,128}$/.test(record.uid) || !Number.isFinite(record.createdAt) || !Number.isFinite(record.expiresAt) || record.createdAt > now || record.expiresAt <= now || record.expiresAt - record.createdAt > LOGIN_CHALLENGE_MS)
    throw new TrialError("로그인 링크를 사용할 수 없습니다. 이 브라우저에서 새 로그인 링크를 요청해 주세요.", 400);
  return record.uid;
}
export function assertReturningIdentity(expectedUid: string, email: string, result: { uid?: unknown; email?: unknown; emailVerified?: unknown; isNewUser?: unknown }) {
  if (result.uid !== expectedUid || normalizeEmail(result.email) !== email || result.emailVerified !== true || result.isNewUser === true)
    throw new TrialError("기존 계정을 확인하지 못했습니다. 새 로그인 링크를 요청해 주세요.", 403);
}
export function assertRecentSignIn(authTime: unknown, now = Date.now()) {
  if (typeof authTime !== "number" || !Number.isFinite(authTime) || authTime * 1000 > now + 30_000 || now - authTime * 1000 > 5 * 60_000)
    throw new TrialError("로그인 확인 시간이 지났습니다. 새 링크를 요청해 주세요.", 401);
}

type ExistingUser = { uid: string; email?: string; emailVerified: boolean; disabled: boolean };
type EmailSignIn = { localId?: unknown; idToken?: unknown; refreshToken?: unknown; isNewUser?: unknown };
type VerifiedToken = { uid: string; email?: string; email_verified?: boolean; auth_time: number };
export type ReturningIdentityGateway = {
  lookup(uid: string): Promise<ExistingUser>;
  signIn(email: string, code: string): Promise<EmailSignIn>;
  verify(idToken: string): Promise<VerifiedToken>;
  createCookie(idToken: string, expiresIn: number): Promise<string>;
};

/** The only successful result contains the same UID in both account sessions. */
export async function authenticateReturningIdentity(gateway: ReturningIdentityGateway, uid: string, email: string, code: string, now?: number) {
  const current = await gateway.lookup(uid);
  if (current.disabled) throw new TrialError("기존 계정을 확인하지 못했습니다.", 403);
  assertReturningIdentity(uid, email, current);
  const result = await gateway.signIn(email, code);
  if (result.localId !== uid || result.isNewUser === true || typeof result.idToken !== "string" || typeof result.refreshToken !== "string")
    throw new TrialError("기존 계정을 확인하지 못했습니다. 새 링크를 요청해 주세요.", 403);
  const token = await gateway.verify(result.idToken);
  assertReturningIdentity(uid, email, { uid: token.uid, email: token.email, emailVerified: token.email_verified, isNewUser: result.isNewUser });
  assertRecentSignIn(token.auth_time, now ?? Date.now());
  const accountCookie = await gateway.createCookie(result.idToken, LOGIN_SESSION_MS);
  const session: CustomerSession = { uid, idToken: result.idToken, refreshToken: result.refreshToken, email, emailVerified: true };
  return { session, accountCookie };
}
