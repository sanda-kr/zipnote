import { NextRequest, NextResponse } from "next/server";
import { CUSTOMER_COOKIE, TrialError } from "@/lib/research/trial-policy";
import { customerSession, type CustomerSession } from "@/lib/research/customer";
import { getAdminLedger } from "@/lib/guide/admin-ledger";
import { getOwnedGuide } from "@/lib/guide/credit-ledger";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[a-f0-9]{64}$/.test(id)) return NextResponse.json({ error: "보고서를 찾을 수 없습니다." }, { status: 404, headers });
  let session: CustomerSession | undefined;
  const respond = (body: unknown, status = 200) => {
    const response = NextResponse.json(body, { status, headers });
    if (session) response.cookies.set(CUSTOMER_COOKIE, session.refreshToken, { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "strict", path: "/api/pro", maxAge: 365 * 86400 });
    return response;
  };
  try {
    session = await customerSession(request.cookies.get(CUSTOMER_COOKIE)?.value);
    const store = getAdminLedger();
    if (!store) return respond({ error: "보고서 보관함에 연결하지 못했습니다. 잠시 후 다시 확인해 주세요." }, 503);
    const report = await getOwnedGuide(store, session.uid, id);
    if (!report) return respond({ error: "보고서를 찾을 수 없습니다." }, 404);
    return respond({ id: report.id, completedAt: report.completedAt, payload: report.payload });
  } catch (error) {
    return respond({ error: error instanceof TrialError ? error.message : "보고서를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요." }, error instanceof TrialError ? error.status : 503);
  }
}
