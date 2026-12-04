import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Workspace } from "@/components/workspace";
import { getReportBySlug, getWorkspaceData } from "@/lib/data";

export const metadata: Metadata = { title: "리포트 읽기" };
export default async function ReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [data, report] = await Promise.all([
    getWorkspaceData(),
    getReportBySlug(slug),
  ]);
  if (!report) notFound();
  const reports = data.reports.some((item) => item.id === report.id)
    ? data.reports.map((item) => item.id === report.id ? report : item)
    : [report, ...data.reports];
  return <Workspace initialData={{ ...data, reports }} view="reports" reportSlug={slug} />;
}
