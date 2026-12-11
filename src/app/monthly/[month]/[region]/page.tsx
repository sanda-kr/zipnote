import Link from "next/link";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { PrintWeekly } from "@/components/print-weekly";
import { MonthlyConcentrationFigure, MonthlyDistributionFigure, MonthlyPriceBandFigure } from "@/components/monthly-research-charts";
import { monthlyEditions, monthlyReport } from "@/lib/monthly/archive";
import { monthlyRegions } from "@/lib/monthly/regions";
import { kstDate, money, monthLabel, sourceUrl } from "@/lib/market/seoul";
import { pageMetadata } from "@/lib/seo";
import "../../monthly.css";
import "../../monthly-dossier.css";

type Params = { month: string; region: string };
const label = (month: string) => monthLabel(month.replace("-", ""));
const shortMonth = (month: string) => `${Number(month.slice(5))}월`;
const count = (value: number) => value.toLocaleString("ko-KR");
const price = (value: number | null) => value === null ? "확인 자료 없음" : money(value);

function Chapter({ number, title, question }: { number: string; title: string; question: string }) {
  return <header className="report-chapter-head mr-chapter-head"><div className="mr-chapter-top"><span>{number}</span><p>{question}</p></div><h2>{title}</h2></header>;
}
function Reading({ title, children }: { title: string; children: ReactNode }) {
  return <aside className="mr-reading"><h3>{title}</h3><div>{children}</div></aside>;
}
export const dynamicParams = false;
export function generateStaticParams() {
  return monthlyEditions.flatMap((edition) => monthlyRegions.map((region) => ({ month: edition.month, region: region.code })));
}
export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { month, region } = await params;
  if (!monthlyRegions.some((entry) => entry.code === region)) notFound();
  const data = await monthlyReport(month, region);
  if (!data) notFound();
  return pageMetadata({ title: `${data.name} ${label(month)} 지역 리포트`, description: `${label(data.current.month)} 실제 계약으로 읽는 ${data.name}. 84㎡ 가격 분포·서울 비교·단지 거래 집중·같은 단지의 비교 가능한 계약과 다음 확인 질문을 담았습니다.`, path: `/monthly/${month}/${region}` });
}

export default async function MonthlyRegion({ params }: { params: Promise<Params> }) {
  const { month, region } = await params;
  if (!monthlyRegions.some((entry) => entry.code === region)) notFound();
  const data = await monthlyReport(month, region);
  if (!data) notFound();
  const { current, previous, analysis } = data;
  const { priceDistribution: distribution, concentration, matchedComplexes } = analysis;
  const largestBandCount = Math.max(0, ...analysis.priceBandChanges.map((band) => band.currentCount));
  const leadingBands = analysis.priceBandChanges.filter((band) => band.currentCount === largestBandCount && largestBandCount > 0);
  const leadingBand = leadingBands[0];
  const leadingBandNames = leadingBands.map((band) => band.label).join("·");
  const leader = concentration.current.leader;
  const source = `서울 열린데이터광장 OA-21275 · ${kstDate(data.checked)} KST 확인 · 당월 ${current.start}~${current.end}, 비교월 ${previous.start}~${previous.end} 계약. 취소·권리 거래 제외.`;
  const priceFinding = analysis.takeaways.find((finding) => finding.id === "price") ?? analysis.takeaways[0];
  const concentrationFinding = analysis.takeaways.find((finding) => finding.id === "concentration");

  return <>
    <DeskHeader active="/monthly" />
    <main id="main-content" className="monthly-report monthly-dossier">
      <nav className="monthly-report-tools" aria-label="보고서 도구"><Link href="/monthly">← 지역별 월간 리포트</Link><div><a href={`/reports/monthly-${month}-${region}.pdf`} download>PDF 내려받기 ↓</a><PrintWeekly /></div></nav>
      <article>
        <header className="mr-sheet mr-front">
          <div className="mr-brand-line"><b>집노트<span>ZIPNOTE RESEARCH</span></b><p>지역을 이해하는 월간 연구<strong>{month.replace("-", ".")}</strong></p></div>
          <p className="mr-kicker">MONTHLY REGIONAL REPORT · SEOUL</p>
          <h1>{data.name} 주택시장 리포트</h1>
          <p className="mr-front-deck">한 달의 숫자에서, 다음에 확인할 질문까지.<br />같은 면적·같은 단지로 관심 지역을 더 깊이 읽습니다.</p>
          <p className="mr-edition-meta">{label(current.month)} 계약분 · {data.published} 발행<br />원본 확인 {kstDate(data.checked)} KST · 공개 시범 발행</p>
          <dl className="mr-key-numbers">
            <div><dt>일반 매매 계약</dt><dd>{count(current.count)}<small>건</small></dd><span>{previous.month} {count(previous.count)}건</span></div>
            <div><dt>84㎡대 중앙값</dt><dd>{price(current.bandMedian)}</dd><span>전용 84㎡ 이상 85㎡ 미만</span></div>
            <div><dt>중앙값의 표본</dt><dd>{count(current.bandCount)}<small>건</small></dd><span>같은 면적대의 공개 계약</span></div>
          </dl>
          <div className="mr-summary-heading"><span>이달의 핵심</span><h2>먼저 읽을 세 가지</h2></div>
          <ol className="mr-key-findings">{analysis.takeaways.slice(0, 3).map((finding, index) => <li key={finding.id}><span className="mr-finding-number">0{index + 1}</span><div><h3>{finding.title}</h3><p>{finding.evidence}</p><p className="mr-finding-action"><b>확인할 것</b>{finding.nextCheck}</p></div></li>)}</ol>
          <p className="mr-front-note">신고 시차가 있는 고정 발행본입니다. 거래 구성의 차이를 지역 전체의 가격 상승·하락으로 해석하지 않습니다. 집계와 해석 범위는 마지막 장에서 확인할 수 있습니다.</p>
        </header>

        <nav className="mr-contents" aria-label="보고서 목차"><strong>이 보고서 읽기</strong><a href="#prices">01 같은 면적의 가격</a><a href="#composition">02 가격대별 구성</a><a href="#concentration">03 거래 집중도</a><a href="#candidates">04 같은 단지 비교</a><a href="#next-checks">05 다음 확인</a><a href="#method">06 자료와 방법</a></nav>

        <section className="mr-sheet" id="prices">
          <Chapter number="01" question="같은 면적으로 맞추면 무엇이 보일까?" title="중앙값 한 개보다, 거래 범위를 함께 보세요" />
          <p className="mr-lead">{data.name}의 {shortMonth(current.month)} 전용 84㎡대 중앙값은 <strong>{price(current.bandMedian)}</strong>입니다. 같은 시점의 서울 전체 표본과 나란히 놓고, 거래가 모인 범위를 살펴봅니다.</p>
          <MonthlyDistributionFigure rows={[
            { label: data.name, period: shortMonth(current.month), values: distribution.current },
            { label: data.name, period: shortMonth(previous.month), values: distribution.previous, reference: true },
            { label: "서울 전체", period: shortMonth(current.month), values: distribution.seoulCurrent, reference: true },
          ]} source={`${source} 서울 전체에는 ${data.name}도 포함됩니다. 각 집단은 서로 다른 단지·층·연식의 계약입니다.`} />
          <Reading title="이 차이를 후보 선택에 쓰는 방법"><p>{priceFinding?.interpretation ?? "지역 중앙값은 후보를 살펴보는 출발점입니다. 같은 면적이어도 위치·층·주택 상태가 다르면 거래금액이 달라집니다."}</p><p>관심 단지를 고른 뒤 같은 면적의 계약과 현재 매물 조건을 대조하세요. 이 분포는 매물 가격표나 동일 주택의 가격지수가 아닙니다.</p></Reading>
          <p className="mr-footnote">상자의 양 끝은 25·75백분위수입니다. 표본 5건 미만은 분포 구간을 생략합니다. ‘가운데 50%’에 모든 주택이나 현재 매물이 들어간다는 뜻은 아닙니다.</p>
        </section>

        <section className="mr-sheet" id="composition">
          <Chapter number="02" question="이 지역에서는 어느 금액대의 집이 거래됐을까?" title={leadingBand ? leadingBands.length > 1 ? `${leadingBandNames} 거래가 공동으로 가장 많았습니다` : `${shortMonth(current.month)}에는 ${leadingBand.label} 거래가 가장 많았습니다` : "확인된 계약의 가격대 구성을 살펴봅니다"} />
          <p className="mr-lead">{leadingBand ? <>가장 많은 구간은 <strong>{leadingBandNames}{leadingBands.length > 1 ? " 각각" : ""} {count(leadingBand.currentCount)}건</strong>{leadingBand.currentShare === null ? "" : `(${leadingBand.currentShare.toFixed(1)}%)`}입니다. </> : null}모든 면적대가 섞인 가격 구성이므로, 원하는 전용면적에서 같은 비중이 나타나는지는 따로 확인해야 합니다.</p>
          <MonthlyPriceBandFigure rows={analysis.priceBandChanges} currentLabel={shortMonth(current.month)} previousLabel={shortMonth(previous.month)} source={`${source} 비중의 분모는 각 월의 일반 매매 건수입니다. 반올림으로 합계가 100%와 다를 수 있습니다.`} />
          <Reading title="비중이 바뀌었다면, 거래된 집도 함께 확인하세요"><p>어느 구간의 비중이 커졌다는 사실만으로 집값이 그 구간으로 이동했다고 볼 수 없습니다. 소형·대형, 신규 입주 단지, 특정 단지의 계약 집중이 구성을 바꿀 수 있습니다.</p><p><strong>다음 확인:</strong> 관심 가격대에서 면적·단지·층을 먼저 맞춘 뒤 비교하세요. 다음 장에서 전체 거래가 특정 단지에 얼마나 모였는지 확인할 수 있습니다.</p></Reading>
          {!analysis.comparablePeriods && <p className="mr-footnote">두 계약월의 전체 기간과 원본을 모두 확인하지 못해 전월 대비 비중 차이를 제시하지 않습니다.</p>}
          <p className="mr-footnote">금액 구간은 하한 포함·상한 미포함입니다. 예: 5~10억 = 5억 원 이상 10억 원 미만. 거래 비중은 예산별 구매 가능 물량을 뜻하지 않습니다.</p>
        </section>

        <section className="mr-sheet" id="concentration">
          <Chapter number="03" question="전체 거래량을 움직인 단지가 있을까?" title={leader ? `최다 거래 단지가 전체의 ${leader.share.toFixed(1)}%를 차지합니다` : "공개 계약이 없어 단지 집중도를 판단하지 않았습니다"} />
          <p className="mr-lead">{leader ? <><strong>{leader.dong} {leader.name}</strong>에서 {count(leader.count)}건이 확인됐습니다. 같은 단지를 두 달 모두 제외한 건수도 함께 비교해, 전체 수치에 미친 영향을 구분합니다.</> : "신고된 자료가 추가되면 단지별 분포를 다시 확인해야 합니다."}</p>
          <MonthlyConcentrationFigure current={current} previous={previous} withoutCurrentLeader={concentration.withoutCurrentLeader} leader={leader} source={`${source} 제외 대상은 두 달 모두 ‘이번 달 최다 거래 단지’로 같습니다. 월별 신고 시차는 남아 있습니다.`} />
          <div className="mr-table-wrap"><table className="mr-table"><caption>확인할 단지 목록 · 일반 매매 건수 상위 {current.complexes.length}곳</caption><thead><tr><th scope="col">단지 · 동</th><th scope="col">계약</th><th scope="col">확인된 거래금액 범위</th></tr></thead><tbody>{current.complexes.map((complex) => <tr key={[complex.dong, complex.lot, complex.name].join("|")}><th scope="row">{complex.name}<small>{complex.dong}</small></th><td>{count(complex.count)}건</td><td>{price(complex.low)}<span className="mr-range-separator">~</span>{price(complex.high)}</td></tr>)}</tbody></table></div>
          <p className="mr-footnote">목록의 거래금액 범위는 서로 다른 면적·층을 포함합니다. 해당 단지의 동일 상품 가격 범위나 매수 추천 순위로 해석하지 않습니다.</p>
          {concentrationFinding && <p className="mr-bottom-line"><strong>읽을 포인트</strong>{concentrationFinding.interpretation}</p>}
        </section>

        <section className="mr-sheet" id="candidates">
          <Chapter number="04" question="지역 평균에서, 실제 후보 단지로" title={matchedComplexes.rows.length ? "같은 단지의 84㎡대 계약을 다시 비교합니다" : "같은 단지의 가격 비교는 아직 보류합니다"} />
          <p className="mr-lead">두 달 모두 전용 84㎡대 계약이 있는 단지는 <strong>{count(matchedComplexes.eligibleCount)}곳</strong>입니다. 이 중 양월 각각 {matchedComplexes.minimumPerMonth}건 이상인 <strong>{count(matchedComplexes.comparableCount)}곳</strong>을 비교 대상으로 분리했습니다.</p>
          {matchedComplexes.rows.length > 0 ? <>
            <div className="mr-table-wrap" role="region" aria-label="같은 단지 84㎡대 두 달 비교" tabIndex={0}><table className="mr-table mr-candidate-table"><caption>표 1. 단지·면적대를 맞춘 계약 비교 · 최대 4곳</caption><thead><tr><th scope="col">단지 · 동</th><th scope="col">{shortMonth(previous.month)} 중앙값</th><th scope="col">{shortMonth(current.month)} 중앙값</th></tr></thead><tbody>{matchedComplexes.rows.map((row) => <tr key={row.key}><th scope="row">{row.name}{row.smallSample && <span className="mr-sample-badge">소표본</span>}<small>{row.dong} · 전용 84㎡대</small></th><td>{price(row.previous.median)}<small>표본 {row.previous.count}건</small></td><td>{price(row.current.median)}<small>표본 {row.current.count}건</small></td></tr>)}</tbody></table></div>
            <p className="mr-source">자료: {source} 비교 대상 전체 {matchedComplexes.comparableCount}곳의 당월 84㎡대 계약은 {matchedComplexes.currentCount}건{matchedComplexes.currentCoverageShare === null ? "" : `으로, 이 지역 해당 면적대의 ${matchedComplexes.currentCoverageShare.toFixed(1)}%`}입니다. 위 표의 표시 건수와 전체 비교 대상 수는 다를 수 있습니다.</p>
          </> : <div className="mr-empty"><span>{analysis.comparablePeriods ? "비교 가능한 표본 부족" : "비교할 기간·원본 확인 필요"}</span><h3>같은 단지의 월간 중앙값 비교를 보류합니다</h3><p>{analysis.comparablePeriods ? `두 달에 각각 ${matchedComplexes.minimumPerMonth}건 이상이라는 탐색 기준을 충족한 단지가 없습니다.` : "두 계약월의 전체 기간과 원본 자료를 모두 확인하지 못해 단지별 월간 비교를 제시하지 않습니다."} 지역 전체 중앙값을 특정 단지의 가격 변화로 대체하지 않았습니다.</p></div>}
          <Reading title="단지와 면적을 맞춰도, 확인은 한 번 더 필요합니다"><p>층·동·향·수리 상태와 계약 조건은 서로 다릅니다. 양월 각각 3건은 비교표를 만들기 위한 탐색 기준이며 통계적 신뢰도를 보장하지 않습니다.</p><p><strong>임장 전에 물을 질문:</strong> 이 계약과 내가 보는 매물은 같은 동·층 구간인가요? 내부 상태와 입주 가능일은 어떻게 다른가요? 최근 취소·정정된 계약은 없나요?</p></Reading>
          <div className="mr-research-route"><span>관심 지역</span><b>→</b><span>같은 전용면적</span><b>→</b><span>후보 단지</span><b>→</b><span>매물 조건 대조</span></div>
          <p className="mr-action-link"><Link href="/research">실제 관심 단지로 후보 비교하기 →</Link></p>
          <p className="mr-footnote">아직 고객의 예산·보유 자산·대출 가능액을 적용한 추천이 아닙니다. {matchedComplexes.rows.length ? "이 표는 추가 조사할 대상을 좁히는 근거입니다." : "같은 조건의 계약이 더 쌓이면 비교 대상을 다시 확인하세요."}</p>
        </section>

        <section className="mr-sheet" id="next-checks">
          <Chapter number="05" question="이 보고서를 읽은 뒤, 무엇을 확인할까?" title="다음 확인은 세 가지로 좁힙니다" />
          <ol className="mr-watchlist">{analysis.watchlist.slice(0, 3).map((item, index) => <li key={item.question}><span>0{index + 1}</span><div><h3>{item.question}</h3><p className="mr-watch-check"><b>확인 방법</b>{item.check}</p></div></li>)}</ol>
          <section className="mr-calendar-panel" aria-labelledby="monthly-calendar-heading"><div><p className="mr-kicker">이번 발행호의 청약 확인</p><h3 id="monthly-calendar-heading">{data.name}의 보관 접수 공고 {data.notices.length}건</h3></div>
            {data.notices.length ? data.notices.map((notice) => <article key={notice.id}><span>{notice.kind} · 공고 {notice.published}</span><h4><Link href={`/calendar/${notice.id}`}>{notice.name}</Link></h4><p>{notice.stages.map((stage) => `${stage.type} ${stage.start}~${stage.end}`).join(" · ")}</p><a href={notice.url}>공식 모집공고에서 자격·일정 확인 ↗</a></article>) : <p>선별한 자료에서 이달 접수일이 겹치는 공고가 확인되지 않았습니다. <a href="https://www.applyhome.co.kr/">청약홈</a>에서 새 공고를 추가 확인하세요.</p>}
            <p className="mr-footnote">공고 원문 확인 {data.calendarChecked}. 선별 수록이며 전수 조사 결과가 아닙니다. 개인의 신청 자격은 공고와 본인 조건으로 확인해야 합니다.</p>
          </section>
          <p className="mr-next-edition"><strong>다음 호에서 다시 볼 것</strong>신고·정정으로 달라진 계약 구성, 같은 면적대의 표본, 관심 단지의 추가 계약입니다. 이번 호의 확인일과 수치를 기준으로 남겨두세요.</p>
        </section>

        <section className="mr-sheet mr-method-sheet" id="method">
          <Chapter number="06" question="숫자의 출처와 해석 범위" title="자료와 집계 방법" />
          <p className="mr-lead">이 보고서는 공개 계약을 같은 기준으로 다시 집계한 지역 연구입니다. 자료가 보여주는 범위와 아직 확인하지 못한 범위를 함께 기록합니다.</p>
          <dl className="mr-method-list">
            <div><dt>01 대상과 제외</dt><dd>서울 {data.name} 아파트 일반 매매. 서울시 원본에서 취소·권리 거래를 제외했습니다. 같은 날짜·면적·금액이라도 서로 다른 원본 계약은 임의로 합치지 않았습니다.</dd></div>
            <div><dt>02 계약 기간</dt><dd>당월 {current.start}~{current.end}, 비교월 {previous.start}~{previous.end}. {analysis.comparablePeriods ? "두 계약월의 전체 날짜를 포함합니다." : [current, previous].map((period) => !period.source ? `${period.month}: 원본 확인 불가.` : !period.coverage.completePeriod ? `${period.month}: 수록 범위 ${period.coverage.start}~${period.coverage.end}.` : `${period.month}: 전체 날짜 포함.`).join(" ")} 월 전체 날짜를 포함해도 신고가 모두 완료됐다는 뜻은 아닙니다.</dd></div>
            <div><dt>03 가격과 분포</dt><dd>실제 계약금액입니다. 84㎡대는 전용 84㎡ 이상 85㎡ 미만입니다. 중앙값은 정렬한 값의 중앙이며, 짝수 표본은 가운데 두 값의 평균입니다. 사분위수는 정렬한 값의 위치를 선형 보간했습니다. 표본 5건 미만은 25·75백분위수를 표시하지 않습니다.</dd></div>
            <div><dt>04 비교의 한계</dt><dd>서울 전체 비교에는 해당 지역을 포함합니다. 지역·단지의 중앙값 차이는 서로 다른 주택 구성을 포함하며 가격지수가 아닙니다. 양월 각각 3건 이상인 같은 단지 비교도 층·동·주택 상태를 완전히 맞춘 분석은 아닙니다.</dd></div>
            <div><dt>05 보관과 원문</dt><dd>{data.sourceIssue} 원본 스냅샷으로 고정한 {label(month)}호입니다. 발행 후 신고·취소·정정이 추가되어도 이 발행본의 수치는 자동으로 바뀌지 않습니다. 계산과 문장 구성은 집노트의 편집 기준을 적용했습니다.</dd></div>
          </dl>
          <div className="mr-source-register"><h3>원문과 연결 자료</h3><ol><li><a href={sourceUrl}>서울 열린데이터광장 · OA-21275 부동산 실거래가 정보</a><p>{[previous, current].map((m) => `${m.month}: ${m.source ? kstDate(m.source.checkedAt) + " KST 확인" : "원본 없음"}`).join(" / ")}</p></li><li><Link href={`/weekly/${data.sourceIssue}`}>같은 시점의 주간 시장·정책 자료</Link><p>관련 자료의 계약 기간·발표일·확인일은 각 원문에 따릅니다.</p></li><li><Link href="/calendar">집노트 청약 캘린더</Link><p>확인 {data.calendarChecked}. 접수 자격·정정·일정은 모집기관 원문을 우선합니다.</p></li></ol></div>
          <p className="mr-method-limit">개별 매물의 권리관계, 현재 호가, 대출 승인 가능액, 통학·출퇴근 시간과 장래 가격은 이 월간 보고서의 조사 범위에 포함하지 않았습니다.</p>
          <div className="mr-endmark"><b>집노트.</b><span>{label(month)} · 서울 {data.name}<br />RESEARCH FOR YOUR NEXT HOME</span></div>
        </section>
      </article>
    </main>
    <DeskFoot />
  </>;
}
