import type { Metadata } from "next";
import { Workspace } from "@/components/workspace";
import { getWorkspaceData } from "@/lib/data";

export const metadata: Metadata = { title: "나의 설정" };
export default async function SettingsPage() {
  return <Workspace initialData={await getWorkspaceData()} view="settings" />;
}
