import "server-only";
import { randomBytes } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { adminLedgerConfigured, getLedgerAdminApp } from "../guide/admin-ledger";
import { validMaintenanceSecret } from "../guide/maintenance-auth";
import { siteUrl } from "../seo";
import { firebaseEmailAuthRequest } from "./email-auth";
import { normalizeEmail, TrialError } from "./trial-policy";
import {
  assertLoginChallenge, assertMailedLoginProof, authenticateReturningIdentity, loginFingerprint,
  LOGIN_CHALLENGE_MS, LOGIN_RATE_RETENTION_MS,
  nextLoginBudget, validLoginSecret, type LoginBudget, type LoginLimit,
} from "./returning-login-policy";

export function returningLoginConfigured() {
  return process.env.ZIPNOTE_LOGIN_ENABLED === "true" && adminLedgerConfigured() &&
    validLoginSecret(process.env.ZIPNOTE_LOGIN_HMAC_SECRET) &&
    process.env.ZIPNOTE_LOGIN_RETENTION_CONFIRMED === "true" && validMaintenanceSecret(process.env.CRON_SECRET);
}
function setup() {
  if (!returningLoginConfigured()) throw new TrialError("이메일 재로그인을 준비 중입니다. 기존 기기의 등록 정보 또는 이용권 복구코드를 이용해 주세요.", 503);
  const app = getLedgerAdminApp();
  if (!app) throw new TrialError("이메일 재로그인을 준비 중입니다.", 503);
  return { app, secret: process.env.ZIPNOTE_LOGIN_HMAC_SECRET!, db: getFirestore(app) };
}
const millis = (value: unknown) => value instanceof Timestamp ? value.toMillis() : Number.NaN;

/** Count every valid address equally; unknown accounts receive the same response. */
export async function reserveReturningLogin(email: string, clientIp: string) {
  const { db, secret } = setup();
  const health = await db.collection("maintenance_status").doc("login_requests").get();
  const checkedAt = millis(health.data()?.completedAt);
  if (!Number.isFinite(checkedAt) || checkedAt > Date.now() || checkedAt < Date.now() - 48 * 3600_000)
    throw new TrialError("이메일 재로그인 운영 상태를 확인하고 있습니다. 잠시 후 다시 시도해 주세요.", 503);
  const emailKey = loginFingerprint(secret, "email", email);
  const ipKey = loginFingerprint(secret, "ip", clientIp);
  const nonce = randomBytes(32).toString("hex");
  const mailProof = randomBytes(32).toString("hex");
  const rules: { id: string; limit: LoginLimit }[] = [
    { id: `email-${emailKey}`, limit: { windowMs: 86_400_000, max: 5, cooldownMs: 60_000 } },
    { id: `ip-hour-${ipKey}`, limit: { windowMs: 3_600_000, max: 10 } },
    { id: `ip-day-${ipKey}`, limit: { windowMs: 86_400_000, max: 30 } },
    { id: "global-hour", limit: { windowMs: 3_600_000, max: 30 } },
    { id: "global-day", limit: { windowMs: 86_400_000, max: 100 } },
  ];
  await db.runTransaction(async (transaction) => {
    const now = Date.now();
    const refs = rules.map((rule) => db.collection("customer_login_limits").doc(rule.id));
    const records = await transaction.getAll(...refs);
    const budgets = records.map((record, index) => {
      const data = record.data();
      const previous: LoginBudget | null = data ? { startedAt: millis(data.startedAt), requestedAt: millis(data.requestedAt), attempts: data.attempts } : null;
      return nextLoginBudget(previous, rules[index].limit, now);
    });
    budgets.forEach((budget, index) => transaction.set(refs[index], {
      startedAt: Timestamp.fromMillis(budget.startedAt), requestedAt: Timestamp.fromMillis(now),
      attempts: budget.attempts, expiresAt: Timestamp.fromMillis(now + LOGIN_RATE_RETENTION_MS),
    }));
    transaction.create(db.collection("customer_login_requests").doc(loginFingerprint(secret, "request", nonce)), {
      uid: null, emailKey, mailProofKey: loginFingerprint(secret, "mail-proof", mailProof), state: "preparing", createdAt: Timestamp.fromMillis(now), expiresAt: Timestamp.fromMillis(now + LOGIN_CHALLENGE_MS),
    });
  }, { maxAttempts: 5 });
  return { nonce, mailProof };
}

/** Runs in Next after(), so lookup/provider timing is not an enumeration signal. */
export async function deliverReturningLogin(email: string, nonce: string, mailProof: string) {
  const { app, db, secret } = setup();
  const ref = db.collection("customer_login_requests").doc(loginFingerprint(secret, "request", nonce));
  try {
    let user;
    try { user = await getAuth(app).getUserByEmail(email); }
    catch (error) {
      if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
    }
    if (!user || user.disabled || !user.emailVerified || normalizeEmail(user.email) !== email) {
      await ref.update({ state: "unavailable" });
      return;
    }
    const ready = await db.runTransaction(async (transaction) => {
      const request = await transaction.get(ref);
      if (request.data()?.state !== "preparing" || millis(request.data()?.expiresAt) <= Date.now()) return false;
      transaction.update(ref, { state: "pending", uid: user.uid });
      return true;
    });
    if (!ready) return;
    const continueUrl = new URL("/auth/login", siteUrl);
    continueUrl.searchParams.set("loginProof", mailProof);
    await firebaseEmailAuthRequest("sendOobCode", {
      requestType: "EMAIL_SIGNIN", email, continueUrl: continueUrl.href, canHandleCodeInApp: true,
    });
  } catch {
    // Never persist an email, IP, one-time code, or raw provider error.
    await ref.update({ state: "unavailable" }).catch(() => undefined);
  }
}

export async function completeReturningLogin(email: string, oobCode: string, nonce: string | undefined, mailProof: unknown) {
  const { app, db, secret } = setup();
  if (!nonce || !/^[a-f0-9]{64}$/.test(nonce)) throw new TrialError("로그인 링크를 요청한 브라우저에서 다시 열어 주세요.", 400);
  const ref = db.collection("customer_login_requests").doc(loginFingerprint(secret, "request", nonce));
  const uid = await db.runTransaction(async (transaction) => {
    const document = await transaction.get(ref);
    const data = document.data();
    // This independent 256-bit value is delivered only to the mailbox. Neither
    // the request response nor its cookie contains it. Check it before UID,
    // pending state, account lookup, or an OOB provider call can differ.
    assertMailedLoginProof(data ?? null, mailProof, secret);
    const result = assertLoginChallenge(data ? {
      uid: data.uid, state: data.state, emailKey: data.emailKey, createdAt: millis(data.createdAt), expiresAt: millis(data.expiresAt),
    } : null, loginFingerprint(secret, "email", email));
    // A code attempt is single-use, including network failures. Never retry the
    // same challenge into a second session or fall back to account creation.
    transaction.update(ref, { state: "used", usedAt: FieldValue.serverTimestamp() });
    return result;
  });
  const auth = getAuth(app);
  return authenticateReturningIdentity({
    lookup: (id) => auth.getUser(id),
    signIn: (address, code) => firebaseEmailAuthRequest("signInWithEmailLink", { email: address, oobCode: code }),
    verify: (token) => auth.verifyIdToken(token, true),
    createCookie: (token, expiresIn) => auth.createSessionCookie(token, { expiresIn }),
  }, uid, email, oobCode);
}

/** Daily maintenance is independent of login enablement and email delivery. */
export async function purgeReturningLoginRecords(limit = 200) {
  const app = getLedgerAdminApp();
  if (!app) return { enabled: false, removed: 0, moreMayRemain: false };
  const db = getFirestore(app);
  let removed = 0, moreMayRemain = false;
  for (const name of ["customer_login_requests", "customer_login_limits"]) {
    const count = await db.runTransaction(async (transaction) => {
      const documents = await transaction.get(db.collection(name).where("expiresAt", "<=", Timestamp.now()).orderBy("expiresAt").limit(limit));
      documents.docs.forEach((document) => transaction.delete(document.ref));
      return documents.size;
    });
    removed += count;
    moreMayRemain ||= count === limit;
  }
  if (!moreMayRemain) await db.collection("maintenance_status").doc("login_requests").set({ completedAt: FieldValue.serverTimestamp() });
  return { enabled: true, removed, moreMayRemain };
}
