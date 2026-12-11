import { after, NextRequest } from "next/server";
import { authBody, authError, authJson } from "@/lib/research/email-auth-http";
import { deliverReturningLogin, reserveReturningLogin, returningLoginConfigured } from "@/lib/research/returning-login";
import { LOGIN_CHALLENGE_MS, LOGIN_MESSAGE, LOGIN_REQUEST_COOKIE, returningEmail, trustedLoginIp } from "@/lib/research/returning-login-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export function GET() {
  return authJson({ enabled: returningLoginConfigured() });
}
export async function POST(request: NextRequest) {
  try {
    const body = await authBody(request);
    const email = returningEmail(body.email);
    const { nonce, mailProof } = await reserveReturningLogin(email, trustedLoginIp(request.headers, process.env.VERCEL === "1"));
    after(async () => { await deliverReturningLogin(email, nonce, mailProof).catch(() => undefined); });
    const response = authJson({ accepted: true, message: LOGIN_MESSAGE });
    response.cookies.set(LOGIN_REQUEST_COOKIE, nonce, {
      httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "strict", path: "/api/pro/login", maxAge: LOGIN_CHALLENGE_MS / 1000,
    });
    return response;
  } catch (error) { return authError(error, request); }
}
