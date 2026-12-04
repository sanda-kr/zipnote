import test from "node:test";
import assert from "node:assert/strict";
import { mondayFor, assertMonday, shift } from "../src/lib/weekly/dates";
import first from "../data/weekly/2026-11-30.json";
test("Monday edition rolls over at 08:00 KST after a complete week", () => {
  assert.equal(mondayFor(new Date("2027-01-03T22:59:59Z")), "2026-12-28");
  assert.equal(mondayFor(new Date("2027-01-03T23:00:00Z")), "2027-01-04");
  assert.throws(() => assertMonday("2026-12-01"));
  assert.throws(() => assertMonday("2026-02-30"));
});
test("published first issue reconciles district totals, periods, units and primary links", () => {
  const last = first.market.weeks.at(-1)!;
  assert.equal(first.market.areas.length, 25);
  assert.equal(first.market.weeks.length, 12);
  assert.equal(
    last.n,
    first.market.areas.reduce((n, a) => n + a.n, 0),
  );
  assert.equal(
    last.band,
    first.market.areas.reduce((n, a) => n + a.band, 0),
  );
  assert.equal(first.start, shift(first.issue, -7));
  assert.equal(last.end, first.end);
  assert.ok(
    first.calendar.every(
      (x) =>
        x.start <= shift(first.issue, 6) &&
        x.end >= first.issue &&
        x.published <= first.issue &&
        x.url.startsWith("https://"),
    ),
  );
  assert.ok(
    first.policy.every(
      (x) =>
        x.day >= first.start &&
        x.day <= first.end &&
        x.url.startsWith("https://www.korea.kr/"),
    ),
  );
});

test("청약홈 명세의 지역별 접수 시작·종료일을 분리한다", async (t) => {
  const { applyHome } = await import("../scripts/weekly/applyhome");
  const old = process.env.APPLYHOME_SERVICE_KEY;
  process.env.APPLYHOME_SERVICE_KEY = "fixture";
  try {
    t.mock.method(globalThis, "fetch", async () =>
      Response.json({
        matchCount: 1,
        data: [
          {
            HOUSE_NM: "가상 단지",
            RCRIT_PBLANC_DE: "2026-11-09",
            PBLANC_URL: "https://www.applyhome.co.kr/example",
            GNRL_RNK1_ETC_GG_RCPTDE: "2026-12-01",
            GNRL_RNK1_ETC_GG_ENDDE: "2026-12-02",
            GNRL_RNK2_CRSPAREA_RCPTDE: "2026-12-08",
            GNRL_RNK2_CRSPAREA_ENDDE: "2026-12-08",
          },
        ],
      }),
    );
    const rows = await applyHome("2026-11-30");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].type, "청약홈 1순위 기타경기");
    assert.equal(rows[0].end, "2026-12-02");
  } finally {
    if (old === undefined) delete process.env.APPLYHOME_SERVICE_KEY;
    else process.env.APPLYHOME_SERVICE_KEY = old;
  }
});
