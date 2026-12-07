import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { PrintWeekly } from "@/components/print-weekly";
import { monthlyReport } from "@/lib/monthly/archive";
import { money, kstDate } from "@/lib/market/seoul";
import { GUIDE_SAMPLE_DATE, GUIDE_SAMPLE_EDITION, GUIDE_SOURCES, type GuideSourceId } from "@/lib/guide/sources";
import { pageMetadata } from "@/lib/seo";
import styles from "../guide.module.css";

export const metadata = pageMetadata({
  title: "마포·성동 AI 이사·매수 가이드 · 공개 예시",
  description: "2026년 11월 실제 계약과 12월 7일 확인한 공식 정비사업 자료로 마포·성동을 비교합니다. 사실·AI 해석·조건별 시나리오를 구분한 집노트 공개 리서치 가이드입니다.",
  path: "/guide/sample",
});

function Cite({ source }: { source: GuideSourceId }) {
  const entry = GUIDE_SOURCES.find((item) => item.id === source)!;
  return <a className={styles.cite} href={`#source-${source}`} aria-label={`출처 ${entry.number}: ${entry.publisher}`}>[{entry.number}]</a>;
}

function Chapter({ number, eyebrow, title }: { number: string; eyebrow: string; title: string }) {
  return <header className={styles.chapterHeading}><span>{number}</span><div><p>{eyebrow}</p><h2>{title}</h2></div></header>;
}

const price = (value: number | null) => value === null ? "확인 자료 없음" : money(value);

export default async function GuideSamplePage() {
  const [mapo, seongdong] = await Promise.all([
    monthlyReport(GUIDE_SAMPLE_EDITION, "11440"),
    monthlyReport(GUIDE_SAMPLE_EDITION, "11200"),
  ]);
  if (!mapo || !seongdong) notFound();
  const concentration = seongdong.current.complexes.find((complex) => complex.name === "THE청아진" && complex.dong === "홍익동" && complex.lot === "150");
  const concentratedCount = concentration?.count ?? null;
  const concentratedShare = concentratedCount !== null && seongdong.current.count > 0 ? (concentratedCount / seongdong.current.count * 100).toFixed(1) : null;
  const medianGap = mapo.current.bandMedian !== null && seongdong.current.bandMedian !== null ? seongdong.current.bandMedian - mapo.current.bandMedian : null;
  const reports = [mapo, seongdong];

  return <div className={styles.sampleFrame}>
    <DeskHeader active="/guide" />
    <main id="main-content" className={`${styles.page} ${styles.samplePage}`}>
      <div className={styles.reportShell}>
        <nav className={styles.reportTools} aria-label="가이드 도구"><Link href="/guide">← AI 리서치 가이드</Link><PrintWeekly /></nav>
        <article className={styles.report}>
          <header className={styles.cover}>
            <div className={styles.coverTop}><b>집노트 <span>ZIPNOTE</span></b><span>AI RESEARCH GUIDE / 001</span></div>
            <div className={styles.coverLabel}>공개 예시 · AI 작성 · {GUIDE_SAMPLE_DATE}</div>
            <h1>마포와 성동,<br />어떤 차이부터<br />확인해야 할까.</h1>
            <p>11월 실거래와 공식 정비사업 자료로 읽는<br />두 지역의 이사·매수 리서치 가이드</p>
            <div className={styles.coverRegions}><span>SEOUL<br /><strong>마포구</strong></span><span className={styles.coverPlus} aria-hidden="true">/</span><span>SEOUL<br /><strong>성동구</strong></span></div>
            <dl className={styles.coverMeta}><div><dt>계약 기간</dt><dd>2026.11.01 — 11.30</dd></div><div><dt>비교 기간</dt><dd>2026.10.01 — 10.31</dd></div><div><dt>자료 확인</dt><dd>2026.12.07 KST</dd></div></dl>
            <div className={styles.coverBottom}><span>FACTS / INTERPRETATION / SCENARIOS</span><span>공개 예시 · 크레딧 차감 없음</span></div>
          </header>

          <section className={styles.reportSection}>
            <Chapter number="01" eyebrow="EXECUTIVE READING" title="먼저 읽을 결론" />
            <div className={styles.keyFinding}><span>AI의 해석</span><h3>지역 전체의 거래 증가보다,<br />무엇이 거래됐는지 먼저 보세요.</h3><p>성동의 전체 계약 증가에는 한 소형 단지의 거래 집중이 포함됩니다. 마포와 성동을 비교할 때는 구 전체 건수와 내가 찾는 면적대·단지의 거래를 나눠 보는 것이 합리적입니다. 최근 월의 신고 지연도 함께 고려해야 합니다.<Cite source="transactions" /></p></div>
            <ol className={styles.findings}>
              <li><span>1</span><div><h3>84㎡대의 두 중앙값은 차이가 있습니다.</h3><p>확인된 마포 {mapo.current.bandCount}건은 {price(mapo.current.bandMedian)}, 성동 {seongdong.current.bandCount}건은 {price(seongdong.current.bandMedian)}입니다. {medianGap === null ? "표본 확인이 더 필요합니다." : `두 중앙값의 간격은 ${money(Math.abs(medianGap))}입니다.`} 같은 단지·연식·층을 맞춘 가격 차이는 아닙니다.<Cite source="transactions" /></p></div></li>
              <li><span>2</span><div><h3>성동의 총건수에는 거래 구성이 크게 작용합니다.</h3><p>{concentratedCount === null ? "단지별 계약 분포를 따로 확인해야 합니다." : `성동 ${seongdong.current.count}건 중 홍익동 THE청아진이 ${concentratedCount}건(${concentratedShare}%)입니다.`} 이 집중을 분리하지 않고 성동 전체의 수요가 늘었다고 판단하기는 어렵습니다.<Cite source="transactions" /></p></div></li>
              <li><span>3</span><div><h3>정비사업의 단계는 입주 일정과 구별해야 합니다.</h3><p>성산시영과 성수전략 제1구역은 확인한 공식 포털에서 모두 조합설립인가로 표시됩니다. 이 표시만으로 착공일·입주일·추가 분담금을 확정할 수 없습니다.<Cite source="seongsan" /><Cite source="seongsu-one" /></p></div></li>
            </ol>
            <p className={styles.reportNote}>이 문서는 공개 자료를 바탕으로 AI가 작성한 고정 예시입니다. 독자의 거주지·보유 자산·대출 가능액을 추정하지 않았으며, 특정 지역의 매수를 권유하거나 미래 가격을 예측하지 않습니다.</p>
          </section>

          <section className={styles.reportSection}>
            <Chapter number="02" eyebrow="VERIFIED TRANSACTIONS" title="같은 기간, 같은 면적 기준으로" />
            <p className={styles.factTag}>확인된 사실</p>
            <div className={styles.reportTableWrap} role="region" aria-label="마포·성동 월간 실거래 비교표" tabIndex={0}>
              <table className={styles.reportTable}><caption>표 1. 2026년 11월 계약 · 12월 7일 원본 확인</caption><thead><tr><th scope="col">비교 항목</th><th scope="col">마포구</th><th scope="col">성동구</th></tr></thead><tbody>
                <tr><th scope="row">일반 아파트 매매</th>{reports.map((report) => <td key={report.region}>{report.current.count}건</td>)}</tr>
                <tr><th scope="row">전용 84㎡대 거래</th>{reports.map((report) => <td key={report.region}>{report.current.bandCount}건</td>)}</tr>
                <tr><th scope="row">84㎡대 중앙값</th>{reports.map((report) => <td key={report.region}>{price(report.current.bandMedian)}</td>)}</tr>
                <tr><th scope="row">10월 일반 매매</th>{reports.map((report) => <td key={report.region}>{report.previous.count}건</td>)}</tr>
                <tr><th scope="row">10월 84㎡대 중앙값</th>{reports.map((report) => <td key={report.region}>{price(report.previous.bandMedian)}<small>{report.previous.bandCount}건</small></td>)}</tr>
              </tbody></table>
            </div>
            <p className={styles.reportNote}>84㎡대는 전용 84㎡ 이상 85㎡ 미만. 취소·권리 거래를 제외했습니다. 중앙값의 변화는 거래된 주택 구성의 변화도 포함하므로 가격지수·동일 주택의 상승률로 읽지 않습니다. 최근 월은 신고가 뒤늦게 추가될 수 있습니다.<Cite source="transactions" /></p>

            <div className={styles.readingPair}>
              <div><p className={styles.factTag}>확인된 사실</p><h3>한 단지에 모인 계약</h3><p>{concentratedCount !== null ? `11월 성동에서 THE청아진 ${concentratedCount}건이 확인됩니다. 같은 고정 원본의 이 단지 거래 면적은 18.22~36.42㎡이며, 10월에는 해당 단지 계약이 확인되지 않았습니다.` : "현재 발행본에서 해당 단지 집중도를 확인할 수 없습니다."}<Cite source="transactions" /></p></div>
              <div><p className={styles.interpretationTag}>AI의 해석</p><h3>전체 거래량과 내 후보는 다릅니다.</h3><p>84㎡ 안팎의 집을 찾는다면 소형 면적의 거래 집중은 직접적인 비교 근거가 약합니다. 내가 보려는 면적과 후보 단지를 좁힌 뒤 최근 계약을 확인하는 편이 유용합니다. 반복된 가격·층만으로 중복 신고라고 단정하지도 않습니다.</p></div>
            </div>
            <div className={styles.inlineActions}>{reports.map((report) => <Link key={report.region} href={`/monthly/${GUIDE_SAMPLE_EDITION}/${report.region}`}>{report.name} 전체 월간 보고서 <ArrowRight size={15} aria-hidden="true" /></Link>)}</div>
          </section>

          <section className={styles.reportSection}>
            <Chapter number="03" eyebrow="OFFICIAL PROJECT STATUS" title="정비사업, 확인된 단계만 읽기" />
            <p>두 지역에서 살펴볼 수 있는 정비사업의 공식 포털 표시를 비교했습니다. 아래 두 사업은 해당 구 전체를 대표하는 표본이 아니며, 포털 반영 시차가 있을 수 있습니다.</p>
            <div className={styles.projectCards}>
              <article><p className={styles.factTag}>마포구 · 재건축</p><h3>성산시영아파트</h3><strong>조합설립인가</strong><p>공식 포털 현재단계 표시. 인가일은 2025-12-22로 기재되어 있습니다.<Cite source="seongsan" /></p><dl><dt>이어서 확인할 것</dt><dd>사업시행계획 관련 승인·고시, 사업비와 분담금의 산정 근거, 이주·착공 일정의 공식 확정 여부.</dd></dl></article>
              <article><p className={styles.factTag}>성동구 · 재개발</p><h3>성수전략정비구역 제1구역</h3><strong>조합설립인가</strong><p>공식 포털 현재단계 표시. 인가일은 2017-07-18로 기재되어 있습니다.<Cite source="seongsu-one" /></p><dl><dt>이어서 확인할 것</dt><dd>통합심의·사업시행계획의 최신 고시와 조건, 단계 변경의 포털 반영, 공사비·향후 일정의 확정 근거.</dd></dl></article>
            </div>
            <p className={styles.reportNote}>같은 단계 이름이라도 각 사업의 조건과 경과는 다릅니다. 위 날짜 차이를 진행 속도나 사업성 점수로 바꾸지 않았습니다. 청약 또는 입주가 가능한 새 아파트로 표시하지 않습니다.</p>
          </section>

          <section className={styles.reportSection}>
            <Chapter number="04" eyebrow="RECENT OFFICIAL UPDATES" title="최근 소식은 원문과 함께" />
            <p>최근 공식 도시계획 소식 중 비교에 필요한 두 항목을 골랐습니다. 기사 제목처럼 읽고 끝내지 않고, 공람인지 결정 고시인지 구분합니다.</p>
            <div className={styles.newsRows}>
              <article><time dateTime="2026-12-01">2026.12.01<small>페이지 수정일</small></time><div><p className={styles.factTag}>마포구 · 공식 공고 목록</p><h3>신촌지역(마포)2-7지구, 변경인가를 위한 공람</h3><p>서울시 11월 4주 공식 소식은 마포구 공고 제2026-1911호를 안내합니다. 확인한 문구는 사업시행계획 변경인가를 위한 공람·공고입니다. 이 목록만으로 변경인가 완료를 말하지 않습니다.<Cite source="november-four" /></p><a href={GUIDE_SOURCES[3].url}>서울시 원문 확인 ↗</a></div></article>
              <article><time dateTime="2026-11-17">2026.11.17<small>페이지 수정일</small></time><div><p className={styles.factTag}>성동구 · 공식 고시 목록</p><h3>성수전략 제4구역, 정비계획의 경미한 변경 고시</h3><p>서울시 11월 2주 공식 소식은 성동구 고시 제2026-147호의 정비계획·지구단위계획 경미한 변경을 안내합니다. 앞서 살펴본 제1구역과 다른 사업이며, 착공 확정 소식으로 해석하지 않습니다.<Cite source="november-two" /></p><a href={GUIDE_SOURCES[4].url}>서울시 원문 확인 ↗</a></div></article>
            </div>
            <p className={styles.reportNote}>모든 지역 뉴스를 망라한 목록이 아닙니다. 원 공고의 발표일을 확인하지 못한 항목은 서울시 안내 페이지의 수정일을 표시했습니다. 이번 예시에서는 원문 확인이 가능한 공식 소식만 사용했습니다.</p>
          </section>

          <section className={styles.reportSection}>
            <Chapter number="05" eyebrow="CONDITIONAL SCENARIOS" title="내 조건에 따라, 다음 질문이 달라집니다" />
            <p className={styles.scenarioTag}>조건별 시나리오 · 독자의 실제 조건이 아닌 예시</p>
            <div className={styles.scenarios}>
              <article><span>A</span><div><h3>6개월 안에 이사할 집을 찾는다면</h3><p>준공된 후보 단지의 실제 매물과 입주 가능일을 먼저 맞춰보세요. 정비사업의 새 주택을 가까운 입주 후보에 포함하려면 공식 일정이 따로 필요합니다.</p><strong>확인할 질문</strong><p>현재 거주자·임대차 만료·실제 입주 가능일이 내 일정과 맞는가? 같은 면적·동·층의 최근 계약과 현재 매물 조건은 어떻게 다른가?</p></div></article>
              <article><span>B</span><div><h3>84㎡ 안팎의 매수 후보를 좁힌다면</h3><p>구별 중앙값은 출발점으로만 쓰고, 같은 면적대의 구체적인 단지 두세 곳을 비교하세요. 전체 거래량이 많다는 이유만으로 선호 지역을 정하지 않습니다.</p><strong>확인할 질문</strong><p>후보의 연식·층·수리 상태·생활 동선은 비교 가능한가? 거래 건수가 적어 특정 계약이 중앙값을 움직인 것은 아닌가?</p></div></article>
              <article><span>C</span><div><h3>정비사업의 장기 변화를 보고 있다면</h3><p>뉴스의 기대와 공식 진행 단계를 분리해 기록하세요. 공고가 나왔다는 사실만으로 입주 시점이나 추가 비용을 고정할 수 없습니다.</p><strong>확인할 질문</strong><p>내가 보는 필지가 정확히 해당 구역 안에 있는가? 최신 승인·고시가 무엇이며, 공사비·분담금·일정 중 확정되지 않은 항목은 무엇인가?</p></div></article>
            </div>
            <p className={styles.reportNote}>출퇴근 소요시간, 학교 배정, 개별 매물 권리관계, 실제 대출 가능액은 이 보고서에서 조사하지 않았습니다. 해당 조건이 중요하면 후보 주소와 개인 조건을 정한 뒤 원문·현장에서 추가 확인해야 합니다.</p>
          </section>

          <section className={styles.reportSection}>
            <Chapter number="06" eyebrow="YOUR NEXT CHECK" title="다음 확인은 세 가지로 좁혀보세요" />
            <ol className={styles.nextChecks}><li><strong>동일 면적 후보를 고르기</strong><p>마포와 성동에서 실제 관심 있는 단지를 한 곳씩 골라 최근 계약·층·면적을 확인합니다.</p></li><li><strong>입주 시점과 생활 동선 확인</strong><p>매물의 입주 가능일을 확인하고, 출퇴근 시간대의 이동과 주변 환경을 직접 비교합니다.</p></li><li><strong>공고의 다음 단계 기록</strong><p>관심 정비사업의 정확한 구역명·현재 고시·확인일을 남기고 다음 월간 보고서에서 달라진 부분을 확인합니다.</p></li></ol>
            <div className={styles.inlineActions}><Link href="/research">후보 단지 비교하기 <ArrowRight size={15} aria-hidden="true" /></Link><Link href="/guide">관심 지역 선택으로 돌아가기 <ArrowRight size={15} aria-hidden="true" /></Link></div>
          </section>

          <footer className={styles.sources}>
            <p className={styles.eyebrow}>SOURCES & METHOD</p><h2>자료와 작성 기준</h2>
            <p>작성 {GUIDE_SAMPLE_DATE} · AI 작성 공개 예시 · 원자료 확인 {kstDate(mapo.checked)} KST. 수치는 집노트 2026년 12월호의 고정 스냅샷에서 집계했습니다. 공공자료의 사실, AI 해석과 예시 시나리오를 표시로 구분했습니다.</p>
            <ol>{GUIDE_SOURCES.map((source) => <li id={`source-${source.id}`} key={source.id}><span>[{source.number}] {source.publisher}</span><a href={source.url}>{source.title} ↗</a><small>{source.dateLabel}</small><p>{source.note}</p></li>)}</ol>
            <p className={styles.reportNote}>공개 자료는 이후 신고·취소·정정·승인으로 달라질 수 있습니다. 해당 원문으로 최신 상태를 다시 확인하세요. 이 예시는 실시간 생성 결과나 모든 정비사업을 확인한 전수 조사 보고서가 아닙니다.</p>
            <div className={styles.endMark}>집노트 <span>RESEARCH FOR YOUR NEXT HOME</span></div>
          </footer>
        </article>
        <aside className={styles.reportCta}><div><p>월간 지역 보고서 + AI 리서치 가이드 1크레딧</p><strong>Pro 월 19,800원 · 출시 예정</strong></div><Link href="/pricing">이용 범위와 크레딧 확인 <ArrowRight size={16} aria-hidden="true" /></Link></aside>
      </div>
    </main>
    <DeskFoot />
  </div>;
}
