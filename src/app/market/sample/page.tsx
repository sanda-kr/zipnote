import { DeskHeader, DeskFoot } from "@/components/property-desk";
import type { Metadata } from "next";
import { MarketHeader, MarketReport } from "@/components/market-report";
import sample from "@/lib/market/sample.json";

export const metadata: Metadata = {
  title: "마포구 2026년 11월 실거래 샘플 리포트",
  description: "서울시 공개 자료로 만든 마포구 아파트 월간 리포트와 PDF입니다.",
};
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
