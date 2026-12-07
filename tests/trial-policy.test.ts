import assert from "node:assert/strict";
import test from "node:test";
import {
  enrollment,
  normalizeEmail,
  PRIVACY_VERSION,
  TRIAL_MS,
  trialState,
} from "../src/lib/research/trial-policy";

test("체험은 최초 서버 시작부터 정확히 30일이며 만료 순간 무료 권한으로 돌아간다", () => {
  const started = "2026-12-07T12:00:00.000Z";
  const start = Date.parse(started);
  const record = { plan: "trial", started };
  assert.equal(trialState(record, start).plan, "trial");
  assert.equal(trialState(record, start + TRIAL_MS - 1).plan, "trial");
  assert.equal(trialState(record, start + TRIAL_MS).plan, "expired");
  assert.equal(trialState(record, start).expiry, "2027-01-06T12:00:00.000Z");
  assert.equal(
    trialState(record, start + 10 * 86400000).expiry,
    trialState(record, start).expiry,
  );
});

test("기존 7일 체험도 시작일을 보존하고 30일 기간을 적용한다", () => {
  const started = "2026-11-15T00:00:00.000Z";
  const state = trialState({ plan: "trial", started }, Date.parse("2026-12-07T00:00:00Z"));
  assert.equal(state.plan, "trial");
  assert.equal(state.expiry, "2026-12-15T00:00:00.000Z");
});

test("알 수 없는 요금제·깨진 시작 시각·미래 시작 시각은 권한을 발급하지 않는다", () => {
  const now = Date.parse("2026-12-07T00:00:00Z");
  assert.equal(trialState({ plan: "trial", started: "invalid" }, now).plan, "expired");
  assert.equal(trialState({ plan: "premium", started: "2026-12-06T00:00:00Z" }, now).plan, "expired");
  assert.equal(trialState({ plan: "trial", started: "2026-12-08T00:00:00Z" }, now).plan, "expired");
});

test("운영자 Pro 기간은 명시된 until을 사용하고 체험 기간으로 늘리지 않는다", () => {
  const record = { plan: "pro", until: "2026-12-08T00:00:00.000Z" };
  assert.equal(trialState(record, Date.parse("2026-12-07T00:00:00Z")).plan, "pro");
  assert.equal(trialState(record, Date.parse(record.until)).plan, "expired");
});

test("이메일을 정규화하고 제어문자·부정확한 주소·과도한 길이를 거절한다", () => {
  assert.equal(normalizeEmail(" Reader+Home@Example.COM "), "reader+home@example.com");
  for (const email of [null, "", "reader", "a@@example.com", ".a@example.com", "a..b@example.com", "a@-example.com", "a@example..com", "a\r\nb@example.com", `${"a".repeat(65)}@example.com`])
    assert.equal(normalizeEmail(email), null);
});

test("필수 동의·현재 안내 버전을 요구하며 선택 동의 거절도 등록할 수 있다", () => {
  const valid = { email: "reader@example.com", privacyAccepted: true, privacyVersion: PRIVACY_VERSION, marketingOptIn: false, interestRegions: ["11440"], monthlyReportOptIn: true };
  assert.equal(enrollment(valid).marketingOptIn, false);
  assert.throws(() => enrollment({ ...valid, privacyAccepted: false }), /동의/);
  assert.throws(() => enrollment({ ...valid, privacyVersion: "older" }), /갱신/);
  assert.throws(() => enrollment({ ...valid, marketingOptIn: "true" }), /선택/);
});

test("서울 지원 지역 1~3곳을 중복 없이 저장하며 리포트 수신과 마케팅을 분리한다", () => {
  const valid = { email: "reader@example.com", privacyAccepted: true, privacyVersion: PRIVACY_VERSION, marketingOptIn: false, interestRegions: ["11440", "11680", "11710"], monthlyReportOptIn: true };
  const result = enrollment(valid);
  assert.deepEqual(result.interestRegions, valid.interestRegions);
  assert.equal(result.monthlyReportOptIn, true);
  assert.equal(result.marketingOptIn, false);
  assert.equal(result.reportCadence, "monthly");
  for (const interestRegions of [[], ["99999"], ["11000"], ["11440", "11440"], ["11440", "11680", "11710", "11350"]])
    assert.throws(() => enrollment({ ...valid, interestRegions }), /관심 지역/);
  assert.equal(enrollment({ ...valid, monthlyReportOptIn: false }).monthlyReportOptIn, false);
});
