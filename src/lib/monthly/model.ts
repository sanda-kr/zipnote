import { districts } from "../market/seoul";
import { median, type Deal, type ResearchBook } from "../research/model";
import { buildMonthlyInsights } from "./insights";

export type MonthlyDeal = Deal & { name: string; dong: string; lot: string };
export type MonthlyCalendar = {
  checked: string;
  entries: {
    id: string; name: string; url: string; kind: string; published: string;
    profile: { sites: { address: string }[] };
    stages: { start: string; end: string; type: string }[];
  }[];
};

export function calendarMonth(month: string, offset = 0) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw Error("발행월 형식 오류");
  const [year, mm] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, mm - 1 + offset, 1));
  const start = date.toISOString().slice(0, 10);
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  return { month: start.slice(0, 7), start, end };
}

function monthStats(book: ResearchBook, region: string, month: string) {
  const range = calendarMonth(month);
  const deals: MonthlyDeal[] = book.groups
    .filter((group) => group.code === region)
    .flatMap((group) => group.deals
      .filter((deal) => deal.day >= range.start && deal.day <= range.end && deal.day >= book.start && deal.day <= book.end)
      .map((deal) => ({ ...deal, name: group.name, dong: group.dong, lot: group.lot })));
  const band = deals.filter((deal) => deal.area >= 84 && deal.area < 85);
  const bands = [
    { label: "5억 미만", min: 0, max: 50000 },
    { label: "5~10억", min: 50000, max: 100000 },
    { label: "10~15억", min: 100000, max: 150000 },
    { label: "15~20억", min: 150000, max: 200000 },
    { label: "20억 이상", min: 200000, max: Infinity },
  ].map(({ label, min, max }) => ({ label, count: deals.filter((deal) => deal.amount >= min && deal.amount < max).length }));
  const byComplex = new Map<string, { name: string; dong: string; lot: string; deals: MonthlyDeal[] }>();
  for (const deal of deals) {
    const key = [deal.dong, deal.lot, deal.name].join("|");
    const group = byComplex.get(key) ?? { name: deal.name, dong: deal.dong, lot: deal.lot, deals: [] };
    group.deals.push(deal);
    byComplex.set(key, group);
  }
  return {
    ...range,
    coverage: {
      start: book.start > range.start ? book.start : range.start,
      end: book.end < range.end ? book.end : range.end,
      completePeriod: book.start <= range.start && book.end >= range.end,
    },
    count: deals.length,
    bandCount: band.length,
    bandMedian: median(band.map((deal) => deal.amount)),
    priceBands: bands,
    source: book.sources.find((source) => source.period === month.replace("-", "")) ?? null,
    latest: deals.toSorted((a, b) => b.day.localeCompare(a.day) || a.name.localeCompare(b.name, "ko") || a.area - b.area || a.amount - b.amount).slice(0, 6),
    complexes: [...byComplex.values()]
      .map((group) => ({ name: group.name, dong: group.dong, lot: group.lot, count: group.deals.length, low: Math.min(...group.deals.map((deal) => deal.amount)), high: Math.max(...group.deals.map((deal) => deal.amount)) }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ko"))
      .slice(0, 5),
  };
}

/** A report month refers to publication; transactions are the preceding calendar month. */
export function buildMonthlyReport(book: ResearchBook, calendar: MonthlyCalendar, month: string, region: string) {
  if (!Object.hasOwn(districts, region)) throw Error("지원하지 않는 월간 보고서 지역");
  const edition = calendarMonth(month);
  const current = monthStats(book, region, calendarMonth(month, -1).month);
  const previous = monthStats(book, region, calendarMonth(month, -2).month);
  if (!current.source || current.coverage.start > current.coverage.end) throw Error("해당 계약월의 원본이 없습니다.");
  const notices = calendar.entries
    .filter((entry) => entry.profile.sites.some((site) => /^(서울|서울특별시)\s/.test(site.address) && site.address.split(/\s+/)[1] === districts[region]))
    .map((entry) => ({ id: entry.id, name: entry.name, url: entry.url, kind: entry.kind, published: entry.published,
      stages: entry.stages.filter((stage) => stage.start <= edition.end && stage.end >= edition.start) }))
    .filter((entry) => entry.stages.length > 0);
  return {
    month, region, name: districts[region], sourceIssue: book.issue, checked: book.checked,
    current, previous, calendarChecked: calendar.checked, notices,
    analysis: buildMonthlyInsights(book, region, current, previous),
    volumeChange: previous.source && previous.coverage.completePeriod && current.coverage.completePeriod ? current.count - previous.count : null,
    medianChange: previous.source && previous.coverage.completePeriod && current.coverage.completePeriod && previous.bandMedian !== null && current.bandMedian !== null
      ? current.bandMedian - previous.bandMedian : null,
  };
}
export type MonthlyReport = ReturnType<typeof buildMonthlyReport>;
