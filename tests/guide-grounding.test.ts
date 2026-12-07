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
