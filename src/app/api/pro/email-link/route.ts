import { NextRequest } from "next/server";
import { customer, customerSession, type CustomerSession } from "@/lib/research/customer";
import { sendCustomerEmailLink } from "@/lib/research/email-auth";
import { authBody, authError, authJson, authSessionCookie } from "@/lib/research/email-auth-http";
import { CUSTOMER_COOKIE, TrialError } from "@/lib/research/trial-policy";

export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  let session: CustomerSession | undefined;
  try {
    await authBody(request);
    session = await customerSession(request.cookies.get(CUSTOMER_COOKIE)?.value);
    const registered = await customer(session);
    if (!registered) throw new TrialError("먼저 이메일과 관심 지역을 등록해 주세요.", 409);
    const result = await sendCustomerEmailLink(session, registered.email);
    return authSessionCookie(authJson(result), request, session);
  } catch (error) { return authError(error, request, session); }
}
