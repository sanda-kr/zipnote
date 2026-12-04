"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { watchlistInputSchema, uuidSchema, preferencesSchema, feedbackSchema } from "@/lib/validation";
import type { ActionResult, WorkspaceData } from "@/lib/domain";

const retry: ActionResult = { success: false, message: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
const loginRequired: ActionResult = { success: false, message: "로그인 후 이용해 주세요." };

async function mutationContext() {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  return !error && data.user && !data.user.is_anonymous ? { supabase, user: data.user } : null;
}

function refreshWorkspace() {
  for (const path of ["/dashboard", "/watchlist", "/reports", "/settings"]) revalidatePath(path);
}

export async function addWatchlist(complexId: string, kind: "owned" | "candidate"): Promise<ActionResult> {
  const parsed = watchlistInputSchema.safeParse({ complexId, kind });
  if (!parsed.success) return { success: false, message: "추가할 단지를 다시 선택해 주세요." };
  try {
    const context = await mutationContext();
    if (!context) return loginRequired;
    const { supabase, user } = context;
    const complex = await supabase.from("complexes").select("id").eq("id", parsed.data.complexId).eq("is_sample", false).maybeSingle();
    if (complex.error) return retry;
    if (!complex.data) return { success: false, message: "현재 등록할 수 없는 단지예요." };
    const { error } = await supabase.from("watchlist_items").insert({ user_id: user.id, complex_id: parsed.data.complexId, kind: parsed.data.kind });
    if (error?.code === "23505") return { success: true, message: "이미 관심 목록에 있는 단지예요." };
    if (error) {
      if (error.message.includes("watchlist_limit")) return { success: false, message: "관심 단지 한도에 도달했어요. 기존 단지를 정리한 후 추가해 주세요." };
      return retry;
    }
    refreshWorkspace();
    return { success: true, message: "관심 단지에 추가했어요." };
  } catch { return retry; }
}

export async function removeWatchlist(watchlistId: string): Promise<ActionResult> {
  if (!uuidSchema.safeParse(watchlistId).success) return { success: false, message: "삭제할 단지를 다시 선택해 주세요." };
  try {
    const context = await mutationContext();
    if (!context) return loginRequired;
    const { data, error } = await context.supabase.from("watchlist_items").delete().eq("id", watchlistId).eq("user_id", context.user.id).select("id");
    if (error) return retry;
    if (!data.length) return { success: false, message: "관심 목록에서 해당 단지를 찾지 못했어요." };
    refreshWorkspace();
    return { success: true, message: "관심 목록에서 삭제했어요." };
  } catch { return retry; }
}

export async function updatePreferences(profile: WorkspaceData["profile"]): Promise<ActionResult> {
  const parsed = preferencesSchema.safeParse(profile);
  if (!parsed.success) return { success: false, message: "알림 설정을 확인해 주세요." };
  try {
    const context = await mutationContext();
    if (!context) return loginRequired;
    const { data, error } = await context.supabase.from("profiles").update({
      purpose: parsed.data.purpose,
      notification_frequency: parsed.data.notificationFrequency,
      important_alerts: parsed.data.importantAlerts,
    }).eq("id", context.user.id).select("id").maybeSingle();
    if (error || !data) return retry;
    refreshWorkspace();
    return { success: true, message: "설정을 저장했어요." };
  } catch { return retry; }
}

export async function saveReportFeedback(reportId: string, helpful: boolean): Promise<ActionResult> {
  const parsed = feedbackSchema.safeParse({ reportId, helpful });
  if (!parsed.success) return { success: false, message: "리포트를 다시 확인해 주세요." };
  try {
    const context = await mutationContext();
    if (!context) return loginRequired;
    const { supabase, user } = context;
    // The report SELECT policy checks publication time and private ownership.
    const report = await supabase.from("reports").select("id").eq("id", parsed.data.reportId).eq("status", "published").eq("is_sample", false).maybeSingle();
    if (report.error || !report.data) return { success: false, message: "의견을 남길 수 없는 리포트예요." };
    const existing = await supabase.from("report_feedback").select("id").eq("user_id", user.id).eq("report_id", parsed.data.reportId).maybeSingle();
    if (existing.error) return retry;
    const update = () => supabase.from("report_feedback").update({ helpful: parsed.data.helpful }).eq("user_id", user.id).eq("report_id", parsed.data.reportId).select("id").maybeSingle();
    if (existing.data) {
      const result = await update();
      if (result.error || !result.data) return retry;
    } else {
      const result = await supabase.from("report_feedback").insert({ user_id: user.id, report_id: parsed.data.reportId, helpful: parsed.data.helpful });
      if (result.error?.code === "23505") {
        const retryUpdate = await update();
        if (retryUpdate.error || !retryUpdate.data) return retry;
      } else if (result.error) return retry;
    }
    revalidatePath("/reports");
    return { success: true, message: "의견을 남겨 주셔서 감사해요." };
  } catch { return retry; }
}
