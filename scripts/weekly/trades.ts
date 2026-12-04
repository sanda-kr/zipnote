import { fetchRawMonth } from "../../src/lib/market/fetch-month";
import { aggregate, districts, sourceUrl } from "../../src/lib/market/seoul";
import { shift } from "../../src/lib/weekly/dates";
type Sale = {
  day: string;
  code: string;
  name: string;
  dong: string;
  floor: number | null;
  area: number;
  amount: number;
};
function stats(list: Sale[]) {
  const values = list
    .filter((t) => t.area >= 84 && t.area < 85)
    .map((t) => t.amount)
    .sort((a, b) => a - b);
  const n = values.length;
  return {
    n: list.length,
    band: n,
    median: n
      ? (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2
      : null,
  };
}
export async function trades(monday: string) {
  const begin = shift(monday, -84),
    end = shift(monday, -1);
  const months = new Set<string>();
  for (let d = begin; d <= end; d = shift(d, 1))
    months.add(d.slice(0, 7).replace("-", ""));
  const receipts: { period: string; checkedAt: string; sha256: string }[] = [],
    sales: Sale[] = [];
  let canceled = 0,
    rights = 0;
  for (const period of months) {
    const raw = await fetchRawMonth(period);
    aggregate(raw.document, period, raw.checkedAt, raw.hash);
    receipts.push({ period, checkedAt: raw.checkedAt, sha256: raw.hash });
    for (const r of raw.document.DATA) {
      const d = String(r.ctrt_day),
        day = d.slice(0, 4) + "-" + d.slice(4, 6) + "-" + d.slice(6);
      if (day < begin || day > end || r.bldg_usg !== "아파트") continue;
      if (String(r.rtrcn_day ?? "").trim()) {
        if (day >= shift(monday, -7)) canceled++;
        continue;
      }
      if (String(r.rght_se ?? "").trim()) {
        if (day >= shift(monday, -7)) rights++;
        continue;
      }
      sales.push({
        day,
        code: r.cgg_cd,
        name: r.bldg_nm || "건물명 미공개",
        dong: r.stdg_nm || "동 미공개",
        area: Number(r.arch_area),
        amount: Number(r.thing_amt),
        floor: r.flr == null ? null : Number(r.flr),
      });
    }
  }
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const start = shift(begin, i * 7),
      end = shift(start, 6);
    return {
      start,
      end,
      ...stats(sales.filter((t) => t.day >= start && t.day <= end)),
    };
  });
  const last = sales.filter((t) => t.day >= shift(monday, -7));
  const prev = sales.filter(
    (t) => t.day >= shift(monday, -35) && t.day < shift(monday, -7),
  );
  return {
    sourceUrl,
    receipts,
    weeks,
    canceled,
    rights,
    areas: Object.entries(districts)
      .map(([code, name]) => ({
        code,
        name,
        ...stats(last.filter((t) => t.code === code)),
        prior: stats(prev.filter((t) => t.code === code)).n,
      }))
      .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ko")),
    examples: last
      .filter((t) => t.area >= 84 && t.area < 85)
      .sort(
        (a, b) =>
          b.day.localeCompare(a.day) || a.name.localeCompare(b.name, "ko"),
      )
      .filter((t, i, a) => a.findIndex((x) => x.code === t.code) === i)
      .slice(0, 6)
      .map((t) => ({ ...t, district: districts[t.code] })),
  };
}
