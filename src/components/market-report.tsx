import Link from "next/link";
import { Brand } from "./brand";
import { PrintWeekly } from "./print-weekly";
import { ReportChapterHeading, ReportVolumeChart } from "./report-graphics";
import {
  defaultDistrict,
  districts,
  kstDate,
  money,
  monthLabel,
  sourceUrl,
  type Report,
} from "@/lib/market/seoul";
import "@/app/market/report.css";
import "./report-editorial.css";

export function MarketHeader({
  sample = false,
  code = defaultDistrict,
}: {
  sample?: boolean;
  code?: string;
}) {
  return (
    <header className="market-header">
      <div className="market-masthead">
        <Brand />
        <span>공개자료 리포트</span>
      </div>
      {sample ? (
        <Link href="/market" className="text-link">
          다른 지역 보기 →
        </Link>
      ) : (
        <form action="/market" method="get" aria-label="자치구별 리포트 조회">
          <label htmlFor="district">서울 자치구</label>
          <select id="district" name="district" defaultValue={code}>
            {Object.entries(districts)
              .sort((a, b) => a[1].localeCompare(b[1], "ko"))
              .map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </select>
          <button type="submit" className="button button-primary">
            조회
          </button>
        </form>
      )}
    </header>
  );
}
export function MarketReport({
  data,
  sample = false,
}: {
  data: Report;
  sample?: boolean;
}) {
  const [current, previous] = data.months;
  const { stats } = current;
  const mm = (m: string) => Number(m.slice(4)) + "월";
  return (
    <article className="market-sheet report-edition">
      <header className="market-report-heading report-cover">
        <div className="report-cover-top">
          <b>집노트 <span>ZIPNOTE</span></b>
          <span>MONTHLY HOUSING REPORT</span>
        </div>
        <p className="market-kicker">
          <span>서울 아파트 매매 · 월간 리서치</span>
          {sample && <span className="market-edition">고정 발행본</span>}
        </p>
        <h1>{data.name}<br />주택시장 리포트</h1>
        <p className="report-cover-subtitle">
          거래가 남긴 숫자로 지역을 읽습니다.<br />
          {monthLabel(current.period)} 계약과 전용 84㎡대 가격, 최근 실제 거래를 같은 기준으로 정리했습니다.
        </p>
        <p className="report-cover-date">
          계약월 {monthLabel(current.period)} · 잠정 집계<br />
          원본 확인 <time dateTime={current.checkedAt}>{kstDate(current.checkedAt)}</time> (한국시간)
        </p>
        <dl className="report-cover-stats">
          <div><dt>일반 매매 계약</dt><dd>{stats.count.toLocaleString("ko-KR")}<small>건</small></dd><span>{mm(current.period)} 계약분 · 취소·권리 제외</span></div>
          <div><dt>전용 84㎡대 계약</dt><dd>{stats.bandCount.toLocaleString("ko-KR")}<small>건</small></dd><span>전용 84㎡ 이상 85㎡ 미만</span></div>
          <div><dt>84㎡대 거래 중앙값</dt><dd className="market-cover-price">{stats.bandMedian === null ? "거래 없음" : money(stats.bandMedian)}</dd><span>해당 면적대의 확인된 계약 기준</span></div>
        </dl>
        <div className="market-cover-reading">
          <p className="report-eyebrow">IN THIS REPORT</p>
          <p><b>01</b> 같은 기준으로 본 두 달 <span>거래 건수와 중앙값</span></p>
          <p><b>02</b> 최근 실제 계약 <span>단지·면적·층·거래금액</span></p>
        </div>
        {sample && (
          <p className="market-archive-note">
            실제 공개자료로 작성한 보관본입니다. 확인일 이후의 신고·취소는 이 발행본에 반영되지 않습니다.
          </p>
        )}
        <div className="report-cover-bottom"><span>PUBLIC DATA · SEOUL</span><span>{current.period.slice(0, 4)}.{current.period.slice(4)} / {data.code}</span></div>
      </header>
      <div className="market-print-action"><PrintWeekly /></div>
      <p className="market-lede">
        {mm(current.period)}에 계약한 {data.name} 아파트 중 일반 매매 <strong>{stats.count}건</strong>을 확인했습니다.
        {stats.bandCount ? <> 전용 84㎡대는 {stats.bandCount}건이며, 중앙값은 <strong>{money(stats.bandMedian!)}</strong>입니다.</> : <> 전용 84㎡대 거래는 이 자료에서 확인되지 않았습니다.</>}
        <span>최근 계약은 신고가 추가될 수 있습니다. 월별 건수와 중앙값을 함께 확인하세요.</span>
      </p>
      <section
        className="market-section"
        aria-labelledby="market-comparison-title"
      >
        <ReportChapterHeading number="01" eyebrow="MARKET OVERVIEW" id="market-comparison-title" title="같은 기준으로 본 두 달" />
        <ReportVolumeChart
          id="monthly-trades"
          title="그림 1. 계약월별 일반 매매 건수"
          points={[previous, current].map((m) => ({ label: `${m.period.slice(0, 4)}.${m.period.slice(4)}`, value: m.stats.count }))}
          source={`자료: 서울 열린데이터광장 OA-21275 · ${kstDate(current.checkedAt)} 확인. 취소·권리 거래 제외. 최근 계약은 신고가 추가될 수 있습니다.`}
        />
        <p className="market-scroll-hint">
          가로로 밀어 월별 거래금액을 비교할 수 있습니다.
        </p>
        <div
          className="market-table-scroll"
          tabIndex={0}
          role="region"
          aria-label="계약월별 거래 비교 표, 가로 스크롤 가능"
        >
          <table className="market-stats">
            <caption className="sr-only">
              계약월별 일반 매매 및 전용면적 84㎡ 이상 85㎡ 미만 거래
            </caption>
            <thead>
              <tr>
                <th scope="col">계약월</th>
                <th scope="col">일반 매매</th>
                <th scope="col">84㎡대</th>
                <th scope="col">84㎡대 중앙값</th>
              </tr>
            </thead>
            <tbody>
              {[previous, current].map((m) => (
                <tr key={m.period}>
                  <th scope="row">{mm(m.period)}</th>
                  <td>{m.stats.count}건</td>
                  <td>{m.stats.bandCount}건</td>
                  <td>
                    {m.stats.bandMedian === null
                      ? "거래 없음"
                      : money(m.stats.bandMedian)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="market-note">
          84㎡대는 전용 84㎡ 이상 85㎡ 미만입니다. 두 달의 거래 단지·층·면적
          구성이 달라 중앙값 차이를 개별 집값의 변동률로 읽기 어렵습니다.
        </p>
      </section>
      <section className="market-section" aria-labelledby="market-latest-title">
        <ReportChapterHeading number="02" eyebrow="TRANSACTION NOTES" id="market-latest-title" title={`${mm(current.period)} 계약일이 최근인 거래`} />
        {stats.latest.length ? (
          <ol className="market-trades">
            {stats.latest.map((t, i) => (
              <li key={i}>
                <time
                  dateTime={
                    t.day.slice(0, 4) +
                    "-" +
                    t.day.slice(4, 6) +
                    "-" +
                    t.day.slice(6)
                  }
                >
                  {t.day.slice(4, 6)}.{t.day.slice(6)}
                </time>
                <div>
                  <strong>{t.name}</strong>
                  <small>
                    {t.dong} ·{" "}
                    <span className="market-unit">전용 {t.area}㎡</span> ·{" "}
                    <span className="market-unit">
                      {t.floor === null ? "층 미공개" : t.floor + "층"}
                    </span>
                  </small>
                </div>
                <b className="market-unit">{money(t.amount)}</b>
              </li>
            ))}
          </ol>
        ) : (
          <p>공개된 일반 매매 거래가 없습니다.</p>
        )}
      </section>
      <footer className="market-source report-method">
        <h2>자료와 집계 방법</h2>
        <dl>
          <dt>집계 대상</dt><dd>{data.name} 아파트 일반 매매. 계약일 기준이며, {mm(current.period)} 아파트 항목 {stats.total}건에서 취소 표시 {stats.canceled}건과 나머지 권리 거래 {stats.rights}건을 제외했습니다.</dd>
          <dt>가격 기준</dt><dd>전용 84㎡ 이상 85㎡ 미만 계약금액의 중앙값입니다. 단지·층·거래 구성 차이로 중앙값이 달라질 수 있으며 개별 주택의 가격 변동률을 뜻하지 않습니다.</dd>
          <dt>확인 시점</dt><dd>{data.months.map((m) => `${monthLabel(m.period)} 계약분: ${kstDate(m.checkedAt)}`).join(" / ")} (한국시간). 이후 신고·취소가 반영되면 건수와 중앙값이 달라집니다.</dd>
        </dl>
        <p>
          출처{" "}
          <a href={sourceUrl}>
            서울특별시 열린데이터광장 · 부동산 실거래가 정보 (OA-21275)
          </a>
        </p>
      </footer>
    </article>
  );
}
