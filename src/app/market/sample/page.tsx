import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { pageMetadata } from "@/lib/seo";
import { MarketHeader, MarketReport } from "@/components/market-report";
import sample from "@/lib/market/sample.json";

export const metadata = pageMetadata({
  title: "마포구 2026년 11월 아파트 실거래 리포트 · 보관본",
  description: "서울시 실제 공개자료로 만든 마포구 아파트 월간 실거래 리포트와 PDF 보관본입니다. 계약월·원본 확인일과 집계 기준을 함께 확인하세요.",
  path: "/market/sample",
});
export default function Sample() {
  return (
    <>
      <DeskHeader active="/regions" />
      <main id="main-content" className="market-wrap">
        <MarketHeader sample />
        <MarketReport data={sample} sample />
        <nav className="market-actions">
          <a download href="/reports/mapo-2026-11.pdf">
            이 리포트 PDF 내려받기 ↓
          </a>
        </nav>
      </main>
      <DeskFoot />
    </>
  );
}
