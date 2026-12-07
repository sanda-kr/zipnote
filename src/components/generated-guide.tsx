"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { evidenceSchema, guideDocumentSchema, type GuideDocument, type GuideEvidence } from "@/lib/guide/schema";
import "./generated-guide.css";

type Report = { document: GuideDocument; evidence: GuideEvidence[]; checked: string; createdAt: string };
export function GeneratedGuide({ id }: { id: string }) {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    fetch(`/api/pro/guide/${encodeURIComponent(id)}`, { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw Error(result.error ?? "보고서를 열지 못했습니다.");
      const payload = result.payload;
      const data = { document: guideDocumentSchema.parse(payload.document), evidence: evidenceSchema.array().parse(payload.evidence), checked: String(payload.checked), createdAt: String(payload.createdAt) };
      if (alive) setReport(data);
    }).catch((cause) => { if (alive) setError(cause.message); });
    return () => { alive = false; };
  }, [id]);
  if (error) return <section className="generated-guide-status"><h1>보고서를 열 수 없습니다</h1><p role="alert">{error}</p><Link href="/pro#access">내 구독 확인 →</Link></section>;
  if (!report) return <section className="generated-guide-status" role="status">내 보고서를 불러오고 있습니다.</section>;
  const { document: d, evidence } = report;
  const cites = (ids: string[]) => <span className="generated-guide-citations">{ids.map((sourceId) => { const source = evidence.find((item) => item.id === sourceId); return source ? <a key={sourceId} href={source.url} target="_blank" rel="noreferrer">[{sourceId}]</a> : null; })}</span>;
  return <article className="generated-guide">
    <div className="generated-guide-actions"><Link href="/guide">← 내 가이드</Link><button onClick={() => window.print()}><Printer size={15} aria-hidden /> 인쇄·PDF 저장</button></div>
    <header><span>ZIPNOTE / AI RESEARCH GUIDE</span><p>{report.checked} 조사 · AI 작성</p><h1>{d.title}</h1><div>{d.regions.map((region) => <b key={region.code}>{region.name}</b>)}</div><p className="generated-guide-deck">{d.summary}</p></header>
    <section><p className="generated-guide-kicker">EXECUTIVE SUMMARY</p><h2>먼저 읽을 핵심</h2><ol>{d.keyFindings.map((finding, i) => <li key={i}>{finding.text} {cites(finding.sourceIds)}</li>)}</ol></section>
    {d.regions.map((region, index) => <section key={region.code}><p className="generated-guide-kicker">0{index + 1} / REGION IN FOCUS</p><h2>{region.name}</h2><p>{region.overview}</p><h3>공식 자료에서 확인한 정비사업</h3>{region.developments.map((development, i) => <div className="generated-guide-fact" key={i}><span>확인된 사실 · {development.stage}</span><h4>{development.name}</h4><p>{development.fact} {cites(development.sourceIds)}</p><p><b>다음 확인</b> {development.nextCheck}</p></div>)}<h3>최근 뉴스와 해석</h3>{region.news.map((news,i)=><div className="generated-guide-fact" key={i}><h4>{news.title}</h4><p><b>보도 내용</b> {news.fact} {cites(news.sourceIds)}</p><p><b>AI 해석</b> {news.interpretation}</p></div>)}<div className="generated-guide-sides"><div><h3>관심을 가질 이유</h3><ul>{region.strengths.map((text)=><li key={text}>{text}</li>)}</ul></div><div><h3>확인해야 할 한계</h3><ul>{region.limitations.map((text)=><li key={text}>{text}</li>)}</ul></div></div></section>)}
    <section><p className="generated-guide-kicker">COMPARISON</p><h2>지역을 나란히 보면</h2>{d.comparison.map((row,i)=><div className="generated-guide-comparison" key={i}><h3>{row.topic} <small>{row.kind === "fact" ? "사실 비교" : "AI 분석"}</small></h3>{row.notes.map((note)=><p key={note.code}><b>{d.regions.find((region)=>region.code === note.code)?.name}</b> {note.text}</p>)}{cites(row.sourceIds)}</div>)}</section>
    <section><p className="generated-guide-kicker">SCENARIOS, NOT CERTAINTIES</p><h2>앞으로 확인할 세 가지 흐름</h2>{d.scenarios.map((scenario)=><div key={scenario.name} className="generated-guide-fact"><h3>{scenario.name} 시나리오</h3><ul>{scenario.conditions.map((text)=><li key={text}>{text}</li>)}</ul><p>{scenario.interpretation}</p><p><b>불확실성</b> {scenario.uncertainty}</p></div>)}</section>
    <section><p className="generated-guide-kicker">NEXT STEPS</p><h2>결정하기 전에 확인할 일</h2><ol>{d.nextSteps.map((text)=><li key={text}>{text}</li>)}</ol><h3>이 보고서의 범위와 한계</h3><ul>{d.limitations.map((text)=><li key={text}>{text}</li>)}</ul><p>자료가 확인된 시점의 리서치입니다. AI 해석과 시나리오는 향후 가격·사업 진행을 보장하지 않으며, 실제 계약 전에는 해당 기관과 현장에서 최신 내용을 확인해야 합니다.</p></section>
    <section className="generated-guide-sources"><p className="generated-guide-kicker">SOURCES & METHODOLOGY</p><h2>출처와 기준일</h2>{evidence.map((source)=><p key={source.id}><b>[{source.id}] {source.kind === "official" ? "공식 자료" : source.kind === "news" ? "뉴스" : "실거래 집계"}</b><a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a><small>게시·갱신 {source.published ?? "원문에 명확한 날짜 없음"} · 확인 {source.checked}</small></p>)}</section>
  </article>;
}
