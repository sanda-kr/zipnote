import Link from "next/link";
import { notFound } from "next/navigation";
import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { PrintWeekly } from "@/components/print-weekly";
import { ReportChapterHeading, ReportVolumeChart } from "@/components/report-graphics";
import { monthlyEditions, monthlyReport } from "@/lib/monthly/archive";
import { monthlyRegions } from "@/lib/monthly/regions";
import { kstDate, money, monthLabel, sourceUrl } from "@/lib/market/seoul";
import { pageMetadata } from "@/lib/seo";
import "@/components/report-editorial.css";
import "../../monthly.css";

type Params = { month: string; region: string };
const label = (month: string) => monthLabel(month.replace("-", ""));
const count = (value: number) => value.toLocaleString("ko-KR");
const price = (value: number | null) => value === null ? "거래 없음" : money(value);
export const dynamicParams = false;
export function generateStaticParams() {
  return monthlyEditions.flatMap((edition) => monthlyRegions.map((region) => ({ month: edition.month, region: region.code })));
}
export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { month, region } = await params;
  if (!monthlyRegions.some((entry) => entry.code === region)) notFound();
  const data = await monthlyReport(month, region);
  if (!data) notFound();
  return pageMetadata({ title: `${data.name} ${label(month)} 지역 리포트`, description: `${label(data.current.month)} 실제 계약으로 읽는 ${data.name} 아파트 거래량·가격대·전용 84㎡대 중앙값·청약. 발행일과 공식 출처를 함께 담았습니다.`, path: `/monthly/${month}/${region}` });
}
export default async function MonthlyRegion({ params }: { params: Promise<Params> }) {
  const { month, region } = await params;
  if (!monthlyRegions.some((entry) => entry.code === region)) notFound();
  const data = await monthlyReport(month, region);
  if (!data) notFound();
  const { current, previous } = data;
  const delta = data.volumeChange;
  return <>
    <DeskHeader active="/monthly" />
    <main id="main-content" className="monthly-report report-edition">
      <nav className="monthly-report-tools" aria-label="보고서 도구"><Link href="/monthly">← 지역별 월간 리포트</Link><div><a href={`/reports/monthly-${month}-${region}.pdf`} download>PDF 내려받기 ↓</a><PrintWeekly /></div></nav>
      <article>
        <header className="report-cover monthly-cover">
          <div className="report-cover-top"><b>집노트 <span>ZIPNOTE</span></b><span>MONTHLY REGIONAL REPORT</span></div>
          <p className="report-eyebrow">서울 {data.name} · {month.replace("-", ".")}</p>
          <h1>{data.name}<br />주택시장 리포트</h1>
          <p className="report-cover-subtitle">실거래와 가격대, 거래량과 청약.<br />관심 지역의 한 달을 같은 기준으로 읽습니다.</p>
          <p className="report-cover-date">발행 {data.published} · {label(month)}호<br />계약 {current.start} — {current.end} · 원본 확인 {kstDate(data.checked)} KST</p>
          <dl className="report-cover-stats">
            <div><dt>일반 매매 계약</dt><dd>{count(current.count)}<small>건</small></dd><span>{current.coverage.completePeriod ? "월 전체 계약기간 포함" : "일부 계약기간 포함"} · 신고 진행</span></div>
            <div><dt>전용 84㎡대 계약</dt><dd>{count(current.bandCount)}<small>건</small></dd><span>전용 84㎡ 이상 85㎡ 미만</span></div>
            <div><dt>전용 84㎡대 중앙값</dt><dd className="monthly-cover-price">{price(current.bandMedian)}</dd><span>확인된 {current.bandCount}건 기준</span></div>
          </dl>
          <div className="monthly-cover-image" aria-hidden="true" />
          <div className="report-cover-bottom"><span>TRANSACTIONS / PRICE / SUBSCRIPTION</span><span>{month.replace("-", ".")} · {data.name}</span></div>
        </header>
        <section className="monthly-chapter" id="overview">
          <ReportChapterHeading number="01" eyebrow="MONTHLY OVERVIEW" title="이번 달, 먼저 볼 세 가지" />
          <div className="monthly-findings">
            <p><b>거래량</b>{label(current.month)} 계약 {count(current.count)}건을 확인했습니다. {delta === null ? "전월과 계약기간 범위가 달라 건수 차이를 제시하지 않습니다." : `같은 자료에서 확인한 전월 ${count(previous.count)}건과 비교하면 ${count(Math.abs(delta))}건 ${delta > 0 ? "많습니다" : delta < 0 ? "적습니다" : "으로 차이가 없습니다"}.`}</p>
            <p><b>가격</b>전용 84㎡대 {current.bandCount}건의 중앙값은 {price(current.bandMedian)}입니다. {current.bandCount < 5 ? "표본이 적어 개별 계약의 영향이 큽니다." : "거래된 단지와 층의 구성이 달라지면 중앙값도 달라집니다."}</p>
            <p><b>청약</b>{label(month)}에 접수일이 걸친 이 지역의 선별 공고 {data.notices.length}건이 보관되어 있습니다. 정정 공고와 신청 자격은 원문에서 확인하세요.</p>
          </div>
          {!current.coverage.completePeriod && <p className="monthly-note">일부 기간 집계: {current.coverage.start}~{current.coverage.end}. 월 전체 거래량으로 해석할 수 없습니다.</p>}
          <ReportVolumeChart id="monthly-region-volume" title="그림 1. 월별 아파트 일반 매매 계약" points={[previous, current].map((m) => ({ label: m.month.replace("-", "."), value: m.count }))} source={`서울 열린데이터광장 OA-21275 · ${kstDate(data.checked)} 원본 확인. 최근 월은 뒤늦은 신고가 추가될 수 있습니다.`} />
          <table className="monthly-table"><caption>표 1. 같은 스냅샷에서 확인한 두 달 · 계약일 기준</caption><thead><tr><th>계약월</th><th>일반 매매</th><th>84㎡대</th><th>84㎡대 중앙값</th></tr></thead><tbody>{[previous, current].map((m) => <tr key={m.month}><th>{m.month}</th><td>{count(m.count)}건</td><td>{m.bandCount}건</td><td>{price(m.bandMedian)}</td></tr>)}</tbody></table>
          <p className="monthly-note">전월 대비 건수 차이는 발행 시점의 공개 계약 비교입니다. 신고 시차가 다른 최근 월의 감소를 수요 감소로 단정하지 않습니다.</p>
        </section>
        <section className="monthly-chapter" id="prices">
          <ReportChapterHeading number="02" eyebrow="PRICE DISTRIBUTION" title="어느 가격대에서 거래됐을까" />
          <p>이 지역의 모든 면적대 일반 매매를 계약금액별로 나눴습니다. 각 가격대가 대표하는 면적과 단지 구성은 서로 다를 수 있습니다.</p>
          <ReportVolumeChart id="monthly-price-bands" title="그림 2. 계약금액별 거래 건수" unitLabel="단위: 건 · 모든 전용면적" highlightLast={false} note="금액 구간의 하한은 포함하고 상한은 포함하지 않습니다. 20억 이상은 상한이 없습니다." points={current.priceBands.map((band) => ({ label: band.label, value: band.count }))} source={`대상: ${current.start}~${current.end} ${data.name} 일반 매매 ${count(current.count)}건. 5~10억은 5억 원 이상 10억 원 미만입니다.`} />
          <table className="monthly-table"><caption>표 2. 가격대별 계약 건수</caption><thead><tr><th>가격대</th><th>계약 건수</th><th>전체 거래 중 비중</th></tr></thead><tbody>{current.priceBands.map((band) => <tr key={band.label}><th>{band.label}</th><td>{band.count}건</td><td>{current.count ? (band.count / current.count * 100).toFixed(1) + "%" : "—"}</td></tr>)}</tbody></table>
          <aside className="monthly-reading"><h3>84㎡대 중앙값은 이렇게 읽습니다</h3><p>{label(previous.month)} {price(previous.bandMedian)}({previous.bandCount}건) → {label(current.month)} {price(current.bandMedian)}({current.bandCount}건).</p><p>같은 면적 구간이어도 거래된 단지·층·연식이 달라집니다. 두 중앙값의 차이는 개별 주택의 가격 변동률이나 가격지수가 아닙니다. 비중은 소수점 첫째 자리 반올림으로 합계가 100%와 다를 수 있습니다.</p></aside>
        </section>
        <section className="monthly-chapter" id="transactions">
          <ReportChapterHeading number="03" eyebrow="LOCAL TRANSACTION NOTES" title="단지와 실제 계약에서 읽는 변화" />
          <table className="monthly-table"><caption>표 3. 이달 확인된 계약이 많은 단지 · 상위 {current.complexes.length}곳</caption><thead><tr><th>단지 · 동</th><th>계약</th><th>거래금액 범위</th></tr></thead><tbody>{current.complexes.map((complex) => <tr key={[complex.dong, complex.lot, complex.name].join("|")}><th>{complex.name}<small>{complex.dong}</small></th><td>{complex.count}건</td><td>{price(complex.low)}~{price(complex.high)}</td></tr>)}</tbody></table>
          <p className="monthly-note">모든 면적대를 합산한 단지별 건수입니다. 금액 범위는 서로 다른 면적·층의 계약을 포함합니다.</p>
          <table className="monthly-table monthly-deals"><caption>표 4. 계약일이 최근인 일반 매매 {current.latest.length}건</caption><thead><tr><th>계약일 · 단지</th><th>전용면적 / 층</th><th>거래금액</th></tr></thead><tbody>{current.latest.map((deal, index) => <tr key={index}><th><small>{deal.day} · {deal.dong}</small>{deal.name}</th><td>{deal.area}㎡<small>{deal.floor === null ? "층 미공개" : `${deal.floor}층`}</small></td><td>{money(deal.amount)}</td></tr>)}</tbody></table>
          {current.count === 0 && <p>발행 시점에 이 계약월의 일반 매매가 확인되지 않았습니다. 거래가 없었다는 확정 통계는 아닙니다.</p>}
          <p className="monthly-note"><a href={sourceUrl}>서울시 실거래 원문 ↗</a> · 취소와 권리 거래 제외. 같은 날짜·면적·금액이 같아도 서로 다른 원본 거래는 합치지 않았습니다.</p>
        </section>
        <section className="monthly-chapter" id="subscriptions">
          <ReportChapterHeading number="04" eyebrow="SUBSCRIPTION & READING GUIDE" title="다음으로 확인할 청약과 자료" />
          <p>{label(month)} 중 접수일이 겹치는 {data.name}의 보관 공고입니다. 원문 확인 {data.calendarChecked}. 발행 당시 선별한 범위이며, 이 지역의 모든 신규 공고를 뜻하지 않습니다.</p>
          {data.notices.length ? <ul className="monthly-notices">{data.notices.map((notice) => <li key={notice.id}><small>{notice.kind} · 공고 {notice.published}</small><h3><Link href={`/calendar/${notice.id}`}>{notice.name} →</Link></h3><p>{notice.stages.map((stage) => `${stage.type} ${stage.start}~${stage.end}`).join(" · ")}</p><a href={notice.url}>공식 모집공고 ↗</a></li>)}</ul> : <div className="monthly-reading"><h3>선별 범위에서 확인된 접수 공고가 없습니다</h3><p>공고가 없다는 전수 조사 결과는 아닙니다. 새 공고와 변경 사항은 <Link href="/calendar">집노트 청약 캘린더</Link>와 <a href="https://www.applyhome.co.kr/">청약홈</a>에서 확인하세요.</p></div>}
          <footer className="report-method">
            <h2>자료와 집계 방법</h2>
            <dl>
              <dt>대상</dt><dd>서울 {data.name} 아파트 일반 매매. 서울시 원본에서 취소·권리 거래를 제외한 계약을 일자별로 다시 집계했습니다. 월간 집계에 주별 건수를 섞지 않았습니다.</dd>
              <dt>기간</dt><dd>{current.start}~{current.end}. 비교월 {previous.start}~{previous.end}. {current.coverage.completePeriod && previous.coverage.completePeriod ? "두 계약월의 전체 날짜 범위를 포함합니다." : "일부 계약기간만 포함되므로 전체 월간 통계와 다릅니다."}</dd>
              <dt>가격</dt><dd>금액은 실제 계약금액, 중앙값은 전용 84㎡ 이상 85㎡ 미만입니다. 표본이 없으면 ‘거래 없음’으로 표시하며 임의 금액을 채우지 않습니다.</dd>
              <dt>보관 기준</dt><dd>{data.sourceIssue} 원본 스냅샷으로 고정한 {label(month)}호입니다. 신고·취소·정정이 추가되어도 이 발행본의 수치는 자동으로 바뀌지 않습니다.</dd>
              <dt>원본 확인</dt><dd>{[previous, current].map((m) => `${m.month}: ${m.source ? kstDate(m.source.checkedAt) + " KST" : "확인자료 없음"}`).join(" / ")}.</dd>
            </dl>
            <div className="report-source-list"><a href={sourceUrl}>서울 열린데이터광장 OA-21275</a><Link href={`/weekly/${data.sourceIssue}`}>같은 시점의 정책·금리 자료</Link><Link href="/calendar">청약 캘린더</Link></div>
            <p className="monthly-citation">발행 집노트 · {data.published} · {label(month)} 서울 {data.name} 지역 리포트</p>
          </footer>
        </section>
      </article>
    </main>
    <DeskFoot />
  </>;
}
