import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { GeneratedGuide } from "@/components/generated-guide";
import { pageMetadata } from "@/lib/seo";
export const metadata = pageMetadata({title: "내 이사·매수 리서치 가이드", description: "이메일 소유 확인을 마친 고객의 비공개 지역 비교 보고서입니다.", path: "/guide", index: false});
export default async function GuideResultPage({ params }: { params: Promise<{id:string}> }) {
  const { id } = await params;
  return <><DeskHeader active="/guide" /><main id="main-content"><GeneratedGuide id={id} /></main><DeskFoot /></>;
}
