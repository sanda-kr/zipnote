import { money } from "@/lib/market/seoul";

type Distribution = {
  count: number;
  q1: number | null;
  median: number | null;
  q3: number | null;
  sourceAvailable: boolean;
  completePeriod: boolean;
};

const amount = (value: number | null) => value === null ? "자료 없음" : money(value);
const number = (value: number) => value.toLocaleString("ko-KR");

/** The range is the middle 50% of observed contracts, not an asking-price range. */
export function MonthlyDistributionFigure({ rows, source }: {
  rows: { label: string; period: string; values: Distribution; reference?: boolean }[];
  source: string;
}) {
  const ceiling = Math.max(50_000, Math.ceil(Math.max(...rows.map(({ values }) => values.q3 ?? values.median ?? 0)) / 50_000) * 50_000);
  return <figure className="mr-figure">
    <figcaption><span>그림 1</span><strong>전용 84㎡대, 중앙값과 거래 분포</strong><small>단위: 원 · 상자: 가운데 50% · 선: 중앙값</small></figcaption>
    <div className="mr-distributions">
      {rows.map(({ label, period, values, reference }) => <div key={label + period} className={`mr-distribution${reference ? " mr-distribution-reference" : ""}`}>
        <div className="mr-distribution-heading"><strong>{label} <span>{period}{values.completePeriod ? "" : " · 부분 기간"}</span></strong><span>{values.sourceAvailable ? `표본 ${number(values.count)}건` : "표본 확인 불가"}</span></div>
        {values.median === null ? <p className="mr-no-data">{values.sourceAvailable ? "수록 기간에 이 면적대의 공개 계약이 없어 분포를 그리지 않았습니다." : "계약월의 원본을 확인하지 못해 분포를 그리지 않았습니다."}</p> : <>
          <div className="mr-range-track" aria-hidden="true">
            {[0, 25, 50, 75, 100].map((left) => <i key={left} className="mr-range-grid" style={{ left: `${left}%` }} />)}
            {values.q1 !== null && values.q3 !== null && <span className="mr-range-box" style={{ left: `${values.q1 / ceiling * 100}%`, width: `${(values.q3 - values.q1) / ceiling * 100}%` }} />}
            <span className="mr-range-median" style={{ left: `${values.median / ceiling * 100}%` }} />
          </div>
          <div className="mr-range-axis" aria-hidden="true"><span>0</span><span>{ceiling / 20_000}억</span><span>{ceiling / 10_000}억</span></div>
          <dl className="mr-range-values"><div><dt>하위 25% 경계</dt><dd>{amount(values.q1)}</dd></div><div><dt>중앙값</dt><dd>{amount(values.median)}</dd></div><div><dt>상위 25% 경계</dt><dd>{amount(values.q3)}</dd></div></dl>
          {values.count < 5 && <p className="mr-chart-note">표본 5건 미만: 분포 구간을 생략하고 중앙값만 표시했습니다.</p>}
        </>}
      </div>)}
    </div>
    <p className="mr-source">{source}</p>
  </figure>;
}

export function MonthlyPriceBandFigure({ rows, currentLabel, previousLabel, source }: {
  rows: { label: string; currentCount: number; previousCount: number; currentShare: number | null; previousShare: number | null; changePp: number | null }[];
  currentLabel: string; previousLabel: string; source: string;
}) {
  return <figure className="mr-figure">
    <figcaption><span>그림 2</span><strong>가격대별 거래 비중의 구성</strong><small>단위: % · 모든 전용면적 포함</small></figcaption>
    <div className="mr-legend"><span><i />{currentLabel}</span><span><i className="mr-previous-swatch" />{previousLabel}</span></div>
    <div className="mr-price-bands">
      {rows.map((row) => <div className="mr-price-band" key={row.label}>
        <div className="mr-band-heading"><strong>{row.label}</strong><span>{row.changePp === null ? "비중 차이 산출 보류" : `전월과의 비중 차이 ${row.changePp > 0 ? "+" : ""}${row.changePp.toFixed(1)}%p`}</span></div>
        {[{ label: currentLabel, count: row.currentCount, share: row.currentShare, previous: false }, { label: previousLabel, count: row.previousCount, share: row.previousShare, previous: true }].map((entry) => <div className={`mr-band-line${entry.previous ? " mr-band-line-previous" : ""}`} key={entry.label}>
          <span className="mr-band-period">{entry.label}</span><div className="mr-band-track" aria-hidden="true"><span style={{ width: `${entry.share ?? 0}%` }} /></div><span className="mr-band-value">{entry.share === null ? "자료 없음" : `${entry.share.toFixed(1)}%`}<small>{number(entry.count)}건</small></span>
        </div>)}
      </div>)}
    </div>
    <p className="mr-source">{source}</p>
  </figure>;
}

export function MonthlyConcentrationFigure({ current, previous, withoutCurrentLeader, leader, source }: {
  current: { month: string; count: number; source: unknown | null; coverage: { completePeriod: boolean } };
  previous: { month: string; count: number; source: unknown | null; coverage: { completePeriod: boolean } };
  withoutCurrentLeader: { currentCount: number | null; previousCount: number | null };
  leader: { name: string; count: number; share: number } | null;
  source: string;
}) {
  const scale = Math.max(1, current.count, previous.count);
  return <figure className="mr-figure">
    <figcaption><span>그림 3</span><strong>전체 계약과 최다 거래 단지를 제외한 계약</strong><small>단위: 건 · 모든 전용면적 포함</small></figcaption>
    <div className="mr-volume-groups">
      {[{ label: "전체 일반 매매", current: current.source ? current.count : null, previous: previous.source ? previous.count : null }, { label: leader ? `${leader.name} 제외` : "제외할 단지 없음", current: withoutCurrentLeader.currentCount, previous: withoutCurrentLeader.previousCount }].map((group) => <div key={group.label} className="mr-volume-group">
        <h3>{group.label}</h3>
        {[{ month: current.month, count: group.current, previous: false }, { month: previous.month, count: group.previous, previous: true }].map((entry) => <div key={entry.month} className={`mr-volume-line${entry.previous ? " mr-volume-line-previous" : ""}`}>
          <span>{entry.month}</span><div className="mr-volume-track" aria-hidden="true"><span style={{ width: `${(entry.count ?? 0) / scale * 100}%` }} /></div><strong>{entry.count === null ? "자료 없음" : number(entry.count)}<small>{entry.count === null ? "" : "건"}</small></strong>
        </div>)}
      </div>)}
    </div>
    {(!current.coverage.completePeriod || !previous.coverage.completePeriod) && <p className="mr-chart-note">일부 계약월은 부분 기간입니다. 월 전체 건수의 차이로 비교하지 않습니다.</p>}
    <p className="mr-source">{source}</p>
  </figure>;
}
