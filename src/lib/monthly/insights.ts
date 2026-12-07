import { districts } from "../market/seoul";
import { median, type Deal, type ResearchBook } from "../research/model";

/** All prices remain in 만원; shares are percentages (0–100), changes are %p. */
export type PriceDistribution = {
  count: number;
  q1: number | null;
  median: number | null;
  q3: number | null;
  low: number | null;
  high: number | null;
  sample: "none" | "limited" | "descriptive";
  completePeriod: boolean;
  sourceAvailable: boolean;
};
export type ComplexVolume = {
  key: string; name: string; dong: string; lot: string; count: number; share: number;
};
export type Concentration = {
  totalCount: number;
  complexCount: number;
  leader: ComplexVolume | null;
  topThreeShare: number | null;
};
type ComplexPrices = { count: number; median: number; low: number; high: number };
export type MatchedComplex = {
  key: string; name: string; dong: string; lot: string;
  current: ComplexPrices;
  previous: ComplexPrices;
  medianChange: number;
  smallSample: boolean;
};
export type MonthlyTakeaway = {
  id: "price" | "concentration" | "comparison";
  title: string;
  evidence: string;
  interpretation: string;
  nextCheck: string;
  limitation: string;
};
export type MonthlyInsights = {
  comparablePeriods: boolean;
  priceDistribution: {
    current: PriceDistribution;
    previous: PriceDistribution;
    seoulCurrent: PriceDistribution;
    seoulPrevious: PriceDistribution;
    /** Current regional median minus Seoul median; suppressed for <5 or partial samples. */
    medianGap: number | null;
    seoulIncludesRegion: true;
  };
  priceBandChanges: {
    label: string; currentCount: number; previousCount: number;
    currentShare: number | null; previousShare: number | null; changePp: number | null;
  }[];
  concentration: {
    current: Concentration;
    previous: Concentration;
    /** Removes the CURRENT leader's identical dong/lot/name from BOTH periods. */
    withoutCurrentLeader: {
      leader: ComplexVolume | null;
      currentCount: number | null;
      previousCount: number | null;
      leaderPreviousCount: number | null;
      change: number | null;
    };
  };
  matchedComplexes: {
    eligibleCount: number;
    comparableCount: number;
    /** Includes all comparable complexes, not only the four displayed rows. */
    currentCount: number;
    currentCoverageShare: number | null;
    minimumPerMonth: number;
    rows: MatchedComplex[];
  };
  takeaways: MonthlyTakeaway[];
  watchlist: { question: string; why: string; check: string }[];
};

export type MonthlyPeriodForInsights = {
  month: string; start: string; end: string;
  count: number; bandCount: number; bandMedian: number | null;
  coverage: { start: string; end: string; completePeriod: boolean };
  source: { period: string; sha256: string; checkedAt: string } | null;
  priceBands: { label: string; count: number }[];
};
type AnalysisDeal = Deal & { key: string; name: string; dong: string; lot: string };
type ComplexDeals = { key: string; name: string; dong: string; lot: string; deals: AnalysisDeal[] };
const MIN_DISTRIBUTION_COUNT = 5;
const MIN_MATCHED_COUNT = 3;
const in84Band = (deal: Deal) => deal.area >= 84 && deal.area < 85;
const share = (count: number, total: number) => total > 0 ? count / total * 100 : null;
const number = (value: number) => value.toLocaleString("ko-KR");
const percent = (value: number) => value.toLocaleString("ko-KR", { maximumFractionDigits: 1 });
const price = (amount: number) => `${(amount / 10000).toLocaleString("ko-KR", { maximumFractionDigits: 2 })}억 원`;
const REPORTING_LIMIT = "최근 계약월은 신고가 더 추가될 수 있습니다. 같은 스냅샷의 건수 차이는 수요 변화의 확정 통계가 아닙니다.";

function periodDeals(book: ResearchBook, period: MonthlyPeriodForInsights, region?: string): AnalysisDeal[] {
  if (!period.source || period.coverage.start > period.coverage.end) return [];
  return book.groups
    .filter((group) => region ? group.code === region : Object.hasOwn(districts, group.code))
    .flatMap((group) => group.deals
      .filter((deal) => deal.day >= period.start && deal.day <= period.end && deal.day >= book.start && deal.day <= book.end)
      .map((deal) => ({ ...deal, key: [group.code, group.dong, group.lot, group.name].join("|"), name: group.name, dong: group.dong, lot: group.lot })));
}

/** Linear interpolation at (n - 1) × p (R-7); no quartile is inferred below five rows. */
function quantile(sorted: number[], p: number) {
  const at = (sorted.length - 1) * p;
  const lower = Math.floor(at), upper = Math.ceil(at);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (at - lower);
}
function distribution(deals: AnalysisDeal[], period: MonthlyPeriodForInsights): PriceDistribution {
  const amounts = deals.filter(in84Band).map((deal) => deal.amount).toSorted((a, b) => a - b);
  const enough = amounts.length >= MIN_DISTRIBUTION_COUNT;
  return {
    count: amounts.length,
    q1: enough ? quantile(amounts, 0.25) : null,
    median: median(amounts),
    q3: enough ? quantile(amounts, 0.75) : null,
    low: amounts[0] ?? null,
    high: amounts.at(-1) ?? null,
    sample: !amounts.length ? "none" : enough ? "descriptive" : "limited",
    completePeriod: period.coverage.completePeriod,
    sourceAvailable: period.source !== null,
  };
}
function groupComplexes(deals: AnalysisDeal[]) {
  const groups = new Map<string, ComplexDeals>();
  for (const deal of deals) {
    const group = groups.get(deal.key) ?? { key: deal.key, name: deal.name, dong: deal.dong, lot: deal.lot, deals: [] };
    group.deals.push(deal);
    groups.set(deal.key, group);
  }
  return groups;
}
function concentration(groups: Map<string, ComplexDeals>, totalCount: number): Concentration {
  const ranked = [...groups.values()].sort((a, b) => b.deals.length - a.deals.length || a.name.localeCompare(b.name, "ko") || a.key.localeCompare(b.key));
  const top = ranked[0];
  return {
    totalCount, complexCount: ranked.length,
    leader: top ? { key: top.key, name: top.name, dong: top.dong, lot: top.lot, count: top.deals.length, share: share(top.deals.length, totalCount)! } : null,
    topThreeShare: share(ranked.slice(0, 3).reduce((sum, group) => sum + group.deals.length, 0), totalCount),
  };
}
function complexPrices(group: ComplexDeals): ComplexPrices {
  const values = group.deals.map((deal) => deal.amount).toSorted((a, b) => a - b);
  return { count: values.length, median: median(values)!, low: values[0], high: values.at(-1)! };
}

function matchedComplexes(current: AnalysisDeal[], previous: AnalysisDeal[], comparable: boolean): MonthlyInsights["matchedComplexes"] {
  const now = groupComplexes(current.filter(in84Band)), before = groupComplexes(previous.filter(in84Band));
  const shared = [...now.values()].filter((group) => before.has(group.key));
  const rows: MatchedComplex[] = comparable ? shared
    .filter((group) => group.deals.length >= MIN_MATCHED_COUNT && before.get(group.key)!.deals.length >= MIN_MATCHED_COUNT)
    .map((group) => {
      const current = complexPrices(group), previous = complexPrices(before.get(group.key)!);
      return {
        key: group.key, name: group.name, dong: group.dong, lot: group.lot, current, previous,
        medianChange: current.median - previous.median,
        smallSample: current.count < MIN_DISTRIBUTION_COUNT || previous.count < MIN_DISTRIBUTION_COUNT,
      };
    }).sort((a, b) => Math.min(b.current.count, b.previous.count) - Math.min(a.current.count, a.previous.count) || b.current.count - a.current.count || a.name.localeCompare(b.name, "ko") || a.key.localeCompare(b.key)) : [];
  const currentCount = rows.reduce((sum, row) => sum + row.current.count, 0);
  return {
    eligibleCount: shared.length, comparableCount: rows.length, currentCount,
    currentCoverageShare: comparable ? share(currentCount, current.filter(in84Band).length) : null,
    minimumPerMonth: MIN_MATCHED_COUNT, rows: rows.slice(0, 4),
  };
}

/** Deterministic descriptions of the fixed archive, never forecasts or market ratings. */
export function buildMonthlyInsights(book: ResearchBook, region: string, current: MonthlyPeriodForInsights, previous: MonthlyPeriodForInsights): MonthlyInsights {
  const currentDeals = periodDeals(book, current, region), previousDeals = periodDeals(book, previous, region);
  const comparablePeriods = !!current.source && !!previous.source && current.coverage.completePeriod && previous.coverage.completePeriod;
  const currentDistribution = distribution(currentDeals, current), previousDistribution = distribution(previousDeals, previous);
  const seoulCurrent = distribution(periodDeals(book, current), current), seoulPrevious = distribution(periodDeals(book, previous), previous);
  const currentComplexes = groupComplexes(currentDeals), previousComplexes = groupComplexes(previousDeals);
  const currentConcentration = concentration(currentComplexes, currentDeals.length), previousConcentration = concentration(previousComplexes, previousDeals.length);
  const leader = currentConcentration.leader;
  const leaderPreviousCount = leader && previous.source ? previousComplexes.get(leader.key)?.deals.length ?? 0 : null;
  const withoutCurrentCount = leader ? currentDeals.length - leader.count : null;
  const withoutPreviousCount = leader && leaderPreviousCount !== null ? previousDeals.length - leaderPreviousCount : null;
  const withoutCurrentLeader = {
    leader, currentCount: withoutCurrentCount, previousCount: withoutPreviousCount, leaderPreviousCount,
    change: comparablePeriods && withoutCurrentCount !== null && withoutPreviousCount !== null ? withoutCurrentCount - withoutPreviousCount : null,
  };
  const priceBandChanges = current.priceBands.map((band) => {
    const prior = previous.priceBands.find((entry) => entry.label === band.label);
    const currentShare = current.source ? share(band.count, current.count) : null;
    const previousShare = previous.source && prior ? share(prior.count, previous.count) : null;
    return {
      label: band.label, currentCount: band.count, previousCount: prior?.count ?? 0, currentShare, previousShare,
      changePp: comparablePeriods && currentShare !== null && previousShare !== null ? currentShare - previousShare : null,
    };
  });
  const matched = matchedComplexes(currentDeals, previousDeals, comparablePeriods);
  const medianGap = current.coverage.completePeriod && currentDistribution.sample === "descriptive" && seoulCurrent.sample === "descriptive"
    ? currentDistribution.median! - seoulCurrent.median! : null;
  const area = districts[region];

  const priceTakeaway: MonthlyTakeaway = currentDistribution.median === null ? {
    id: "price", title: "84㎡대 가격을 판단할 거래가 아직 없습니다",
    evidence: `${area}의 ${current.month} 계약에서 전용 84㎡ 이상 85㎡ 미만 거래를 확인하지 못했습니다.`,
    interpretation: "거래 미확인은 가격이 0원이거나 매매가 불가능하다는 뜻이 아닙니다. 현재 자료만으로 대표 가격대를 만들 수 없습니다.",
    nextCheck: "관심 단지의 최근 신고가 추가됐는지 먼저 확인하고, 면적이나 기간을 바꾼 비교는 별도 표본으로 구분하세요.",
    limitation: REPORTING_LIMIT,
  } : currentDistribution.sample === "limited" ? {
    id: "price", title: "84㎡대 거래가 적어 개별 계약부터 봐야 합니다",
    evidence: `확인된 ${number(currentDistribution.count)}건의 중앙값은 ${price(currentDistribution.median)}입니다. 5건 미만이어서 중앙 50% 범위와 서울 대비 차이는 제시하지 않습니다.`,
    interpretation: "몇 건의 층·단지 구성이 대표 가격처럼 보일 수 있습니다. 이 값은 지금 확인한 계약의 관측값입니다.",
    nextCheck: "실거래 표의 단지·전용면적·층을 내 후보와 대조하고 신고가 추가된 뒤 다시 확인하세요.",
    limitation: "5건 기준은 표시를 줄이기 위한 편집 기준이며 통계적 신뢰 수준이나 투자 등급이 아닙니다.",
  } : {
    id: "price", title: `${area} 84㎡대 거래 중앙값은 ${price(currentDistribution.median)}입니다`,
    evidence: `지역 ${number(currentDistribution.count)}건의 중앙값 ${price(currentDistribution.median)}, 중앙 50% ${price(currentDistribution.q1!)}~${price(currentDistribution.q3!)}입니다.${seoulCurrent.median !== null ? ` 같은 기간 서울 ${number(seoulCurrent.count)}건의 중앙값은 ${price(seoulCurrent.median)}입니다.` : ""}`,
    interpretation: "내 예산이 관측된 가격대의 어디에 놓이는지 확인할 수 있습니다. 서울 비교에는 이 지역도 포함되며 단지·층 구성이 달라 가격 지수나 고평가·저평가 판단으로 쓰지 않습니다.",
    nextCheck: "예산에 가까운 실제 단지를 고른 다음 같은 면적·층의 계약과 현장 매물을 대조하세요.",
    limitation: current.coverage.completePeriod ? "중앙 50%는 표본의 Q1~Q3 구간이며, 매수 가능 범위나 신뢰구간이 아닙니다." : "계약월 일부 기간만 포함한 분포입니다. 월 전체 가격대나 전월 변화로 해석하지 않습니다.",
  };
  const totalChange = comparablePeriods ? current.count - previous.count : null;
  const remainderChange = withoutCurrentLeader.change;
  const canCompareConcentration = totalChange !== null && remainderChange !== null;
  const directionDiffers = canCompareConcentration && Math.sign(totalChange) !== Math.sign(remainderChange);
  let concentrationTitle = `가장 많이 거래된 단지를 빼면 ${number(withoutCurrentCount ?? 0)}건입니다`;
  if (canCompareConcentration) {
    if (remainderChange === 0) {
      concentrationTitle = totalChange === 0
        ? "전체와 선두 제외 건수 모두 전월과 같습니다"
        : "최다 거래 단지를 빼면 양월 건수는 같습니다";
    } else if (totalChange === 0) {
      concentrationTitle = `전체 건수는 같지만 선두 제외 건수는 ${remainderChange > 0 ? "늘었습니다" : "줄었습니다"}`;
    } else {
      concentrationTitle = directionDiffers
        ? `최다 거래 단지를 빼면 거래 건수는 ${remainderChange > 0 ? "늘었습니다" : "줄었습니다"}`
        : "최다 거래 단지를 빼도 건수 방향은 같습니다";
    }
  }
  const concentrationTakeaway: MonthlyTakeaway = leader ? {
    id: "concentration", title: concentrationTitle,
    evidence: canCompareConcentration
      ? `전체 일반 매매 ${number(previous.count)}건→${number(current.count)}건, ${leader.name}(${leader.dong}) 제외 ${number(withoutPreviousCount!)}건→${number(withoutCurrentCount!)}건입니다. 제외 대상은 양월 모두 같으며, 이 단지는 당월 ${number(leader.count)}건(${percent(leader.share)}%)을 차지했습니다.`
      : `${leader.name}(${leader.dong}) ${number(leader.count)}건이 지역 전체의 ${percent(leader.share)}%입니다.`,
    interpretation: directionDiffers
      ? "전체 계약 건수의 변화와 나머지 단지의 변화가 다릅니다. 한 단지의 거래 집중을 지역 전체의 흐름으로 확대하지 마세요."
      : canCompareConcentration
        ? totalChange === 0
          ? "두 합계가 같아도 거래된 단지·면적·계약 조건이 같다는 뜻은 아닙니다. 건수의 일치는 가격이나 수요가 안정됐다는 근거가 아닙니다."
          : "최다 거래 단지 한 곳을 제외해도 건수의 방향은 유지됩니다. 나머지 단지의 구성과 월별 신고 시차가 달라 지역 수요 변화로 단정할 수 없습니다."
        : "집계가 많은 단지의 면적과 가격대에 영향을 받을 수 있습니다. 내 후보와 다른 면적의 거래는 따로 읽어야 합니다.",
    nextCheck: "선두 단지의 실제 전용면적·층·계약일을 보고, 내 후보 단지에서도 같은 변화가 보이는지 확인하세요.",
    limitation: comparablePeriods ? REPORTING_LIMIT : "양월 전체 기간과 원본이 갖춰지지 않아 제외 후 전월 차이는 제시하지 않습니다.",
  } : {
    id: "concentration", title: "이 지역의 거래 집중도를 판단할 표본이 없습니다",
    evidence: `${current.month}의 수록 계약이 없어 선두 단지나 거래 비중을 계산하지 않았습니다.`,
    interpretation: "확인된 계약이 없다는 사실을 거래 중단으로 해석하지 않습니다. 원본의 추가 신고 여부를 먼저 확인해야 합니다.",
    nextCheck: "공식 실거래 원문에서 계약월·거래 종류·지역을 다시 확인하고 최근 신고를 살펴보세요.",
    limitation: REPORTING_LIMIT,
  };
  const largestMixChange = priceBandChanges.filter((band) => band.changePp !== null)
    .toSorted((a, b) => Math.abs(b.changePp!) - Math.abs(a.changePp!))[0];
  const comparisonTakeaway: MonthlyTakeaway = matched.comparableCount ? {
    id: "comparison", title: `양월 각 ${MIN_MATCHED_COUNT}건 이상인 84㎡대 단지는 ${number(matched.comparableCount)}곳입니다`,
    evidence: `양월 각각 ${MIN_MATCHED_COUNT}건 이상 거래된 84㎡대 단지는 ${number(matched.comparableCount)}곳입니다. 이 표본은 이번 달 84㎡대 ${number(matched.currentCount)}건(${percent(matched.currentCoverageShare!)}%)을 차지합니다.`,
    interpretation: "지역 전체 중앙값보다 비교 대상을 좁힐 수 있습니다. 같은 단지·면적대라도 층과 정확한 면적이 달라 동일 주택의 가격 변동률은 아닙니다.",
    nextCheck: "표에 있는 후보의 계약일·층·정확한 면적을 원문에서 대조하고, 표 밖의 단지를 제외한 이유도 표본 수로 확인하세요.",
    limitation: "양월 각 3건은 비교 표의 최소 표시 조건입니다. 3~4건 표본에는 주의 표시를 붙이며 통계적 신뢰를 보장하지 않습니다.",
  } : {
    id: "comparison", title: comparablePeriods ? "같은 단지 표본이 부족해 가격대 구성을 함께 봅니다" : "계약기간이 온전하지 않아 전월 비교를 보류합니다",
    evidence: comparablePeriods
      ? `양월 각각 ${MIN_MATCHED_COUNT}건 이상인 84㎡대 단지가 없습니다.${largestMixChange ? ` 모든 면적의 ${largestMixChange.label} 비중은 ${percent(largestMixChange.previousShare!)}%→${percent(largestMixChange.currentShare!)}%입니다.` : ""}`
      : "양월 전체 계약기간 또는 비교월 원본을 확인하지 못해 비중 변화와 동일 단지 전월 비교를 제시하지 않습니다.",
    interpretation: "가격대 비중은 어떤 거래가 집계됐는지를 설명합니다. 특정 가격대의 비중 변화를 개별 아파트의 가격 상승·하락으로 읽지 않습니다.",
    nextCheck: "내 예산에 해당하는 가격대의 실제 면적과 단지를 먼저 확인하고, 같은 단지의 거래가 더 쌓이면 비교를 갱신하세요.",
    limitation: "가격대는 모든 면적을 포함하며 84㎡대 가격 분포와 대상이 다릅니다. 최근 월은 신고 시차도 남아 있습니다.",
  };
  const takeaways = [priceTakeaway, concentrationTakeaway, comparisonTakeaway];
  return {
    comparablePeriods,
    priceDistribution: { current: currentDistribution, previous: previousDistribution, seoulCurrent, seoulPrevious, medianGap, seoulIncludesRegion: true },
    priceBandChanges,
    concentration: { current: currentConcentration, previous: previousConcentration, withoutCurrentLeader },
    matchedComplexes: matched,
    takeaways,
    watchlist: [
      { question: "내 예산에 맞는 84㎡대 실제 계약은 어느 단지인가?", why: priceTakeaway.evidence, check: priceTakeaway.nextCheck },
      { question: "전체 건수 변화가 내 후보 단지에도 나타나는가?", why: concentrationTakeaway.evidence, check: concentrationTakeaway.nextCheck },
      { question: "같은 단지라도 층·면적·계약일 차이가 있는가?", why: comparisonTakeaway.evidence, check: comparisonTakeaway.nextCheck },
    ],
  };
}
