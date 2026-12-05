/** Price unit: 만원. Each contract retains its original floor and exact area. */
export type Deal = {
  day: string;
  amount: number;
  area: number;
  floor: number | null;
};
export type Series = {
  id: string;
  code: string;
  dong: string;
  name: string;
  lot: string;
  band: number;
  deals: Deal[];
};
export type ResearchBook = {
  issue: string;
  start: string;
  end: string;
  checked: string;
  sources: { period: string; sha256: string; checkedAt: string }[];
  groups: Series[];
};
export type Choice = Omit<Series, "deals"> & { count: number };
export function median(amounts: number[]) {
  if (!amounts.length) return null;
  const sorted = amounts.toSorted((a, b) => a - b);
  return (
    (sorted[Math.floor((sorted.length - 1) / 2)] +
      sorted[Math.floor(sorted.length / 2)]) /
    2
  );
}
export function describe(series: Series, start: string) {
  const rows = series.deals.toSorted(
    (a, b) =>
      b.day.localeCompare(a.day) ||
      b.amount - a.amount ||
      b.area - a.area ||
      (b.floor ?? 0) - (a.floor ?? 0),
  );
  const weeks = Array.from({ length: 12 }, () => 0);
  for (const d of rows) {
    const w = Math.floor(
      (Date.parse(d.day) - Date.parse(start)) / (7 * 86400000),
    );
    if (w >= 0 && w < 12) weeks[w]++;
  }
  const amounts = rows.map((d) => d.amount);
  return {
    id: series.id,
    name: series.name,
    code: series.code,
    dong: series.dong,
    lot: series.lot,
    band: series.band,
    count: rows.length,
    mid: median(amounts)!,
    low: Math.min(...amounts),
    high: Math.max(...amounts),
    weeks,
    latest: rows.slice(0, 5),
  };
}
export type Summary = ReturnType<typeof describe>;
export function monthlyPayment(principal: number, rate: number, years: number) {
  if (principal <= 0) return 0;
  const n = years * 12,
    i = rate / 1200;
  return i === 0
    ? principal / n
    : (principal * i) / -Math.expm1(-n * Math.log1p(i));
}
