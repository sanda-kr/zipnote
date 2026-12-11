import assert from "node:assert/strict";
import { test } from "node:test";
import { buildGuideMetrics, comparablePeriod, largestComplexShare, readGuideMetrics, restoreGuideMetrics, type GuideSnapshot } from "../src/lib/guide/presentation";
import { normalizeResearchEvidence } from "../src/lib/guide/research-policy";
import type { GuideEvidence } from "../src/lib/guide/schema";

// Isolated synthetic inputs: none are used as customer report data.
const period = (month: string, count: number, bandCount: number, bandMedian: number | null, available = true) => ({
  month, count, bandCount, bandMedian, coverage: { completePeriod: true }, source: available ? { dataset: "synthetic-fixture" } : null,
  complexes: count > 0 ? [{ name: "시험 단지 A", dong: "시험동", count: 4 }, { name: "시험 단지 B", dong: "시험동", count: 6 }] : [],
});
function snapshots(): GuideSnapshot[] {
  return [
    { code: "11440", name: "마포구", month: "2026-12", checked: "2026-12-07", current: period("2026-11", 20, 4, 120000), previous: period("2026-10", 10, 2, 100000) },
    { code: "11200", name: "성동구", month: "2026-12", checked: "2026-12-07", current: period("2026-11", 40, 2, 140000), previous: period("2026-10", 0, 0, null, false) },
  ];
}
function sources(reports = snapshots()): GuideEvidence[] {
  return reports.map((report, index) => ({ id: `D${index + 1}`, region: report.code, kind: "data", title: "집계 검증용 합성 자료", url: `https://example.com/fixture/${report.code}`, excerpt: JSON.stringify(report), published: "2026-12-07", checked: "2026-12-07" }));
}

test("도표 집계는 고정 원본의 계약·84㎡ 표본·단지 건수만 사용한다", () => {
  const metrics = buildGuideMetrics(snapshots());
  const mapo = metrics.regions[0];
  assert.equal(metrics.origin, "published-monthly-snapshot");
  assert.deepEqual([mapo.current.count, mapo.current.bandCount, mapo.current.bandMedian], [20, 4, 120000]);
  assert.equal(mapo.largestComplex?.name, "시험 단지 B");
  assert.equal(largestComplexShare(mapo), 30);
  assert.equal(comparablePeriod(mapo), true);
  assert.equal(comparablePeriod(metrics.regions[1]), false);
  assert.equal(metrics.regions[1].previous.available, false);
  assert.equal(metrics.regions[1].previous.bandMedian, null);
});

test("기간·표본 오류는 차트로 전달하지 않고 자료 없음과 영 건을 구별한다", () => {
  const mismatched = snapshots(); mismatched[1].current.month = "2026-09";
  assert.throws(() => buildGuideMetrics(mismatched), /계약 기간/);
  const invalid = snapshots(); invalid[0].current.bandCount = 21;
  assert.throws(() => buildGuideMetrics(invalid), /표본/);
  const unavailable = snapshots(); unavailable[0].current.source = null;
  assert.equal(largestComplexShare(buildGuideMetrics(unavailable).regions[0]), null);
  const partial = snapshots(); partial[0].previous.coverage.completePeriod = false;
  assert.equal(comparablePeriod(buildGuideMetrics(partial).regions[0]), false);
});

test("schemaVersion 1의 기존 D 근거에서 수치를 복원하되 ID와 지역을 보존한다", () => {
  const original = sources().map((source, index) => ({ ...source, id: index === 0 ? "D9" : "D4" }));
  const restored = restoreGuideMetrics(original, ["11200", "11440"]);
  assert.ok(restored);
  assert.equal(restored.regions[0].code, "11200");
  assert.equal(restored.regions[0].sourceId, "D4");
  assert.equal(restored.regions[1].current.bandMedian, 120000);
  assert.deepEqual(readGuideMetrics(undefined, original, ["11200", "11440"]), restored);
});

test("뉴스의 숫자나 잘못된 지역 JSON으로 예전 보고서 차트를 채우지 않는다", () => {
  const codes = ["11440", "11200"];
  assert.equal(restoreGuideMetrics(sources().map((source) => ({ ...source, kind: "news" })), codes), null);
  assert.equal(restoreGuideMetrics(sources().map((source) => ({ ...source, id: "S1" })), codes), null);
  const wrongRegion = sources(); wrongRegion[0].excerpt = sources()[1].excerpt;
  assert.equal(restoreGuideMetrics(wrongRegion, codes), null);
  assert.equal(readGuideMetrics(buildGuideMetrics(snapshots()), [], codes), null);
  const valid = buildGuideMetrics(snapshots());
  assert.deepEqual(readGuideMetrics(valid, sources(), codes), valid);
});

test("검색 결과의 행정구역·공식 도메인을 확인하고 날짜의 의미를 보존한다", () => {
  const row = { title: "마포구 정비사업 안내", snippet: "검증용 합성 발췌", url: "https://cleanup.seoul.go.kr/fixture", lastUpdated: "2026-12-03" };
  const updated = normalizeResearchEvidence(row, "11440", "마포구", "official", "2026-12-07");
  assert.ok(updated);
  assert.equal(updated.dateType, "updated");
  assert.equal(updated.published, "2026-12-03");
  assert.equal(updated.retrieval, "search-excerpt");
  assert.equal(normalizeResearchEvidence(row, "11200", "성동구", "official", "2026-12-07"), null);
  assert.equal(normalizeResearchEvidence({ ...row, snippet: "마포 사업의 공람 진행 중" }, "11140", "중구", "official", "2026-12-07"), null);
  for (const url of ["https://seoul.go.kr.evil.example/fixture", "https://news.example/fixture", "http://cleanup.seoul.go.kr/fixture", "https://secret:token@cleanup.seoul.go.kr/fixture"]) {
    assert.equal(normalizeResearchEvidence({ ...row, url }, "11440", "마포구", "official", "2026-12-07"), null);
  }
  const published = normalizeResearchEvidence({ ...row, date: "2026-12-01" }, "11440", "마포구", "official", "2026-12-07");
  assert.equal(published?.dateType, "published");
  assert.equal(published?.published, "2026-12-01");
  const unknown = normalizeResearchEvidence({ ...row, lastUpdated: undefined }, "11440", "마포구", "official", "2026-12-07");
  assert.equal(unknown?.dateType, "unknown");
  assert.equal(unknown?.published, null);
});
