import { pageMetadata } from "@/lib/seo";
import { Workspace, type WorkspaceView } from "@/components/workspace";
import { demoWorkspace } from "@/lib/demo-data";

export const metadata = pageMetadata({
  title: "샘플 브리핑 둘러보기",
  description: "가상 단지·가격·사건을 사용한 집노트 회원 브리핑 샘플 화면입니다. 실제 계약이나 투자 판단 자료가 아닙니다.",
  path: "/demo",
  index: false,
});

export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; report?: string }>;
}) {
  const params = await searchParams;
  const view: WorkspaceView = ["watchlist", "reports", "settings"].includes(
    params.view || "",
  )
    ? (params.view as WorkspaceView)
    : "dashboard";
  return (
    <Workspace
      initialData={demoWorkspace}
      view={view}
      reportSlug={params.report}
    />
  );
}
