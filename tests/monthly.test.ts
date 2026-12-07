import test from "node:test";
import assert from "node:assert/strict";
import { buildMonthlyReport, calendarMonth, type MonthlyCalendar } from "../src/lib/monthly/model";
import type { ResearchBook } from "../src/lib/research/model";

const book: ResearchBook = {
  issue: "2026-12-07", start: "2026-09-14", end: "2026-12-06", checked: "2026-12-06T23:00:00Z",
  sources: ["202610", "202611"].map((period) => ({ period, checkedAt: "2026-12-06T23:00:00Z", sha256: period })),
  groups: [{ id: "test", code: "11440", name: "테스트 단지", dong: "테스트동", lot: "1", band: 84,
    deals: [
      { day: "2026-10-31", amount: 70000, area: 84, floor: 1 },
      { day: "2026-11-01", amount: 90000, area: 84, floor: 2 },
      { day: "2026-11-01", amount: 90000, area: 84, floor: 2 },
      { day: "2026-11-30", amount: 100000, area: 84.999, floor: 3 },
      { day: "2026-11-30", amount: 80000, area: 83.999, floor: 3 },
      { day: "2026-12-01", amount: 120000, area: 85, floor: 4 },
    ] }],
};
const calendar: MonthlyCalendar = { checked: "2026-12-07", entries: [] };

test("monthly reports use exact calendar bounds, preserve source rows, and separate the 84㎡ band", () => {
  const report = buildMonthlyReport(book, calendar, "2026-12", "11440");
  assert.equal(report.current.start, "2026-11-01");
  assert.equal(report.current.end, "2026-11-30");
  assert.equal(report.current.count, 4);
  assert.equal(report.current.bandCount, 3);
  assert.equal(report.current.bandMedian, 90000);
  assert.equal(report.previous.count, 1);
  assert.equal(report.volumeChange, 3);
  assert.deepEqual(report.current.priceBands.map((band) => band.count), [0, 3, 1, 0, 0]);
  assert.equal(report.current.complexes[0].count, 4);
});

test("incomplete months suppress comparisons and absent regions keep null medians", () => {
  const partial = buildMonthlyReport({ ...book, start: "2026-11-15" }, calendar, "2026-12", "11440");
  assert.equal(partial.current.coverage.completePeriod, false);
  assert.equal(partial.volumeChange, null);
  assert.equal(partial.medianChange, null);
  const absent = buildMonthlyReport(book, calendar, "2026-12", "11680");
  assert.equal(absent.current.count, 0);
  assert.equal(absent.current.bandMedian, null);
});

test("monthly publication validates source month and filters notices by address and reception month", () => {
  assert.deepEqual(calendarMonth("2027-01", -1), { month: "2026-12", start: "2026-12-01", end: "2026-12-31" });
  assert.throws(() => calendarMonth("2026-13"));
  assert.throws(() => buildMonthlyReport(book, calendar, "2026-12", "99999"));
  assert.throws(() => buildMonthlyReport(book, calendar, "2027-02", "11440"));
  const entries = ["서울특별시 마포구 아현동", "서울특별시 강남구 역삼동"].map((address, index) => ({
    id: String(index), name: "테스트 공고", url: "https://example.org", kind: "분양", published: "2026-11-30",
    profile: { sites: [{ address }] }, stages: [{ start: "2026-12-09", end: "2026-12-10", type: "1순위" }],
  }));
  const report = buildMonthlyReport(book, { ...calendar, entries }, "2026-12", "11440");
  assert.deepEqual(report.notices.map((notice) => notice.id), ["0"]);
});
