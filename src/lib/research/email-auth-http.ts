import "server-only";
import { NextRequest, NextResponse } from "next/server";
import type { CustomerSession } from "./customer";
import { CUSTOMER_COOKIE, TrialError } from "./trial-policy";

export function authJson(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie", "Referrer-Policy": "no-referrer" } });
}
export function authSessionCookie(response: NextResponse, request: NextRequest, session?: CustomerSession) {
  if (session) response.cookies.set(CUSTOMER_COOKIE, session.refreshToken, {
    httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "strict", path: "/api/pro", maxAge: 365 * 86400,
  });
  return response;
}
export async function authBody(request: NextRequest) {
  if (!new Set([request.nextUrl.origin, request.nextUrl.protocol + "//" + request.headers.get("host")]).has(request.headers.get("origin") ?? "") || !request.headers.get("content-type")?.startsWith("application/json"))
    throw new TrialError("요청 출처를 확인해 주세요.", 403);
  const text = await request.text();
  if (text.length > 4096) throw new TrialError("요청이 너무 깁니다.", 413);
  try {
    const input: unknown = JSON.parse(text);
    if (!input || typeof input !== "object" || Array.isArray(input)) throw Error();
    return input as Record<string, unknown>;
  } catch { throw new TrialError("요청 형식을 확인해 주세요."); }
}
export function authError(error: unknown, request: NextRequest, session?: CustomerSession) {
  const status = error instanceof TrialError ? error.status : 503;
  const response = authJson({ error: error instanceof TrialError ? error.message : "인증 요청을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요." }, status);
  if (status === 429) response.headers.set("Retry-After", "60");
  return authSessionCookie(response, request, session);
}
