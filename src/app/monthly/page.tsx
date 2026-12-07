import Link from "next/link";
import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { latestMonthlyEdition, monthlyReport } from "@/lib/monthly/archive";
import { monthlyRegions } from "@/lib/monthly/regions";
import { money } from "@/lib/market/seoul";
import { pageMetadata } from "@/lib/seo";
import "./monthly.css";

export const metadata = pageMetadata({ title: "관심 지역 월간 부동산 리포트", description: "서울 25개 구의 한 달 실거래, 가격대, 거래량, 청약을 실제 자료로 정리한 집노트 지역 보고서입니다.", path: "/monthly" });
export default async function MonthlyLibrary() {
  const reports = await Promise.all(monthlyRegions.map((region) => monthlyReport(latestMonthlyEdition.month, region.code)));
  return <>
    <DeskHeader active="/monthly" />
    <main id="main-content" className="monthly-library">
      <header className="monthly-library-head"><p className="monthly-overline">ZIPNOTE MONTHLY RESEARCH</p><h1>관심 지역의 한 달을,<br />한 권으로.</h1><p>실거래와 가격대, 거래량과 청약을<br className="monthly-mobile-break" /> 차분하게 정리한 지역 보고서.</p><div><Link href="/pro#access" className="monthly-cta">관심 지역 정하고 1개월 무료 체험 →</Link><Link href="/monthly/2026-12/11440">마포구 보고서 읽기 ↗</Link></div></header>
      <section className="monthly-library-edition" aria-labelledby="monthly-edition-title"><div><p className="monthly-overline">2026.12 EDITION</p><h2 id="monthly-edition-title">12월의 지역 리포트</h2></div><p>발행 2026.12.07 · 2026년 11월 계약분<br />서울 25개 구 · 공개 시범 발행</p></section>
      <div className="monthly-region-list">{reports.map((report) => report && <Link href={`/monthly/${report.month}/${report.region}`} key={report.region} className="monthly-region-card"><span>SEOUL / {report.region}</span><h3>{report.name}<b aria-hidden="true">↗</b></h3><p>일반 매매 <strong>{report.current.count.toLocaleString("ko-KR")}건</strong></p><small>84㎡대 {report.current.bandCount}건 · {report.current.bandMedian === null ? "중앙값 없음" : money(report.current.bandMedian)}</small><footer>실거래 · 가격대 · 거래량 · 청약</footer></Link>)}</div>
      <aside className="monthly-library-note"><h2>한 달을 읽는 기준</h2><p>발행월과 계약월을 구분합니다. 12월호는 11월 1~30일 계약을 12월 7일 확인한 자료로 작성했습니다. 최근 계약은 신고가 더 들어올 수 있어 수치와 확인일을 함께 담습니다.</p><p>현재 서울 25개 구의 공개 시범 보고서를 제공합니다. 가입할 때 고른 관심 지역은 계정에 저장됩니다. 정기 이메일 전달은 준비 중이며, 현재 보고서는 이 페이지에서 읽고 PDF로 받을 수 있습니다.</p></aside>
    </main><DeskFoot />
  </>;
}
