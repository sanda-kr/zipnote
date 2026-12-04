import test from "node:test";
import assert from "node:assert/strict";
import { aggregate, periods, reportFor } from "../src/lib/market/seoul";

const sale = {
  ctrt_day: "20261103",
  cgg_cd: "11440",
  bldg_usg: "아파트",
  rght_se: null,
  rtrcn_day: null,
  thing_amt: "104000",
  arch_area: 84.97,
  flr: 2,
  stdg_nm: "가상동",
  bldg_nm: "가상단지",
};
function batch(rows: Record<string, unknown>[]) {
  return {
    DESCRIPTION: Object.fromEntries(
      Object.keys(sale).map((k) => [k.toUpperCase(), k]),
    ),
    DATA: rows,
  };
}
const sum = (rows: Record<string, unknown>[]) =>
  aggregate(batch(rows), "202611", "2026-12-04T01:00:00Z", "hash");
test("서울 월 경계는 한국시간이며 직전 두 계약월을 선택한다", () => {
  assert.deepEqual(periods(new Date("2026-12-31T15:00:00Z")), [
    "202612",
    "202611",
  ]);
  assert.deepEqual(periods(new Date("2026-12-31T14:59:59Z")), [
    "202611",
    "202610",
  ]);
});
test("권리와 취소를 한 번씩만 빼고 동일 속성의 별도 신고는 보존한다", () => {
  const m = sum([
    sale,
    sale,
    { ...sale, thing_amt: 120000 },
    { ...sale, arch_area: 85 },
    { ...sale, rght_se: "입주권" },
    { ...sale, rght_se: "분양권", rtrcn_day: "20261125" },
    { ...sale, bldg_usg: "오피스텔" },
    { ...sale, cgg_cd: "11680" },
  ]);
  const a = m.districts["11440"];
  assert.deepEqual(
    [a.total, a.count, a.rights, a.canceled, a.bandCount, a.bandMedian],
    [6, 4, 1, 1, 3, 104000],
  );
  assert.equal(m.districts["11680"].count, 1);
  assert.equal(reportFor("11110", [m]).months[0].stats.bandMedian, null);
  assert.equal(
    sum([sale, { ...sale, thing_amt: 120000 }]).districts["11440"].bandMedian,
    112000,
  );
});
test("응답 오류·잘못된 월·누락된 취소 필드는 0건으로 발행하지 않는다", () => {
  for (const rows of [
    [],
    [{ ...sale, ctrt_day: "20261003" }],
    [{ ...sale, thing_amt: null }],
    [{ ...sale, cgg_cd: "00000" }],
    [
      Object.fromEntries(
        Object.entries(sale).filter(([key]) => key !== "rtrcn_day"),
      ),
    ],
  ])
    assert.throws(() => sum(rows));
  assert.throws(() => aggregate({ DATA: [sale] }, "202611", "now", "hash"));
});
