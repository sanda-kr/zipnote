import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarketHeader, MarketReport } from "@/components/market-report";
import { latestReport } from "@/lib/market/live";
import { defaultDistrict, districts } from "@/lib/market/seoul";

export const metadata = pageMetadata({
  title: "서울 아파트 월간 실거래 리포트",
  description:
    "서울 25개 자치구의 최근 두 달 아파트 거래와 전용 84㎡대 중앙값을 계약일 기준으로 비교합니다.",
  path: "/market",
});
export default async function Market({
  searchParams,
}: {
  searchParams: Promise<{ district?: string | string[] }>;
}) {
  const code = (await searchParams).district ?? defaultDistrict;
  if (typeof code !== "string" || !Object.hasOwn(districts, code)) notFound();
  let data;
  try {
    data = await latestReport(code);
  } catch {
    data = null;
  }
  return (
    <>
      <DeskHeader active="/regions" />
      <main id="main-content" className="market-wrap">
        <MarketHeader code={code} />
        {data ? (
          <MarketReport data={data} />
        ) : (
          <section role="status" className="market-sheet">
            <h1>자료 확인이 지연되고 있어요.</h1>
            <p>
              서울시 원본을 확인한 뒤 이 지역의 거래를 표시합니다. 잠시 후 다시
              조회해 주세요.
            </p>
          </section>
        )}
        <nav className="market-actions">
          <Link href="/market/sample">마포구 샘플과 PDF 보기 →</Link>
          {data && (
            <a href={"/api/market?district=" + code}>
              이 리포트의 데이터(JSON)
            </a>
          )}
        </nav>
      </main>
      <DeskFoot />
    </>
  );
}
