import type { Metadata } from "next";
import { Workspace, type WorkspaceView } from "@/components/workspace";
import { demoWorkspace } from "@/lib/demo-data";

export const metadata: Metadata = {
  title: "집노트 둘러보기",
  robots: { index: false, follow: false },
};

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
