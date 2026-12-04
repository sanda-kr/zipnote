import type { Metadata } from "next";
import { Workspace } from "@/components/workspace";
import { getWorkspaceData } from "@/lib/data";

export const metadata: Metadata = { title: "리포트 보관함" };
export default async function ReportsPage() {
  return <Workspace initialData={await getWorkspaceData()} view="reports" />;
}
