import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { buildMonthlyReport, type MonthlyCalendar } from "../src/lib/monthly/model";
import type { ResearchBook, Series } from "../src/lib/research/model";

const calendar: MonthlyCalendar = { checked: "2026-12-07", entries: [] };
const base: ResearchBook = {
  issue: "2026-12-07", start: "2026-10-01", end: "2026-11-30", checked: "2026-12-07T00:00:00Z",
  sources: ["202610", "202611"].map((period) => ({ period, checkedAt: "2026-12-07T00:00:00Z", sha256: period })),
  groups: [],
};
function group(name: string, current: number[], previous: number[], options: { code?: string; lot?: string; area?: number } = {}): Series {
  const code = options.code ?? "11440", lot = options.lot ?? "1", area = options.area ?? 84.5;
  return {
    id: [code, lot, name, area].join("|"), code, dong: "시험동", lot, name, band: 84,
    deals: [
      ...previous.map((amount, i) => ({ day: "2026-10-15", amount, area, floor: i + 1 })),
      ...current.map((amount, i) => ({ day: "2026-11-15", amount, area, floor: i + 1 })),
    ],
  };
}
const same = (n: number, value = 100000) => Array.from({ length: n }, () => value);
function report(groups: Series[], changes: Partial<ResearchBook> = {}) {
  return buildMonthlyReport({ ...base, groups, ...changes }, calendar, "2026-12", "11440");
}

test("84㎡ quartiles resist an outlier, use the exact area band, and Seoul includes the target district", () => {
  const r = report([
    group("지역", [50000, 60000, 70000, 80000, 1000000], []),
    group("다른 지역", [100000, 200000, 300000, 400000, 500000], [], { code: "11680" }),
    group("85㎡는 제외", same(8, 9000000), [], { area: 85 }),
    group("84㎡ 미만은 제외", same(8, 9000000), [], { area: 83.999 }),
  ]);
  const p = r.analysis.priceDistribution;
  assert.deepEqual([p.current.count, p.current.q1, p.current.median, p.current.q3], [5, 60000, 70000, 80000]);
  assert.equal(p.current.high, 1000000);
  assert.equal(p.current.median, r.current.bandMedian);
  assert.equal(p.seoulCurrent.count, 10);
  assert.equal(p.seoulCurrent.median, 150000);
  assert.equal(p.seoulCurrent.q1, 72500);
  assert.equal(p.seoulCurrent.q3, 375000);
  assert.equal(p.medianGap, -80000);
  assert.equal(p.seoulIncludesRegion, true);
});

test("tiny/empty samples retain observed medians but suppress quartiles and comparative gaps", () => {
  const tiny = report([group("소표본", [70000, 80000, 90000, 100000], [])]);
  const p = tiny.analysis.priceDistribution;
  assert.equal(p.current.median, 85000);
  assert.equal(p.current.sample, "limited");
  assert.equal(p.current.q1, null);
  assert.equal(p.current.q3, null);
  assert.equal(p.medianGap, null);
  const empty = report([group("다른 지역만 있음", same(7), [], { code: "11680" })]);
  assert.equal(empty.analysis.priceDistribution.current.median, null);
  assert.equal(empty.analysis.priceDistribution.current.sample, "none");
  assert.equal(empty.analysis.concentration.current.leader, null);
  assert.equal(empty.analysis.concentration.withoutCurrentLeader.currentCount, null);
  assert.ok(empty.analysis.priceBandChanges.every((band) => band.currentShare === null && band.changePp === null));
  assert.equal(empty.analysis.takeaways.length, 3);
  assert.equal(empty.analysis.watchlist.length, 3);
});

test("price-band shares include their lower boundary and compare shares as percentage points", () => {
  const r = report([group("경계값", [49999, 50000, 99999, 100000, 149999, 150000, 199999, 200000], [49999, 50000, 100000, 200000])]);
  const bands = r.analysis.priceBandChanges;
  assert.deepEqual(bands.map((band) => band.currentCount), [1, 2, 2, 2, 1]);
  assert.deepEqual(bands.map((band) => band.currentShare), [12.5, 25, 25, 25, 12.5]);
  assert.deepEqual(bands.map((band) => band.previousShare), [25, 25, 25, 0, 25]);
  assert.deepEqual(bands.map((band) => band.changePp), [-12.5, 0, 0, 25, -12.5]);
});

test("concentration removes the current leader's same address from both months, not each month's leader", () => {
  const r = report([
    group("A", same(5), same(1)),
    group("B", same(3), same(6)),
    group("A", same(2), same(1), { lot: "2" }),
  ]);
  const c = r.analysis.concentration;
  assert.equal(c.current.leader?.name, "A");
  assert.equal(c.current.leader?.lot, "1");
  assert.equal(c.current.leader?.count, 5);
  assert.equal(c.current.leader?.share, 50);
  assert.equal(c.previous.leader?.name, "B");
  assert.equal(c.current.topThreeShare, 100);
  assert.deepEqual({ current: c.withoutCurrentLeader.currentCount, previous: c.withoutCurrentLeader.previousCount, change: c.withoutCurrentLeader.change, previousLeader: c.withoutCurrentLeader.leaderPreviousCount }, { current: 5, previous: 7, change: -2, previousLeader: 1 });
  assert.equal(r.volumeChange, 2);
  assert.match(r.analysis.takeaways[1].interpretation, /전체 계약 건수의 변화와 나머지 단지의 변화가 다릅니다/);
});

test("same-complex comparison requires three exact-band rows per month and reports coverage beyond the displayed four", () => {
  const groups = Array.from({ length: 5 }, (_, i) => group(`비교단지${i}`, [100000, 110000, 120000], [80000, 90000, 100000], { lot: String(i) }));
  groups.push(group("부족 단지", same(5), same(2)), group("다른 면적", same(10), same(10), { area: 85 }));
  const m = report(groups).analysis.matchedComplexes;
  assert.equal(m.eligibleCount, 6);
  assert.equal(m.comparableCount, 5);
  assert.equal(m.currentCount, 15);
  assert.equal(m.currentCoverageShare, 75);
  assert.equal(m.rows.length, 4);
  assert.equal(m.minimumPerMonth, 3);
  assert.equal(m.rows[0].medianChange, 20000);
  assert.equal(m.rows[0].smallSample, true);
  assert.deepEqual(m.rows[0].current, { count: 3, median: 110000, low: 100000, high: 120000 });
  assert.ok(m.rows.every((row) => row.name !== "부족 단지"));
});

test("same name at a different lot is not paired, while area-series splits at the same address are combined", () => {
  const r = report([
    group("동일명", same(3), [], { lot: "1" }),
    group("동일명", [], same(3), { lot: "2" }),
    group("합산", same(2), same(1), { lot: "3", area: 84.1 }),
    group("합산", same(1), same(2), { lot: "3", area: 84.9 }),
  ]);
  assert.equal(r.analysis.matchedComplexes.eligibleCount, 1);
  assert.equal(r.analysis.matchedComplexes.comparableCount, 1);
  assert.equal(r.analysis.matchedComplexes.rows[0].name, "합산");
  assert.equal(r.analysis.matchedComplexes.rows[0].current.count, 3);
});

test("incomplete contract periods or missing comparison sources suppress derived month-on-month claims", () => {
  const groups = [group("단지", same(6), same(6))];
  for (const changes of [{ start: "2026-10-02" }, { start: "2026-11-02" }, { sources: base.sources.filter((source) => source.period === "202611") }]) {
    const r = report(groups, changes);
    assert.equal(r.analysis.comparablePeriods, false);
    assert.ok(r.analysis.priceBandChanges.every((band) => band.changePp === null));
    assert.equal(r.analysis.concentration.withoutCurrentLeader.change, null);
    assert.equal(r.analysis.matchedComplexes.comparableCount, 0);
    assert.equal(r.analysis.matchedComplexes.currentCoverageShare, null);
    assert.deepEqual(r.analysis.matchedComplexes.rows, []);
  }
  const partial = report(groups, { start: "2026-11-02" });
  assert.equal(partial.analysis.priceDistribution.current.completePeriod, false);
  assert.equal(partial.analysis.priceDistribution.medianGap, null);
  const missing = report(groups, { sources: base.sources.filter((source) => source.period === "202611") });
  assert.equal(missing.analysis.priceDistribution.previous.sourceAvailable, false);
  assert.equal(missing.analysis.priceDistribution.previous.median, null);
});

test("the fixed real archive reveals Seoul coverage and the Seongdong concentration without altering published totals", () => {
  const book: ResearchBook = JSON.parse(gunzipSync(readFileSync(new URL("../data/research/2026-12-07.json.gz", import.meta.url))).toString());
  const r = buildMonthlyReport(book, calendar, "2026-12", "11200");
  assert.equal(r.current.count, 115);
  assert.equal(r.previous.count, 83);
  assert.equal(r.analysis.priceDistribution.seoulCurrent.count, 740);
  assert.equal(r.analysis.priceDistribution.seoulPrevious.count, 1282);
  assert.equal(r.analysis.concentration.current.leader?.name, "THE청아진");
  assert.equal(r.analysis.concentration.current.leader?.count, 63);
  assert.equal(r.analysis.concentration.withoutCurrentLeader.currentCount, 52);
  assert.equal(r.analysis.priceDistribution.current.median, r.current.bandMedian);
  assert.ok(r.analysis.takeaways.every((item) => item.evidence && item.interpretation && item.nextCheck && item.limitation));
});
