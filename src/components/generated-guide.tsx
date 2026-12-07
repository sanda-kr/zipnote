"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { evidenceSchema, guideDocumentSchema, type GuideDocument as GuideData, type GuideEvidence } from "@/lib/guide/schema";
import { readGuideMetrics, type GuideMetrics } from "@/lib/guide/presentation";
import { GuideDocument } from "./guide-document";
import "./generated-guide.css";

type Report = { document: GuideData; evidence: GuideEvidence[]; metrics: GuideMetrics | null; checked: string; createdAt: string };
export function GeneratedGuide({ id }: { id: string }) {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    fetch(`/api/pro/guide/${encodeURIComponent(id)}`, { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw Error(result.error ?? "보고서를 열지 못했습니다.");
      const payload = result.payload;
      const document = guideDocumentSchema.parse(payload.document);
      const evidence = evidenceSchema.array().parse(payload.evidence);
      const data = { document, evidence, metrics: readGuideMetrics(payload.metrics, evidence, document.regions.map((region) => region.code)), checked: String(payload.checked), createdAt: String(payload.createdAt) };
      if (alive) setReport(data);
    }).catch((cause) => { if (alive) setError(cause.message); });
    return () => { alive = false; };
  }, [id]);
  if (error) return <section className="generated-guide-status"><h1>보고서를 열 수 없습니다</h1><p role="alert">{error}</p><Link href="/pro#access">내 구독 확인 →</Link></section>;
  if (!report) return <section className="generated-guide-status" role="status">내 보고서를 불러오고 있습니다.</section>;
  return <GuideDocument document={report.document} evidence={report.evidence} metrics={report.metrics} checked={report.checked}
    tools={<><Link href="/guide">← 내 가이드</Link><button type="button" onClick={() => window.print()}><Printer size={15} aria-hidden /> 인쇄·PDF 저장</button></>} />;
}
