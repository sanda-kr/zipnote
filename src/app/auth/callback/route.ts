import { NextResponse, type NextRequest } from "next/server";
import { createRouteClient } from "@/lib/supabase/route";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { applicationOrigin, safeRedirectPath } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  let origin: string;
  try { origin = applicationOrigin(process.env.APP_URL, process.env.NODE_ENV === "production"); }
  catch { return new NextResponse("로그인 설정을 확인하고 다시 시도해 주세요.", { status: 503, headers: { "Cache-Control": "private, no-store" } }); }

  const response = NextResponse.redirect(new URL("/login?reason=expired", origin));
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  if (!isSupabaseConfigured()) {
    response.headers.set("Location", new URL("/login?reason=setup", origin).href);
    return response;
  }
  const code = request.nextUrl.searchParams.get("code");
  if (!code || code.length > 4096) return response;
  const supabase = createRouteClient(request, response);
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (!error) {
    response.headers.set("Location", new URL(safeRedirectPath(request.nextUrl.searchParams.get("next")), origin).href);
  }
  return response;
}
