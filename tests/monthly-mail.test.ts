import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import { monthlyEditions } from "../src/lib/monthly/editions";
import { buildMonthlyReport } from "../src/lib/monthly/model";
import { monthlyEmail } from "../src/lib/monthly/mail-content";
import {
  activeTrialMailGrant, deliveryKey, eligibleMailRecipient, limitedRequestBody, mailRunInput, mailSettings,
  releasedMailEdition, unsubscribeRequestMode, unsubscribeToken, unsubscribeUid, verifyCron,
  type MailIdentity, type MailRecipient, type MailSettings, type MailSubscriber,
} from "../src/lib/monthly/mail-policy";
import { runMonthlyMail, type MailOutcome, type MonthlyMailStore } from "../src/lib/monthly/mail-worker";

const now = Date.parse("2026-12-07T03:00:00Z"), uid = "monthly_test_account_123";
const secret = "unit-test-signing-key-" + "x".repeat(32);
const identity: MailIdentity = { uid, email: "reader@example.com", emailVerified: true, disabled: false };
const subscriber: MailSubscriber = { email: identity.email, interestRegions: ["11440"], monthlyReportOptIn: true, reportCadence: "monthly", privacyVersion: "2026-12-07", privacyAcceptedAt: "2026-12-07T02:00:00Z", revision: "r1" };
const trial = { ticket: "a".repeat(64), owner: uid, plan: "trial", started: "2026-12-01T00:00:00Z" };
const grant = activeTrialMailGrant(uid, trial, now)!;
const recipient: MailRecipient = eligibleMailRecipient(identity, subscriber, grant, now)!;
const settings: MailSettings = { origin: "https://zipnote-alpha.vercel.app", from: "reports@zipnote.test", signingKey: secret, providerKey: null, dryRun: true };
const edition = monthlyEditions[0];
const book = JSON.parse(gunzipSync(readFileSync(new URL("../data/research/2026-12-07.json.gz", import.meta.url))).toString());
const calendar = JSON.parse(readFileSync(new URL("../data/calendar/2026-12-07.json", import.meta.url), "utf8"));
const report = buildMonthlyReport(book, calendar, edition.month, "11440");
const reports = new Map([["11440", report]]);

function memoryStore(options: { settlementFails?: boolean; confirm?: boolean } = {}) {
  const records = new Map<string, { state: string; attemptId: string }>();
  let claims = 0;
  const store: MonthlyMailStore = {
    async page() { return { uids: [uid], more: false }; },
    async recipient() { return recipient; },
    async alreadyAttempted(value, month) { return records.has(deliveryKey(month, value)); },
    async claim(value, draft) {
      const key = deliveryKey(draft.month, value.uid);
      if (records.has(key)) return "duplicate";
      claims += 1;
      records.set(key, { state: "attempting", attemptId: "claim-1" });
      return { key, attemptId: "claim-1" };
    },
    async confirm() { return options.confirm !== false; },
    async settle(claim, outcome) {
      if (options.settlementFails) throw Error("simulated storage outage");
      records.set(claim.key, { state: outcome.state, attemptId: claim.attemptId });
    },
  };
  return { store, records, claims: () => claims };
}

test("monthly mail is disabled by default; live needs independent release/provider gates and bounded input", () => {
  assert.deepEqual(mailRunInput({}), { dryRun: true, limit: 5, cursor: null });
  assert.throws(() => mailRunInput({ limit: 11 }));
  assert.throws(() => mailRunInput({ dryRun: "false" }));
  assert.throws(() => mailRunInput({ email: "arbitrary@example.com" }));
  assert.throws(() => verifyCron(null, undefined));
  assert.throws(() => verifyCron("Bearer wrong", secret));
  verifyCron("Bearer " + secret, secret);
  assert.throws(() => mailSettings({}, true));
  const env = { MONTHLY_EMAIL_ENABLED: "true", APP_URL: settings.origin, MONTHLY_EMAIL_FROM: settings.from, MONTHLY_EMAIL_UNSUBSCRIBE_SECRET: secret };
  assert.equal(mailSettings(env, true).dryRun, true);
  assert.throws(() => mailSettings(env, false));
  assert.throws(() => mailSettings({ ...env, MONTHLY_EMAIL_MODE: "live", RESEND_API_KEY: "re_" + "x".repeat(32) }, false));
});

test("only the released current KST month can be sent; stale, future and draft editions fail closed", () => {
  assert.equal(releasedMailEdition(monthlyEditions, "2026-12", now).month, "2026-12");
  assert.throws(() => releasedMailEdition(monthlyEditions, undefined, now));
  assert.throws(() => releasedMailEdition(monthlyEditions, "2026-12", Date.parse("2026-12-31T15:00:00Z")));
  assert.throws(() => releasedMailEdition(monthlyEditions, "2026-12", Date.parse("2026-12-06T14:59:59Z")));
  assert.throws(() => releasedMailEdition([{ ...edition, status: "draft" }], "2026-12", now));
});

test("subscriber input cannot grant mail entitlement or replace verified Firebase Auth identity", () => {
  assert.ok(recipient);
  assert.equal(eligibleMailRecipient({ ...identity, emailVerified: false }, subscriber, grant, now), null);
  assert.equal(eligibleMailRecipient({ ...identity, disabled: true }, subscriber, grant, now), null);
  assert.equal(eligibleMailRecipient({ ...identity, email: "another@example.com" }, subscriber, grant, now), null);
  assert.equal(eligibleMailRecipient(identity, { ...subscriber, monthlyReportOptIn: false }, grant, now), null);
  assert.equal(eligibleMailRecipient(identity, { ...subscriber, interestRegions: ["11440", "11440"] }, grant, now), null);
  assert.equal(eligibleMailRecipient(identity, subscriber, null, now), null);
  assert.equal(activeTrialMailGrant(uid, { ...trial, owner: "another_account_123" }, now), null);
  assert.equal(activeTrialMailGrant(uid, trial, Date.parse("2026-12-31T00:00:00Z")), null);
});

test("unsubscribe signatures cannot opt out a different UID and allow explicit key rotation", () => {
  const token = unsubscribeToken(uid, secret);
  assert.equal(unsubscribeUid(token, [secret]), uid);
  assert.equal(unsubscribeUid(token.replace(uid, "another_account_123"), [secret]), null);
  assert.equal(unsubscribeUid(token, ["different-key-" + "x".repeat(32)]), null);
  assert.equal(unsubscribeUid(token, ["new-key-" + "y".repeat(32), secret]), uid);
  assert.equal(unsubscribeUid(token + ".extra", [secret]), null);
  assert.ok(!token.includes(identity.email!));
});

test("one-click accepts both RFC form formats without cookies; manual POST needs origin and confirmation", async () => {
  const url = "https://zipnote-alpha.vercel.app/email/unsubscribe?token=test";
  assert.equal(await unsubscribeRequestMode(new Request(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "List-Unsubscribe=One-Click" })), "one-click");
  const form = new FormData(); form.set("List-Unsubscribe", "One-Click");
  assert.equal(await unsubscribeRequestMode(new Request(url, { method: "POST", body: form })), "one-click");
  assert.equal(await unsubscribeRequestMode(new Request(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", origin: settings.origin }, body: "confirm=monthly" })), "manual");
  await assert.rejects(unsubscribeRequestMode(new Request(url, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", origin: "https://untrusted.example" }, body: "confirm=monthly" })));
  await assert.rejects(limitedRequestBody(new Request(url, { method: "POST", body: "x".repeat(4097) })));
});

test("monthly email uses the actual fixed source values and includes readable + machine unsubscribe", () => {
  assert.equal(report.current.count, 69);
  const message = monthlyEmail(edition, recipient, reports, settings);
  assert.deepEqual(message.to, [identity.email]);
  assert.match(message.text, /수록 거래 69건/);
  assert.match(message.text, /16\.5억 원/);
  assert.match(message.text, /2026-11-01~2026-11-30/);
  assert.match(message.text, /monthly-2026-12-11440\.pdf/);
  assert.equal(message.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.match(message.headers["List-Unsubscribe"], /^<https:\/\/zipnote-alpha\.vercel\.app\/email\/unsubscribe\?token=/);
});

test("dry run inspects but never reserves, writes or calls the email provider", async () => {
  const memory = memoryStore(); let sends = 0;
  const result = await runMonthlyMail({ store: memory.store, sender: async () => { sends += 1; throw Error(); }, edition, reports, settings, input: mailRunInput({}), clock: () => now });
  assert.equal(result.previewed, 1); assert.equal(result.dryRun, true);
  assert.equal(sends, 0); assert.equal(memory.claims(), 0); assert.equal(memory.records.size, 0);
});

test("concurrent runs and later retries invoke the provider at most once for month + UID", async () => {
  const memory = memoryStore(); let sends = 0;
  const sender = async (): Promise<MailOutcome> => { sends += 1; return { state: "accepted", providerId: "mock-provider-id" }; };
  const options = { store: memory.store, sender, edition, reports, settings: { ...settings, dryRun: false }, input: mailRunInput({ dryRun: false }), clock: () => now };
  await Promise.all([runMonthlyMail(options), runMonthlyMail(options)]);
  await runMonthlyMail(options);
  assert.equal(sends, 1); assert.equal(memory.claims(), 1);
  assert.equal(memory.records.get(deliveryKey(edition.month, uid))?.state, "accepted");
});

test("accepted mail with a failed status write remains blocked; transport uncertainty also cannot retry", async () => {
  for (const settlementFails of [false, true]) {
    const memory = memoryStore({ settlementFails }); let sends = 0;
    const sender = async (): Promise<MailOutcome> => { sends += 1; return settlementFails ? { state: "accepted", providerId: "mock-provider-id" } : { state: "unknown", code: "TIMEOUT" }; };
    const options = { store: memory.store, sender, edition, reports, settings: { ...settings, dryRun: false }, input: mailRunInput({ dryRun: false }), clock: () => now };
    const result = await runMonthlyMail(options);
    assert.equal(result.status, "needs_review"); assert.equal(result.unknown, 1);
    await runMonthlyMail({ ...options, clock: () => now + 2 * 86400000 });
    assert.equal(sends, 1);
    assert.equal(memory.records.get(deliveryKey(edition.month, uid))?.state, settlementFails ? "attempting" : "unknown");
  }
});

test("consent or grant changing after a claim cancels the email before provider submission", async () => {
  const memory = memoryStore({ confirm: false }); let sends = 0;
  const result = await runMonthlyMail({ store: memory.store, sender: async () => { sends += 1; throw Error(); }, edition, reports, settings: { ...settings, dryRun: false }, input: mailRunInput({ dryRun: false }), clock: () => now });
  assert.equal(result.cancelled, 1); assert.equal(sends, 0);
});
