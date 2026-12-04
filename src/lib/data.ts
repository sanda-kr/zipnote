import "server-only";

import { cache } from "react";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { safeSourceUrl } from "@/lib/validation";
import type { ComplexRow, EventRow, ReportRow, WatchlistItemRow } from "@/lib/database.types";
import type { Briefing, Complex, Report, WorkspaceData } from "@/lib/domain";

const reportBodySchema = z.object({
  periodLabel: z.string().max(120).optional(),
  readingMinutes: z.number().int().min(1).max(120).optional(),
  sections: z.array(z.object({ heading: z.string().max(240), content: z.string().max(30_000), sourceUrl: z.string().optional() })).max(30),
});

function complexModel(row: ComplexRow, regions: Map<string, string>, watch?: WatchlistItemRow): Complex {
  return {
    id: row.id, name: row.name, district: regions.get(row.region_code) ?? row.region_code,
    regionCode: row.region_code, address: row.address, areaLabel: row.area_label,
    builtYear: row.built_year, households: row.households, isSample: row.is_sample,
    ...(watch ? { watchlistId: watch.id, kind: watch.kind, note: watch.note } : {}),
  };
}

function briefingModel(row: EventRow, regions: Map<string, string>, sourceNames: Map<string, string>): Briefing {
  const sourceUrl = safeSourceUrl(row.source_url);
  return {
    id: row.id, title: row.title, summary: row.summary, impact: row.impact,
    verificationNote: row.verification_note, category: row.category,
    sourceName: (row.source_id && sourceNames.get(row.source_id)) || (sourceUrl ? new URL(sourceUrl).hostname : "원문 확인 중"),
    sourceUrl, publishedAt: row.source_published_at, firstSeenAt: row.first_seen_at,
    contractDate: row.contract_date, complexId: row.complex_id,
    district: row.region_code ? regions.get(row.region_code) ?? row.region_code : "전국",
    isSample: row.is_sample, status: row.status,
  };
}

function reportModel(row: ReportRow): Report {
  const parsed = reportBodySchema.safeParse(Array.isArray(row.body) ? { sections: row.body } : row.body);
  const body = parsed.success ? parsed.data : null;
  return {
    id: row.id, slug: row.slug, title: row.title, summary: row.summary,
    periodLabel: body?.periodLabel ?? (row.published_at ? new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Seoul" }).format(new Date(row.published_at)) : "발행일 확인 중"),
    publishedAt: row.published_at, readingMinutes: body?.readingMinutes ?? 3,
    sections: body?.sections.map((section) => ({
      heading: section.heading, content: section.content,
      ...(safeSourceUrl(section.sourceUrl) ? { sourceUrl: safeSourceUrl(section.sourceUrl)! } : {}),
    })) ?? [{ heading: "리포트 본문 확인 중", content: "본문 형식을 확인하고 있어요. 잠시 후 다시 확인해 주세요." }],
    isSample: row.is_sample,
  };
}

/** Detail links remain readable after a report leaves the recent-report list. */
export const getReportBySlug = cache(async (slug: string): Promise<Report | null> => {
  await requireUser();
  if (slug.length > 160 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.from("reports").select("*")
    .eq("slug", slug).eq("is_sample", false).eq("status", "published")
    .lte("published_at", new Date().toISOString()).maybeSingle();
  // RLS hides private reports owned by other users. Only an absent visible row
  // is a 404; transport/database errors must reach the retryable error boundary.
  if (error) throw new Error("리포트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
  return data ? reportModel(data) : null;
});

/** Request-scoped data only. Errors never replace live data with demo fixtures. */
export const getWorkspaceData = cache(async (): Promise<WorkspaceData> => {
  const user = await requireUser();
  const base: WorkspaceData = {
    mode: "live", user: { email: user.email ?? "", displayName: "집노트 회원" },
    profile: { purpose: "move", notificationFrequency: "weekly", importantAlerts: true },
    watchlist: [], catalog: [], briefings: [], reports: [],
    subscription: { plan: "free", status: "free", renewalDate: null },
    dataStatus: { lastChecked: null, status: "pending", message: "관심 단지를 추가하면 발행된 변화를 모아 드려요." },
  };
  try {
    const supabase = await createClient();
    const [profile, watched, catalog, regions, reports, subscription] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("watchlist_items").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("complexes").select("*").eq("is_sample", false).order("name").limit(250),
      supabase.from("regions").select("*").order("name"),
      supabase.from("reports").select("*").eq("is_sample", false).eq("status", "published").lte("published_at", new Date().toISOString()).order("published_at", { ascending: false }).limit(50),
      supabase.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle(),
    ]);
    const failed = [profile, watched, catalog, regions, reports, subscription].find((result) => result.error);
    if (failed?.error || !profile.data) throw new Error("Workspace data is unavailable.");

    const regionMap = new Map((regions.data ?? []).map((region) => [region.code, region.name]));
    base.user!.displayName = profile.data.display_name || "집노트 회원";
    base.profile = { purpose: profile.data.purpose, notificationFrequency: profile.data.notification_frequency, importantAlerts: profile.data.important_alerts };
    base.catalog = (catalog.data ?? []).map((complex) => complexModel(complex, regionMap));
    base.reports = (reports.data ?? []).map(reportModel);
    if (subscription.data) base.subscription = { plan: subscription.data.plan, status: subscription.data.status, renewalDate: subscription.data.current_period_end };

    const watchRows = watched.data ?? [];
    if (watchRows.length > 0) {
      // Fetch explicitly so a saved complex beyond the catalog page is not lost.
      const ids = watchRows.map((watch) => watch.complex_id);
      const selected = await supabase.from("complexes").select("*").in("id", ids).eq("is_sample", false);
      if (selected.error) throw new Error("Watchlist catalog is unavailable.");
      const byId = new Map((selected.data ?? []).map((complex) => [complex.id, complex]));
      base.watchlist = watchRows.flatMap((watch) => {
        const row = byId.get(watch.complex_id);
        return row ? [complexModel(row, regionMap, watch)] : [];
      });
      const regionCodes = [...new Set(base.watchlist.map((complex) => complex.regionCode))];
      const activeIds = base.watchlist.map((complex) => complex.id);
      if (activeIds.length > 0) {
        // Inputs originate in UUID / five-digit DB columns, never raw user text.
        const relevance = [
          `complex_id.in.(${activeIds.join(",")})`,
          `and(complex_id.is.null,region_code.in.(${regionCodes.join(",")}))`,
          "and(complex_id.is.null,region_code.is.null)",
        ].join(",");
        const events = await supabase.from("events").select("*").eq("is_sample", false)
          .in("status", ["published", "corrected"]).lte("published_at", new Date().toISOString())
          .or(relevance).order("first_seen_at", { ascending: false }).limit(100);
        if (events.error) throw new Error("Briefings are unavailable.");
        const sourceIds = [...new Set((events.data ?? []).flatMap((event) => event.source_id ? [event.source_id] : []))];
        const sourceNames = new Map<string, string>();
        if (sourceIds.length) {
          const sources = await supabase.from("sources").select("id,name").in("id", sourceIds);
          if (sources.error) throw new Error("Source metadata is unavailable.");
          for (const source of sources.data ?? []) sourceNames.set(source.id, source.name);
        }
        base.briefings = (events.data ?? []).map((event) => briefingModel(event, regionMap, sourceNames));
      }
    }
    // No ingest status is exposed to end users. An empty feed therefore never
    // promises that all sources were successfully checked or nothing changed.
    base.dataStatus = base.briefings.length ? {
      lastChecked: base.briefings[0].firstSeenAt,
      status: "ready", message: "발행된 자료를 기준으로 정리했어요. 실제 계약일과 공개 시점은 다를 수 있어요.",
    } : {
      lastChecked: null, status: "pending",
      message: base.watchlist.length ? "아직 발행된 변화가 없어요. 자료 수집과 검수를 준비하고 있어요." : "관심 단지를 추가하면 발행된 변화를 모아 드려요.",
    };
    return base;
  } catch {
    return { ...base, briefings: [], dataStatus: { lastChecked: null, status: "error", message: "정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." }, error: "정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
});
