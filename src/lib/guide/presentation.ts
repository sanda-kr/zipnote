import { z } from "zod";
import type { GuideEvidence } from "./schema";

const count = z.number().int().nonnegative();
const amount = z.number().nonnegative().nullable();
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const periodSchema = z.object({
  month, count, bandCount: count, bandMedian: amount,
  completePeriod: z.boolean(), available: z.boolean(),
}).refine((value) => value.bandCount <= value.count, "면적대 표본이 전체보다 많을 수 없습니다.");
const metricRegionSchema = z.object({
  code: z.string(), name: z.string(), checked: z.string(), sourceId: z.string(),
  current: periodSchema, previous: periodSchema,
  largestComplex: z.object({ name: z.string(), dong: z.string(), count }).nullable(),
}).refine((value) => !value.largestComplex || value.largestComplex.count <= value.current.count, "단지 건수가 전체보다 많을 수 없습니다.");

/** Written by the server from published monthly data, never from model output. */
export const guideMetricsSchema = z.object({
  origin: z.literal("published-monthly-snapshot"),
  edition: month,
  regions: z.array(metricRegionSchema).min(2).max(3),
}).refine((value) => new Set(value.regions.map((region) => region.code)).size === value.regions.length, "지역 중복")
  .refine((value) => value.regions.every((region) => region.current.month === value.regions[0].current.month && region.previous.month === value.regions[0].previous.month), "비교 지역의 계약 기간이 같아야 합니다.");
export type GuideMetrics = z.infer<typeof guideMetricsSchema>;

const snapshotPeriodSchema = z.object({
  month, count, bandCount: count, bandMedian: amount,
  coverage: z.object({ completePeriod: z.boolean() }),
  source: z.unknown().nullable(),
  complexes: z.array(z.object({ name: z.string(), dong: z.string(), count })),
});
const snapshotSchema = z.object({
  code: z.string(), name: z.string(), month, checked: z.string(),
  current: snapshotPeriodSchema, previous: snapshotPeriodSchema,
});
export type GuideSnapshot = z.infer<typeof snapshotSchema>;

export function buildGuideMetrics(reports: GuideSnapshot[]): GuideMetrics {
  const edition = reports[0]?.month;
  if (!edition || reports.some((report) => report.month !== edition)) throw Error("GUIDE_METRICS_EDITION_MISMATCH");
  return guideMetricsSchema.parse({
    origin: "published-monthly-snapshot", edition,
    regions: reports.map((report, index) => {
      const period = (stats: GuideSnapshot["current"]) => ({
        month: stats.month, count: stats.count, bandCount: stats.bandCount, bandMedian: stats.bandMedian,
        completePeriod: stats.coverage.completePeriod, available: stats.source != null,
      });
      return {
        code: report.code, name: report.name, checked: report.checked, sourceId: `D${index + 1}`,
        current: period(report.current), previous: period(report.previous),
        largestComplex: [...report.current.complexes].sort((a, b) => b.count - a.count)[0] ?? null,
      };
    }),
  });
}

/** Compatibility for old version-1 payloads: only server-authored D evidence is accepted. */
export function restoreGuideMetrics(evidence: GuideEvidence[], regionCodes: string[]): GuideMetrics | null {
  try {
    const snapshots = regionCodes.map((code) => {
      const source = evidence.find((item) => item.kind === "data" && /^D\d+$/.test(item.id) && item.region === code);
      if (!source) throw Error("GUIDE_METRICS_MISSING");
      const snapshot = snapshotSchema.parse(JSON.parse(source.excerpt));
      if (snapshot.code !== code) throw Error("GUIDE_METRICS_REGION_MISMATCH");
      return { snapshot, sourceId: source.id };
    });
    const metrics = buildGuideMetrics(snapshots.map((entry) => entry.snapshot));
    metrics.regions.forEach((region, index) => { region.sourceId = snapshots[index].sourceId; });
    return metrics;
  } catch {
    return null;
  }
}

export function readGuideMetrics(payload: unknown, evidence: GuideEvidence[], regionCodes: string[]): GuideMetrics | null {
  const parsed = guideMetricsSchema.safeParse(payload);
  if (parsed.success && parsed.data.regions.map((region) => region.code).sort().join(",") === [...regionCodes].sort().join(",") && parsed.data.regions.every((region) => evidence.some((source) => source.id === region.sourceId && source.kind === "data" && source.region === region.code))) return parsed.data;
  return restoreGuideMetrics(evidence, regionCodes);
}

export function comparablePeriod(region: GuideMetrics["regions"][number]) {
  return region.current.available && region.previous.available && region.current.completePeriod && region.previous.completePeriod;
}
export function largestComplexShare(region: GuideMetrics["regions"][number]) {
  return region.current.available && region.current.count > 0 && region.largestComplex ? region.largestComplex.count / region.current.count * 100 : null;
}
