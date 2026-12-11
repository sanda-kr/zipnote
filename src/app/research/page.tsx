import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { ResearchDesk } from "@/components/research-desk";
import { briefing, library, searchGroups } from "@/lib/research/library";
import { districts } from "@/lib/market/seoul";
import { pageMetadata } from "@/lib/seo";
import "./research.css";
import "@/components/report-editorial.css";
import "./report-personal.css";
export const metadata = pageMetadata({
  title: "서울 아파트 실거래가 비교 · 내 집 자금 계획",
  description:
    "관심 있는 서울 아파트와 전용면적을 고르면 최근 12주 실거래, 이전 호 대비 변화와 내 자금 차이를 확인할 수 있습니다.",
  path: "/research",
});
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ district?: string; notice?: string }>;
}) {
  const q = await searchParams;
  const district =
    q.district && Object.hasOwn(districts, q.district) ? q.district : "";
  const { book } = await library();
  const featured =
    book.groups.find(
      (g) => (!district || g.code === district) && g.band === 84,
    ) ?? book.groups[0];
  const notice = q.notice && /^[a-f0-9]{16}$/.test(q.notice) ? q.notice : null;
  const first = await briefing([featured.id], notice);
  return (
    <>
      <DeskHeader active="/research" />
      <main id="main-content" className="desk-shell research report-edition">
        <header className="research-title">
          <p className="eyebrow">서울 아파트 · 개인 리포트</p>
          <h1>내 집 후보 비교</h1>
          <p>
            같은 단지, 같은 면적대는 얼마에 계약됐을까요? 관심 후보를 골라 내
            예산에 대입해 보세요.
          </p>
        </header>
        <ResearchDesk
          first={first}
          options={searchGroups(book.groups, district, "")}
          district={district}
          notice={notice}
        />
      </main>
      <DeskFoot />
    </>
  );
}
