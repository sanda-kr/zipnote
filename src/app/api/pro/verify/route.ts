import { NextRequest } from "next/server";
import { customer, customerIdentity, customerSession, markCustomerVerified, type CustomerSession } from "@/lib/research/customer";
import { completeCustomerEmailLink } from "@/lib/research/email-auth";
import { emailLinkInput } from "@/lib/research/email-auth-policy";
import { authBody, authError, authJson, authSessionCookie } from "@/lib/research/email-auth-http";
import { CUSTOMER_COOKIE, TrialError } from "@/lib/research/trial-policy";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  let session: CustomerSession | undefined;
  try {
    const token = request.cookies.get(CUSTOMER_COOKIE)?.value;
    if (!token) return authJson({ verified: false, email: null, requiresRegistration: true });
    session = await customerSession(token);
    const [identity, registered] = await Promise.all([customerIdentity(session), customer(session)]);
    return authSessionCookie(authJson({ verified: !!registered && identity.emailVerified && identity.email === registered.email, email: registered?.email ?? null, requiresRegistration: !registered }), request, session);
  } catch (error) { return authError(error, request, session); }
}
export async function POST(request: NextRequest) {
  let session: CustomerSession | undefined;
  try {
    const body = await authBody(request);
    session = await customerSession(request.cookies.get(CUSTOMER_COOKIE)?.value);
    const registered = await customer(session);
    if (!registered) throw new TrialError("신청한 브라우저에서 인증 링크를 열어 주세요. 기존 이메일 등록이 필요합니다.", 409);
    const { email, oobCode } = emailLinkInput(body, registered.email);
    session = await completeCustomerEmailLink(session, email, oobCode);
    const stored = await markCustomerVerified(session, email);
    if (!stored?.emailVerified) throw new TrialError("이메일은 확인했지만 등록 정보 반영을 마치지 못했습니다. 잠시 후 다시 확인해 주세요.", 503);
    return authSessionCookie(authJson({ verified: true, email: stored.email }), request, session);
  } catch (error) { return authError(error, request, session); }
}
