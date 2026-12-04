"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { emailSchema, applicationOrigin } from "@/lib/validation";
import type { ActionResult } from "@/lib/domain";

export async function requestSignIn(email: string): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { success: false, message: "올바른 이메일 주소를 입력해 주세요." };
  if (!isSupabaseConfigured()) return { success: false, message: "로그인 연결을 준비하고 있어요. 먼저 샘플 리포트를 둘러보세요." };

  let origin: string;
  try { origin = applicationOrigin(process.env.APP_URL, process.env.NODE_ENV === "production"); }
  catch { return { success: false, message: "로그인 연결을 준비하고 있어요. 잠시 후 다시 시도해 주세요." }; }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data,
      options: { emailRedirectTo: `${origin}/auth/callback`, shouldCreateUser: true },
    });
    if (error) {
      return { success: false, message: error.status === 429 ? "요청이 많아요. 잠시 후 다시 시도해 주세요." : "로그인 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요." };
    }
    return { success: true, message: "로그인 링크를 보냈어요. 이 브라우저에서 이메일의 링크를 열어 주세요." };
  } catch {
    return { success: false, message: "연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요." };
  }
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) throw new Error("로그아웃하지 못했어요. 다시 시도해 주세요.");
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
