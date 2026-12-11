import assert from "node:assert/strict";
import test from "node:test";
import { assertLinkedIdentity, emailLinkInput, nextEmailLinkAttempt } from "../src/lib/research/email-auth-policy";

test("email link completion binds input to the registered email and a bounded code", () => {
  const code = "a".repeat(40);
  assert.deepEqual(emailLinkInput({ email: "Reader@Example.com", oobCode: code }, "reader@example.com"), { email: "reader@example.com", oobCode: code });
  assert.throws(() => emailLinkInput({ email: "other@example.com", oobCode: code }, "reader@example.com"));
  assert.throws(() => emailLinkInput({ email: "reader@example.com", oobCode: "bad\ncode" }, "reader@example.com"));
  assert.throws(() => emailLinkInput({ email: "reader@example.com", oobCode: "a".repeat(2049) }, "reader@example.com"));
});

test("only the same UID and verified matching Firebase Auth address can complete linking", () => {
  const valid = { uid: "existing-uid", email: "reader@example.com", emailVerified: true };
  assert.doesNotThrow(() => assertLinkedIdentity("existing-uid", "reader@example.com", valid));
  assert.throws(() => assertLinkedIdentity("existing-uid", "reader@example.com", { ...valid, uid: "new-uid" }));
  assert.throws(() => assertLinkedIdentity("existing-uid", "reader@example.com", { ...valid, emailVerified: false }));
  assert.throws(() => assertLinkedIdentity("existing-uid", "reader@example.com", { ...valid, email: "other@example.com" }));
});

test("verification requests have a 60 second cooldown and five attempts per rolling day", () => {
  const now = Date.parse("2026-12-07T01:00:00Z");
  assert.deepEqual(nextEmailLinkAttempt(null, now), { attempts: 1, resetWindow: true });
  const record = { requestedAt: new Date(now - 60_001).toISOString(), windowStartedAt: new Date(now - 3_600_000).toISOString(), attempts: 1 };
  assert.deepEqual(nextEmailLinkAttempt(record, now), { attempts: 2, resetWindow: false });
  assert.throws(() => nextEmailLinkAttempt({ ...record, requestedAt: new Date(now - 59_999).toISOString() }, now));
  assert.throws(() => nextEmailLinkAttempt({ ...record, attempts: 5 }, now));
  assert.deepEqual(nextEmailLinkAttempt({ ...record, attempts: 5, windowStartedAt: new Date(now - 86_400_000).toISOString() }, now), { attempts: 1, resetWindow: true });
  assert.throws(() => nextEmailLinkAttempt({ ...record, attempts: 0 }, now));
  assert.throws(() => nextEmailLinkAttempt({ ...record, requestedAt: "invalid" }, now));
});
