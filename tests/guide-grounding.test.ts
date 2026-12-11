import assert from "node:assert/strict";
import { test } from "node:test";
import { evidenceSchema, guideDocumentSchema, guideRequestSchema, validateGuideGrounding, type GuideDocument, type GuideEvidence } from "../src/lib/guide/schema";

const codes = ["11440", "11200"];
const evidence: GuideEvidence[] = codes.map((region, i) => ({
  id: "S" + (i + 1), region, kind: "official", title: "정책 검증용 합성 자료",
  url: "https://cleanup.seoul.go.kr/example-" + region,
  excerpt: "실제 지역 분석에 사용하지 않는 테스트 자료입니다.", published: null, checked: "2026-12-07",
}));
function fixture(): GuideDocument {
  return guideDocumentSchema.parse({
    title: "검증용 가이드", summary: "합성 자료의 구조를 확인합니다.",
    keyFindings: Array.from({ length: 3 }, () => ({ text: "확인된 자료", sourceIds: ["S1"] })),
    regions: codes.map((code, i) => ({ code, name: i === 0 ? "마포구" : "성동구", overview: "자료 범위", developments: [{ name: "시험 사업", stage: "미확인", fact: "진행 단계 미확인", sourceIds: ["S" + (i + 1)], nextCheck: "공식 자료 확인" }], news: [{ title: "시험 소식", fact: "자료에 있는 사실", interpretation: "별도 해석", sourceIds: ["S" + (i + 1)] }], strengths: ["비교 항목"], limitations: ["자료 제한"] })),
    comparison: Array.from({ length: 3 }, () => ({ topic: "비교", kind: "fact", notes: codes.map((code) => ({ code, text: "시험 항목" })), sourceIds: ["S1", "S2"] })),
    scenarios: ["기준", "개선", "악화"].map((name) => ({ name, conditions: ["조건"], interpretation: "조건별 해석", uncertainty: "불확실성" })),
    nextSteps: ["공고 확인", "단지 확인", "면적 확인", "현장 확인"], limitations: ["자료 제한", "일정 미확정"],
  });
}

test("AI 가이드 입력은 지원하는 서로 다른 2~3개 지역과 명시한 목적만 받는다", () => {
  const input = { requestId: "1e37f92b-040f-4b79-9542-0236b0e7a964", regions: codes, purpose: "move", horizon: "6m" };
  assert.ok(guideRequestSchema.safeParse(input).success);
  for (const change of [{ regions: ["11440"] }, { regions: ["11440", "11440"] }, { regions: ["11440", "99999"] }, { prompt: "임의 지시" }, { purpose: "invest" }]) {
    assert.equal(guideRequestSchema.safeParse({ ...input, ...change }).success, false);
  }
});

test("실제 수집한 출처 ID와 해당 지역의 공식 근거 없이는 보고서를 저장하지 않는다", () => {
  assert.equal(validateGuideGrounding(fixture(), evidence, codes).regions.length, 2);
  const missing = fixture(); missing.keyFindings[0].sourceIds = ["invented"];
  assert.throws(() => validateGuideGrounding(missing, evidence, codes), /REPORT_SOURCE_INVALID/);
  const wrongRegion = fixture(); wrongRegion.regions[0].developments[0].sourceIds = ["S2"];
  assert.throws(() => validateGuideGrounding(wrongRegion, evidence, codes), /REPORT_REGION_SOURCE_REQUIRED/);
  const wrongNews = fixture(); wrongNews.regions[0].news[0].sourceIds = ["S2"];
  assert.throws(() => validateGuideGrounding(wrongNews, evidence, codes), /REPORT_REGION_SOURCE_REQUIRED/);
  assert.throws(() => validateGuideGrounding(fixture(), evidence.map((source) => ({ ...source, kind: "news" })), codes), /REPORT_OFFICIAL_SOURCE_REQUIRED/);
});

test("지역 누락과 중복 비교·시나리오 및 실행 가능한 출처 URL을 거절한다", () => {
  const wrong = fixture(); wrong.comparison[0].notes[1].code = codes[0];
  assert.throws(() => validateGuideGrounding(wrong, evidence, codes), /REPORT_COMPARISON_REGIONS_INVALID/);
  const scenarios = fixture(); scenarios.scenarios[2].name = "기준";
  assert.throws(() => validateGuideGrounding(scenarios, evidence, codes), /REPORT_SCENARIOS_INVALID/);
  for (const url of ["javascript:alert(1)", "https://user:secret@example.com/a", "http://example.com/a"]) {
    assert.equal(evidenceSchema.safeParse({ ...evidence[0], url }).success, false);
  }
});

function editorialFixture(): GuideDocument {
  const result = fixture();
  result.keyFindings = result.keyFindings.map((finding) => ({ ...finding, title: "짧은 결론", evidence: "제공된 시험 근거", interpretation: "근거의 의미", action: "다음 확인 행동" }));
  result.regions.forEach((region) => region.developments.forEach((project) => {
    project.asOf = "2026-12-07 확인"; project.change = "이전과의 변화 비교 자료 없음"; project.unconfirmed = ["입주 일정"];
  }));
  result.scenarios.forEach((scenario) => { scenario.signals = [{ signal: "공식 변경이 확인되는 경우", response: "조건을 다시 비교", sourceIds: ["S1", "S2"] }]; });
  result.nextActions = ["first", "next", "monitor"].map((priority) => ({ priority: priority as "first" | "next" | "monitor", title: "다음 확인", reason: "확인이 필요한 이유", check: "공식 원문을 확인", sourceIds: ["S1", "S2"] }));
  return result;
}

test("기존 schemaVersion 1 본문은 새 편집 필드 없이 계속 읽을 수 있다", () => {
  const old = fixture();
  assert.ok(guideDocumentSchema.safeParse(old).success);
  assert.equal(validateGuideGrounding(old, evidence, codes), old);
  assert.throws(() => validateGuideGrounding(old, evidence, codes, { requireEditorial: true }), /REPORT_DEVELOPMENT_CONTEXT_REQUIRED/);
  assert.equal(validateGuideGrounding(editorialFixture(), evidence, codes, { requireEditorial: true }).keyFindings.length, 3);
});

test("신규 보고서의 정비 단계는 실제 공식 발췌와 일치하는 인용을 요구한다", () => {
  const official = evidence.map((source) => ({ ...source, excerpt: "시험 사업 현재단계는 조합설립인가입니다. 실제 보고서에는 사용하지 않습니다." }));
  const valid = editorialFixture();
  valid.regions[0].developments[0].stage = "조합설립인가";
  valid.regions[0].developments[0].evidenceQuote = "현재단계는 조합설립인가입니다.";
  assert.equal(validateGuideGrounding(valid, official, codes, { requireEditorial: true }), valid);
  const invented = structuredClone(valid); invented.regions[0].developments[0].evidenceQuote = "2027년 착공이 확정되었습니다.";
  assert.throws(() => validateGuideGrounding(invented, official, codes, { requireEditorial: true }), /REPORT_OFFICIAL_QUOTE_INVALID/);
  const mismatch = structuredClone(valid); mismatch.regions[0].developments[0].stage = "사업시행인가";
  assert.throws(() => validateGuideGrounding(mismatch, official, codes, { requireEditorial: true }), /REPORT_STAGE_QUOTE_MISMATCH/);
  const missing = structuredClone(valid); delete missing.regions[0].developments[0].evidenceQuote;
  assert.throws(() => validateGuideGrounding(missing, official, codes, { requireEditorial: true }), /REPORT_OFFICIAL_QUOTE_REQUIRED/);
});

test("판단 변경 신호와 다음 행동도 실재한 출처를 연결해야 한다", () => {
  const wrongSignal = editorialFixture(); wrongSignal.scenarios[0].signals![0].sourceIds = ["invented"];
  assert.throws(() => validateGuideGrounding(wrongSignal, evidence, codes, { requireEditorial: true }), /REPORT_SOURCE_INVALID/);
  const wrongAction = editorialFixture(); wrongAction.nextActions![0].sourceIds = ["invented"];
  assert.throws(() => validateGuideGrounding(wrongAction, evidence, codes, { requireEditorial: true }), /REPORT_SOURCE_INVALID/);
  const noSummary = editorialFixture(); delete noSummary.keyFindings[0].action;
  assert.throws(() => validateGuideGrounding(noSummary, evidence, codes, { requireEditorial: true }), /REPORT_EDITORIAL_STRUCTURE_REQUIRED/);
});
