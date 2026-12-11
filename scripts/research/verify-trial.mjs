// Deliberate live verification. Never run in CI or a wildcard test command.
// Creates two temporary anonymous identities, one .invalid customer registration,
// sends no email, deletes the customer and both identities in finally.
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

if (!process.argv.includes("--run-synthetic") || !process.env.ZIPNOTE_TEST_BASE_URL) {
  throw Error("Set ZIPNOTE_TEST_BASE_URL to the intended deployment and pass --run-synthetic.");
}
const base = new URL(process.env.ZIPNOTE_TEST_BASE_URL);
assert.ok(base.protocol === "https:" || (base.protocol === "http:" && ["127.0.0.1", "localhost"].includes(base.hostname)), "HTTPS or local test server required");
const config = JSON.parse(await readFile(new URL("../../src/lib/research/firebase-web.json", import.meta.url), "utf8"));
assert.equal(config.projectId, "sanda-zipnote", "Dedicated project only");
const auth = "https://identitytoolkit.googleapis.com/v1/accounts:";
const db = "https://firestore.googleapis.com/v1/projects/" + config.projectId + "/databases/(default)/documents";
const pass = "zn_" + randomBytes(32).toString("hex");
const digest = (value) => createHash("sha256").update(value).digest("hex");
const ticket = digest(pass);
const signal = digest("launch-interest/" + pass);
const email = "zipnote-test-" + randomBytes(8).toString("hex") + "@example.invalid";
const identities = [];
const cookieJar = new Map();
const checks = [];
let failed = false;
let cleanup = [];

async function call(url, init = {}) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(60000) });
  const data = await response.json().catch(() => null);
  return { response, data };
}
async function anonymous() {
  const { response, data } = await call(auth + "signUp?key=" + config.apiKey, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ returnSecureToken: true }),
  });
  assert.equal(response.status, 200, "Anonymous test identity creation");
  assert.ok(data?.localId && data?.idToken && data?.refreshToken, "Identity response fields");
  identities.push(data);
  return data;
}
async function api(action, body = {}) {
  const headers = { "Content-Type": "application/json", Origin: base.origin };
  if (cookieJar.size) headers.Cookie = [...cookieJar].map(([key, value]) => key + "=" + value).join("; ");
  if (process.env.ZIPNOTE_TEST_BYPASS_SECRET) headers["x-vercel-protection-bypass"] = process.env.ZIPNOTE_TEST_BYPASS_SECRET;
  const result = await call(new URL("/api/pro/pass", base), { method: "POST", headers, body: JSON.stringify({ action, ...body }) });
  for (const cookie of result.response.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const separator = pair.indexOf("=");
    if (separator > 0) cookieJar.set(pair.slice(0, separator), pair.slice(separator + 1));
  }
  return result;
}
async function document(collection, id, token) {
  return call(db + "/" + collection + "/" + id, token ? { headers: { Authorization: "Bearer " + token } } : {});
}

try {
  const first = await anonymous();
  // Record candidate paths before the first write. A timed-out HTTP response can
  // still mean the atomic commit succeeded, so cleanup must never depend on it.
  cleanup = ["owners/" + first.localId, "trials/" + ticket, "signals/" + signal];
  const registration = {
    pass, refreshToken: first.refreshToken, email,
    privacyAccepted: true, privacyVersion: "2026-12-07",
    interestRegions: ["11440", "11680"], monthlyReportOptIn: false, marketingOptIn: false,
  };
  const created = await api("start", registration);
  assert.equal(created.response.status, 200, "Registration API success");
  assert.equal(created.data?.plan, "trial");
  assert.equal(created.data?.customer?.email, email);
  assert.equal(created.response.headers.get("cache-control"), "private, no-store");
  const trial = await document("trials", ticket);
  assert.equal(trial.response.status, 200);
  const started = trial.data.fields.started.timestampValue;
  assert.equal(created.data.expiry, new Date(Date.parse(started) + 30 * 86400000).toISOString(), "Exactly 30 days from immutable server start");
  checks.push("customer persisted, 30-day server expiry, private response");

  const ownerRead = await document("subscribers", first.localId, first.idToken);
  assert.equal(ownerRead.response.status, 200);
  assert.equal(ownerRead.data.fields.email.stringValue, email);
  assert.deepEqual(ownerRead.data.fields.interestRegions.arrayValue.values.map((value) => value.stringValue), registration.interestRegions);
  const consentAt = ownerRead.data.fields.privacyAcceptedAt.timestampValue;
  assert.equal((await document("subscribers", first.localId)).response.status, 403, "No public subscriber read");
  const second = await anonymous();
  assert.equal((await document("subscribers", first.localId, second.idToken)).response.status, 403, "No cross-owner subscriber read");
  assert.equal((await call(db + "/subscribers", { headers: { Authorization: "Bearer " + first.idToken } })).response.status, 403, "No subscriber enumeration");
  checks.push("owner read permitted; public, other-owner and list reads denied");

  const repeated = await api("start", registration);
  assert.equal(repeated.response.status, 200);
  assert.equal(repeated.data.expiry, created.data.expiry, "Retry never extends trial");
  assert.equal((await document("subscribers", first.localId, first.idToken)).data.fields.privacyAcceptedAt.timestampValue, consentAt, "Retry preserves original consent time");
  const otherPass = "zn_" + randomBytes(32).toString("hex");
  assert.equal((await api("start", { ...registration, pass: otherPass })).response.status, 409, "Same owner cannot mint another trial");
  assert.equal((await document("trials", digest(otherPass))).response.status, 404);
  checks.push("same request idempotent; second trial denied");

  const updated = await api("profile", { ...registration, interestRegions: ["11350"] });
  assert.equal(updated.response.status, 200);
  const persisted = await document("subscribers", first.localId, first.idToken);
  assert.deepEqual(persisted.data.fields.interestRegions.arrayValue.values.map((value) => value.stringValue), ["11350"]);
  assert.equal(persisted.data.fields.monthlyReportOptIn.booleanValue, false);
  assert.equal(persisted.data.fields.marketingOptIn.booleanValue, false);
  checks.push("preferences update persists without enabling delivery");

  const deleted = await api("delete-customer");
  assert.equal(deleted.response.status, 200);
  assert.equal(deleted.data.customer, null);
  assert.equal(deleted.data.expiry, created.data.expiry);
  assert.equal((await document("subscribers", first.localId, first.idToken)).response.status, 404, "Own customer data removed");
  await api("leave");
  checks.push("customer deleted; existing trial retained; session closed");
} catch (error) {
  failed = true;
  // Assertion messages contain operation labels only; do not print request bodies,
  // response bodies, emails, cookies, recovery codes or credentials.
  console.error("Synthetic verification failed:", error instanceof Error ? error.message.split("\n")[0] : "unknown error");
} finally {
  for (const identity of identities) {
    try {
      const removal = await call(db + "/subscribers/" + identity.localId, { method: "DELETE", headers: { Authorization: "Bearer " + identity.idToken } });
      if (![200, 204, 404].includes(removal.response.status)) failed = true;
    } catch { failed = true; }
    try {
      const removal = await call(auth + "delete?key=" + config.apiKey, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: identity.idToken }) });
      if (removal.response.status !== 200) failed = true;
    } catch { failed = true; }
  }
  const file = path.join(process.cwd(), "tmp", "trial-check-cleanup.json");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ projectId: config.projectId, records: cleanup, reason: "Synthetic non-customer trial records; remove via authorized admin console after verification." }, null, 2) + "\n", { mode: 0o600 });
  console.log(JSON.stringify({ passed: !failed, checks, temporaryIdentities: identities.length, remainingNonCustomerRecords: cleanup.length, cleanupFile: file }));
}
if (failed) process.exitCode = 1;
