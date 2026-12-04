import type { Metadata } from "next";
import { Workspace } from "@/components/workspace";
import { getWorkspaceData } from "@/lib/data";

export const metadata: Metadata = { title: "관심 단지" };
export default async function WatchlistPage() {
  return <Workspace initialData={await getWorkspaceData()} view="watchlist" />;
}
