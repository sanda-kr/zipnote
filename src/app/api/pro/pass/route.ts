import { NextRequest, NextResponse } from "next/server";
import { access, cookieName, customerAccess, free, setInterest, start, validPass } from "@/lib/research/pass";
import { ACCOUNT_COOKIE, LOGIN_REQUEST_COOKIE } from "@/lib/research/returning-login-policy";
import {
  customer,
  customerSession,
  deleteCustomer,
  saveCustomer,
  setMarketing,
  type CustomerSession,
} from "@/lib/research/customer";
import { CUSTOMER_COOKIE, enrollment, TrialError } from "@/lib/research/trial-policy";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const json = (value: unknown, status = 200) => NextResponse.json(value, {
  status,
  headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
});

function withSession(response: NextResponse, request: NextRequest, session?: CustomerSession) {
  if (session) response.cookies.set(CUSTOMER_COOKIE, session.refreshToken, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "strict",
    path: "/api/pro",
    maxAge: 365 * 86400,
  });
  return response;
}

function withPass(response: NextResponse, request: NextRequest, pass: string) {
  response.cookies.set(cookieName, pass, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: 365 * 86400,
  });
  return response;
}

export async function GET(request: NextRequest) {
  let session: CustomerSession | undefined;
  try {
    const state = await access(request.cookies.get(cookieName)?.value, true);
    const token = request.cookies.get(CUSTOMER_COOKIE)?.value;
    if (!token) return json({ ...state, customer: null, customerSession: false });
    try {
      session = await customerSession(token);
      const current = validPass(request.cookies.get(cookieName)?.value) ? state : await customerAccess(session);
      return withSession(json({ ...current, customer: await customer(session), customerSession: true }), request, session);
    } catch (error) {
      return withSession(json({
        ...state,
        customer: null,
        customerSession: true,
        customerError: error instanceof TrialError ? error.message : "등록 정보를 읽지 못했습니다. 잠시 후 다시 확인해 주세요.",
      }), request, session);
    }
  } catch {
    return json({ error: "이용권 상태를 다시 확인해 주세요." }, 503);
  }
}

export async function POST(request: NextRequest) {
  if (
    !new Set([request.nextUrl.origin, request.nextUrl.protocol + "//" + request.headers.get("host")]).has(request.headers.get("origin") ?? "") ||
    !request.headers.get("content-type")?.startsWith("application/json")
  ) return json({ error: "요청 출처를 확인해 주세요." }, 403);

  let session: CustomerSession | undefined;
  try {
    const raw = await request.text();
    if (raw.length > 6500) return json({ error: "입력이 너무 깁니다." }, 413);
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "요청 형식을 확인해 주세요." }, 400);
    }
    const saved = request.cookies.get(cookieName)?.value;
    if (body.action === "leave") {
      const response = json({ ...free, customer: null, customerSession: false, customerError: null });
      response.cookies.delete(cookieName);
      response.cookies.set(CUSTOMER_COOKIE, "", { path: "/api/pro", maxAge: 0 });
      response.cookies.set(ACCOUNT_COOKIE, "", { path: "/", maxAge: 0 });
      response.cookies.set(LOGIN_REQUEST_COOKIE, "", { path: "/api/pro/login", maxAge: 0 });
      return response;
    }
    if (body.action === "interest" && validPass(saved) && typeof body.enabled === "boolean")
      return json(await setInterest(saved, body.enabled));
    if (body.action === "restore") {
      if (!validPass(body.pass)) return json({ error: "복구코드를 확인해 주세요." }, 400);
      const state = await access(body.pass, true);
      if (state.plan === "free") return json({ error: "등록된 이용권을 찾지 못했습니다." }, 404);
      const response = withPass(json(state), request, body.pass);
      response.cookies.set(ACCOUNT_COOKIE, "", { path: "/", maxAge: 0 });
      return response;
    }
    if (["start", "profile", "marketing", "delete-customer"].includes(String(body.action))) {
      const input = body.action === "start" || body.action === "profile" ? enrollment(body) : null;
      if (body.action === "start" && !validPass(body.pass))
        return json({ error: "복구코드를 확인해 주세요." }, 400);
      const token = request.cookies.get(CUSTOMER_COOKIE)?.value ?? (input ? body.refreshToken : undefined);
      session = await customerSession(token);
      if (body.action === "start" && input && validPass(body.pass)) {
        const state = await start(body.pass, session, input);
        const stored = await customer(session);
        if (state.plan === "free" || !stored) throw new TrialError("이메일 등록과 체험 발급을 완료하지 못했습니다. 다시 시도해 주세요.", 503);
        return withSession(withPass(json({ ...state, customer: stored, customerSession: true, customerError: null }), request, body.pass), request, session);
      }
      if (body.action === "profile" && input) {
        const stored = await saveCustomer(session, input);
        return withSession(json({ ...(validPass(saved) ? await access(saved, true) : await customerAccess(session)), customer: stored, customerSession: true, customerError: null }), request, session);
      }
      if (body.action === "marketing" && typeof body.enabled === "boolean") {
        const stored = await setMarketing(session, body.enabled);
        return withSession(json({ ...(validPass(saved) ? await access(saved, true) : await customerAccess(session)), customer: stored, customerSession: true, customerError: null }), request, session);
      }
      if (body.action === "delete-customer") {
        await deleteCustomer(session);
        return withSession(json({ ...(validPass(saved) ? await access(saved, true) : await customerAccess(session)), customer: null, customerSession: true, customerError: null }), request, session);
      }
    }
    return json({ error: "요청 내용을 확인해 주세요." }, 400);
  } catch (error) {
    const response = json({ error: error instanceof TrialError ? error.message : "요청을 완료하지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, error instanceof TrialError ? error.status : 503);
    // Keep a newly issued/rotated identity even when a write fails, so a retry
    // uses the same owner instead of creating another trial or customer record.
    return withSession(response, request, session);
  }
}
