import { NextRequest } from "next/server";
import { authBody, authError, authJson, authSessionCookie } from "@/lib/research/email-auth-http";
import { emailLinkInput } from "@/lib/research/email-auth-policy";
import { completeReturningLogin } from "@/lib/research/returning-login";
import { ACCOUNT_COOKIE, LOGIN_REQUEST_COOKIE, LOGIN_SESSION_MS, returningEmail } from "@/lib/research/returning-login-policy";
import { cookieName } from "@/lib/research/pass";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(request: NextRequest) {
  try {
    const body = await authBody(request);
    const { email, oobCode } = emailLinkInput(body, returningEmail(body.email));
    const { session, accountCookie } = await completeReturningLogin(email, oobCode, request.cookies.get(LOGIN_REQUEST_COOKIE)?.value, body.loginProof);
    const response = authSessionCookie(authJson({ authenticated: true, email: session.email }), request, session);
    response.cookies.set(ACCOUNT_COOKIE, accountCookie, {
      httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: LOGIN_SESSION_MS / 1000,
    });
    response.cookies.set(cookieName, "", { path: "/", maxAge: 0 });
    response.cookies.set(LOGIN_REQUEST_COOKIE, "", { path: "/api/pro/login", maxAge: 0 });
    return response;
  } catch (error) { return authError(error, request); }
}
