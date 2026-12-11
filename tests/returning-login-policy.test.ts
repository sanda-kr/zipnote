import test from "node:test";
import assert from "node:assert/strict";
import {
  assertLoginChallenge, assertMailedLoginProof, authenticateReturningIdentity, loginFingerprint, LOGIN_CHALLENGE_MS, LOGIN_SESSION_MS,
  nextLoginBudget, returningEmail, trustedLoginIp, validLoginSecret, type ReturningIdentityGateway,
} from "../src/lib/research/returning-login-policy";
import { emailCodeFromLink, loginProofFromLink } from "../src/lib/research/email-link-parser";

const now = Date.parse("2026-12-07T04:00:00Z"), uid = "already-existing-uid", email = "reader@example.com";

test("login limits count requests independently of account existence and enforce exact boundaries", () => {
  const limit = { max: 5, windowMs: 86400000, cooldownMs: 60000 };
  const first = nextLoginBudget(null, limit, now);
  assert.equal(first.attempts, 1);
  assert.throws(() => nextLoginBudget(first, limit, now + 59999));
  assert.equal(nextLoginBudget(first, limit, now + 60000).attempts, 2);
  assert.throws(() => nextLoginBudget({ ...first, attempts: 5 }, limit, now + 60000));
  assert.equal(nextLoginBudget({ ...first, attempts: 5 }, limit, now + 86400000).attempts, 1);
  assert.throws(() => nextLoginBudget({ ...first, requestedAt: now + 1 }, limit, now));
  assert.throws(() => nextLoginBudget({ ...first, attempts: Number.NaN }, limit, now));
});

test("login limiter keys are normalized HMAC values separated by purpose", () => {
  const secret = "x".repeat(64), address = returningEmail("Reader@Example.com");
  assert.equal(address, email);
  assert.equal(loginFingerprint(secret, "email", address), loginFingerprint(secret, "email", email));
  assert.notEqual(loginFingerprint(secret, "email", email), loginFingerprint(secret, "ip", email));
  assert.notEqual(loginFingerprint(secret, "email", email), loginFingerprint("y".repeat(64), "email", email));
  assert.equal(validLoginSecret("too-short"), false);
  assert.throws(() => returningEmail("reader\n@example.com"));
});

test("only the Vercel-managed client address supplies an IP bucket", () => {
  const headers = new Headers({ "x-forwarded-for": "198.51.100.2", "x-vercel-forwarded-for": "192.0.2.1" });
  assert.equal(trustedLoginIp(headers, true), "192.0.2.1");
  assert.equal(trustedLoginIp(headers, false), "local-shared");
  headers.delete("x-vercel-forwarded-for");
  assert.throws(() => trustedLoginIp(headers, true));
  headers.set("x-vercel-forwarded-for", "192.0.2.1, 192.0.2.2");
  assert.throws(() => trustedLoginIp(headers, true));
});

test("login challenge is bound to one existing UID, requested email, time, and unused state", () => {
  const record = { uid, emailKey: "fingerprint", state: "pending", createdAt: now, expiresAt: now + LOGIN_CHALLENGE_MS };
  assert.equal(assertLoginChallenge(record, "fingerprint", now), uid);
  for (const changed of [
    { state: "used" }, { state: "preparing" }, { state: "unavailable" }, { uid: null }, { emailKey: "other" },
    { expiresAt: now }, { createdAt: now + 1 }, { expiresAt: now + LOGIN_CHALLENGE_MS + 1 },
  ]) assert.throws(() => assertLoginChallenge({ ...record, ...changed }, "fingerprint", now));
  assert.throws(() => assertLoginChallenge(null, "fingerprint", now));
});

test("mailbox-only proof rejects probes equally before account existence or status is accessed", () => {
  const secret = "s".repeat(64), proof = "b".repeat(64), cookie = "c".repeat(64);
  const mailProofKey = loginFingerprint(secret, "mail-proof", proof);
  const known = { mailProofKey, get uid(): string { throw Error("UID must not be inspected before proof"); } };
  assert.doesNotThrow(() => assertMailedLoginProof(known, proof, secret));
  const errors: string[] = [];
  for (const record of [known, { mailProofKey }, null]) {
    for (const attempted of [undefined, "", cookie, "a".repeat(64)]) {
      try { assertMailedLoginProof(record, attempted, secret); assert.fail("request cookie is not mailbox proof"); }
      catch (error) { errors.push((error as Error).message); }
    }
  }
  assert.equal(new Set(errors).size, 1);
  assert.match(errors[0], /로그인 링크를 사용할 수 없습니다/);
});

function gateway(overrides: Partial<ReturningIdentityGateway> = {}) {
  const calls: string[] = [];
  const service: ReturningIdentityGateway = {
    async lookup() { calls.push("lookup"); return { uid, email, emailVerified: true, disabled: false }; },
    async signIn(address) { calls.push("signIn"); assert.equal(address, email); return { localId: uid, idToken: "verified-id-token", refreshToken: "same-user-refresh", isNewUser: false }; },
    async verify(token) { calls.push("verify"); assert.equal(token, "verified-id-token"); return { uid, email, email_verified: true, auth_time: now / 1000 }; },
    async createCookie(token, expiresIn) { calls.push("cookie"); assert.equal(token, "verified-id-token"); assert.equal(expiresIn, LOGIN_SESSION_MS); return "same-user-server-session"; },
    ...overrides,
  };
  return { calls, service };
}

test("returning login gives API refresh and server page cookies the same verified existing UID", async () => {
  const { service, calls } = gateway();
  const result = await authenticateReturningIdentity(service, uid, email, "email-code", now);
  assert.equal(result.session.uid, uid);
  assert.equal(result.session.refreshToken, "same-user-refresh");
  assert.equal(result.session.emailVerified, true);
  assert.equal(result.accountCookie, "same-user-server-session");
  assert.deepEqual(calls, ["lookup", "signIn", "verify", "cookie"]);
});

test("disabled, unverified or changed accounts never reach email sign-in", async () => {
  for (const changed of [{ disabled: true }, { emailVerified: false }, { email: "other@example.com" }, { uid: "different-owner" }]) {
    const { service, calls } = gateway({ async lookup() { return { uid, email, emailVerified: true, disabled: false, ...changed }; } });
    await assert.rejects(authenticateReturningIdentity(service, uid, email, "email-code", now));
    assert.equal(calls.length, 0);
  }
});

test("new or different Firebase users never receive either session and have no signup fallback", async () => {
  for (const changed of [{ isNewUser: true }, { localId: "another-uid" }, { refreshToken: undefined }]) {
    const { service, calls } = gateway({ async signIn() { return { localId: uid, idToken: "token", refreshToken: "refresh", isNewUser: false, ...changed }; } });
    await assert.rejects(authenticateReturningIdentity(service, uid, email, "email-code", now));
    assert.deepEqual(calls, ["lookup"]);
  }
});

test("token identity, verification and fresh authentication are all checked before cookie issuance", async () => {
  for (const changed of [{ uid: "different-uid" }, { email: "other@example.com" }, { email_verified: false }, { auth_time: now / 1000 - 301 }, { auth_time: now / 1000 + 31 }]) {
    const { service, calls } = gateway({ async verify() { return { uid, email, email_verified: true, auth_time: now / 1000, ...changed }; } });
    await assert.rejects(authenticateReturningIdentity(service, uid, email, "email-code", now));
    assert.deepEqual(calls, ["lookup", "signIn"]);
  }
});

test("provider failures stop the flow without any alternate login or account creation", async () => {
  const { service, calls } = gateway({ async signIn() { throw Error("provider unreachable"); } });
  await assert.rejects(authenticateReturningIdentity(service, uid, email, "email-code", now));
  assert.deepEqual(calls, ["lookup"]);
});

test("email action parser rejects wrong projects and handles Firebase nested web links", () => {
  const code = "a".repeat(40), url = `https://example.test/auth/login?mode=signIn&oobCode=${code}&apiKey=our-key`;
  assert.equal(emailCodeFromLink(url, "our-key"), code);
  assert.equal(emailCodeFromLink("https://example.test/?link=" + encodeURIComponent(url), "our-key"), code);
  assert.equal(emailCodeFromLink(url, "different-key"), null);
  assert.equal(emailCodeFromLink(url.replace("signIn", "resetPassword"), "our-key"), null);
  assert.equal(emailCodeFromLink("invalid", "our-key"), null);
  const proof = "b".repeat(64), continueUrl = `https://example.test/auth/login?loginProof=${proof}`;
  assert.equal(loginProofFromLink(continueUrl + "&mode=signIn&oobCode=" + code), proof);
  assert.equal(loginProofFromLink(url + "&continueUrl=" + encodeURIComponent(continueUrl)), proof);
  assert.equal(loginProofFromLink("https://example.test/?link=" + encodeURIComponent(url + "&continueUrl=" + encodeURIComponent(continueUrl))), proof);
  assert.equal(loginProofFromLink(url), null);
  assert.equal(loginProofFromLink(continueUrl.replace(proof, "invalid")), null);
});
