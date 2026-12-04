import type { Metadata } from "next";
import { Workspace } from "@/components/workspace";
import { getWorkspaceData } from "@/lib/data";

export const metadata: Metadata = { title: "오늘의 브리핑" };
export default async function DashboardPage() {
  return <Workspace initialData={await getWorkspaceData()} />;
}
