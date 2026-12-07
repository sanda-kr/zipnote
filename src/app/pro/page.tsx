import Link from "next/link";
import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { ProAccess } from "@/components/pro-access";
import { pageMetadata } from "@/lib/seo";
import "../research/research.css";
export const metadata = pageMetadata({
  title: "Pro 이용 안내 · 아파트 세 후보 비교 체험",
  description:
    "집노트 무료 분석과 Pro 7일 체험의 제공 범위를 확인하세요. 서울 아파트 세 후보의 12주 실거래와 내 자금 차이를 비교하며, 체험 후 자동 청구는 없습니다.",
  path: "/pro",
});
export default function Page() {
  return (
    <>
      <DeskHeader active="/pro" />
      <main id="main-content" className="desk-shell research offer">
        <header className="research-title">
          <p className="eyebrow">개인 리포트 이용 안내</p>
          <h1>다음 주에도 볼 집이 있다면</h1>
          <p>
            관심 단지 세 곳의 12주 실거래와 내 자금 차이를 한 장에 모아 보세요.
          </p>
        </header>
        <div className="offer-grid">
          <section className="plan-details">
            <h2>무엇을 비교할 수 있나요?</h2>
            <table>
              <thead>
                <tr>
                  <th>기능</th>
                  <th>무료</th>
                  <th>Pro 체험</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["단지별 실거래와 예산 계산", "1곳", "3곳"],
                  ["후보 나란히 비교", "—", "제공"],
                  ["지난 확인 이후 변화 저장", "—", "제공"],
                  ["내 비교표 인쇄·PDF 저장", "—", "제공"],
                ].map((row) => (
                  <tr key={row[0]}>
                    {row.map((s, i) =>
                      i ? <td key={i}>{s}</td> : <th key={i}>{s}</th>,
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="sample-link">
              <b>노원구 59㎡대 두 곳, 현금 4억 원이라면?</b>
              <p>
                상계대림·불암현대의 실제 계약과 월 상환액을 비교한 공개
                예시입니다.
              </p>
              <a href="/reports/nowon-59-comparison.pdf">
                비교 리포트 PDF 열기 ↗
              </a>
            </div>
            <Link href="/research">단지 한 곳 먼저 분석하기 →</Link>
          </section>
          <ProAccess />
        </div>
      </main>
      <DeskFoot />
    </>
  );
}
