import { z } from "zod";
import { monthlyRegions } from "@/lib/monthly/regions";

export const guideRequestSchema = z.object({
  requestId: z.uuid(),
  regions: z.array(z.string()).min(2).max(3).refine((values) => new Set(values).size === values.length && values.every((code) => monthlyRegions.some((region) => region.code === code)), "서울의 서로 다른 지역 2~3곳을 선택해 주세요."),
  purpose: z.enum(["move", "buy"]),
  horizon: z.enum(["6m", "12m", "24m"]),
}).strict();
export type GuideRequest = z.infer<typeof guideRequestSchema>;

export const evidenceSchema = z.object({
  id: z.string(), region: z.string(), kind: z.enum(["official", "news", "data"]),
  title: z.string().min(1).max(500),
  url: z.url().refine((value) => { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; }),
  excerpt: z.string().max(9000), published: z.string().nullable(), checked: z.string(),
  publisher: z.string().max(240).optional(), dateLabel: z.string().max(300).optional(),
  dateType: z.enum(["published", "updated", "unknown"]).optional(),
  retrieval: z.enum(["search-excerpt", "verified-source", "published-dataset"]).optional(),
});
export type GuideEvidence = z.infer<typeof evidenceSchema>;
const text = z.string().min(1).max(1600);
const citations = z.array(z.string()).min(1).max(8);
export const guideDocumentSchema = z.object({
  title: z.string().min(1).max(120),
  summary: text,
  keyFindings: z.array(z.object({ text, sourceIds: citations,
    title: z.string().min(1).max(100).optional(), evidence: text.optional(), interpretation: text.optional(), action: text.optional(),
  })).min(3).max(6),
  regions: z.array(z.object({
    code: z.string(), name: z.string(), overview: text,
    developments: z.array(z.object({ name: text, stage: text, fact: text, sourceIds: citations, nextCheck: text,
      asOf: z.string().max(200).optional(), change: text.optional(), unconfirmed: z.array(text).max(3).optional(),
      evidenceQuote: z.string().min(1).max(500).optional(),
    })).min(1).max(4),
    news: z.array(z.object({ title: text, fact: text, interpretation: text, sourceIds: citations })).min(1).max(4),
    strengths: z.array(text).min(1).max(4), limitations: z.array(text).min(1).max(4),
  })).min(2).max(3),
  comparison: z.array(z.object({ topic: text, kind: z.enum(["fact", "analysis"]), notes: z.array(z.object({ code: z.string(), text })).min(2).max(3), sourceIds: citations, meaning: text.optional(), nextCheck: text.optional() })).min(3).max(6),
  scenarios: z.array(z.object({ name: z.enum(["기준", "개선", "악화"]), conditions: z.array(text).min(1).max(4), interpretation: text, uncertainty: text,
    signals: z.array(z.object({ signal: text, response: text, sourceIds: citations })).min(1).max(3).optional(),
  })).length(3),
  nextSteps: z.array(text).min(4).max(8),
  nextActions: z.array(z.object({ priority: z.enum(["first", "next", "monitor"]), title: z.string().min(1).max(100), reason: text, check: text, sourceIds: citations })).min(3).max(5).optional(),
  limitations: z.array(text).min(2).max(5),
});
export type GuideDocument = z.infer<typeof guideDocumentSchema>;

/** Sources come from successful search results and fixed published datasets. */
export function validateGuideGrounding(document: GuideDocument, evidence: GuideEvidence[], regionCodes: string[], options: { requireEditorial?: boolean } = {}) {
  const sources = new Map(evidence.map((source) => [source.id, source]));
  const expected = [...regionCodes].sort().join(",");
  if (document.regions.map((region) => region.code).sort().join(",") !== expected) throw new Error("REPORT_REGIONS_INVALID");
  const assertSources = (ids: string[], official = false, region?: string) => {
    if (!ids.length || ids.some((id) => !sources.has(id))) throw new Error("REPORT_SOURCE_INVALID");
    if (region && !ids.some((id) => sources.get(id)?.region === region)) throw new Error("REPORT_REGION_SOURCE_REQUIRED");
    if (official && !ids.some((id) => sources.get(id)?.kind === "official" && sources.get(id)?.region === region)) throw new Error("REPORT_OFFICIAL_SOURCE_REQUIRED");
  };
  document.keyFindings.forEach((finding) => assertSources(finding.sourceIds));
  document.regions.forEach((region) => {
    region.developments.forEach((development) => {
      assertSources(development.sourceIds, true, region.code);
      const unverified = /미확인|확인 불가|확인되지/.test(development.stage);
      if (development.evidenceQuote) {
        const normalized = (value: string) => value.replace(/\s+/g, "").toLowerCase();
        const quoted = normalized(development.evidenceQuote);
        const official = development.sourceIds.map((id) => sources.get(id)!).filter((source) => source.kind === "official" && source.region === region.code);
        if (!official.some((source) => normalized(source.title + " " + source.excerpt).includes(quoted))) throw Error("REPORT_OFFICIAL_QUOTE_INVALID");
        if (options.requireEditorial && !unverified && !quoted.includes(normalized(development.stage))) throw Error("REPORT_STAGE_QUOTE_MISMATCH");
      }
      if (options.requireEditorial && !unverified && !development.evidenceQuote) throw Error("REPORT_OFFICIAL_QUOTE_REQUIRED");
      if (options.requireEditorial && (!development.asOf || !development.change || !development.unconfirmed?.length)) throw Error("REPORT_DEVELOPMENT_CONTEXT_REQUIRED");
    });
    region.news.forEach((news) => assertSources(news.sourceIds, false, region.code));
  });
  document.comparison.forEach((row) => {
    if (row.notes.map((note) => note.code).sort().join(",") !== expected) throw new Error("REPORT_COMPARISON_REGIONS_INVALID");
    assertSources(row.sourceIds);
  });
  document.scenarios.forEach((scenario) => scenario.signals?.forEach((signal) => assertSources(signal.sourceIds)));
  document.nextActions?.forEach((action) => assertSources(action.sourceIds));
  if (options.requireEditorial && (document.keyFindings.length !== 3 || document.keyFindings.some((finding) => !finding.title || !finding.evidence || !finding.interpretation || !finding.action) || !document.nextActions || document.scenarios.some((scenario) => !scenario.signals?.length))) throw Error("REPORT_EDITORIAL_STRUCTURE_REQUIRED");
  if (new Set(document.scenarios.map((scenario) => scenario.name)).size !== 3) throw new Error("REPORT_SCENARIOS_INVALID");
  return document;
}
