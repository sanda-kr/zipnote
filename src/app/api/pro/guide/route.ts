import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { CUSTOMER_COOKIE, TrialError } from "@/lib/research/trial-policy";
import { customerIdentity, customerSession, type CustomerSession } from "@/lib/research/customer";
import { ownedTrial } from "@/lib/research/pass";
import { activePaidGuideEntitlement } from "@/lib/billing/firestore";
import { getAdminLedger, guideCreditMaintenanceReady } from "@/lib/guide/admin-ledger";
import { completeGuideCredit, getGuideCreditStatus, GuideCreditError, listOwnedGuides, releaseGuideCredit, reserveGuideCredit, type GuideEntitlement, type GuideReservation } from "@/lib/guide/credit-ledger";
import { generateGuide, guideGenerationEnabled } from "@/lib/guide/generate";
import { guideRequestSchema } from "@/lib/guide/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 240;
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
function availableLedger() {
  try { return getAdminLedger(); } catch { return null; }
}
function withSession(response: NextResponse, request: NextRequest, session?: CustomerSession) {
  if (session) response.cookies.set(CUSTOMER_COOKIE, session.refreshToken, { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "strict", path: "/api/pro", maxAge: 365 * 86400 });
  return response;
}
async function currentGrant(session: CustomerSession): Promise<GuideEntitlement | null> {
  const paid = await activePaidGuideEntitlement(session.uid);
  if (paid) return paid;
  const trial = await ownedTrial(session);
  return trial?.plan === "trial" && trial.started && trial.expiry ? { source: "trial", cycleId: "trial", startsAt: trial.started, endsAt: trial.expiry } : null;
}

export async function GET(request: NextRequest) {
  const store = availableLedger();
  const enabled = guideGenerationEnabled() && store !== null && guideCreditMaintenanceReady();
  const empty = { enabled, authenticated: false, verified: false, creditAvailable: false, reports: [] };
  let session: CustomerSession | undefined;
  const token = request.cookies.get(CUSTOMER_COOKIE)?.value;
  if (!token) return json({ ...empty, message: "이메일과 관심 지역을 등록한 뒤 이메일 소유 확인을 완료해 주세요." });
  try {
    session = await customerSession(token);
    const identity = await customerIdentity(session);
    const reports = store ? (await listOwnedGuides(store, session.uid)).map((report) => ({ id: report.id, title: String((report.payload.document as {title?: string} | undefined)?.title ?? "이사·매수 리서치 가이드"), createdAt: report.completedAt })) : [];
    const grant = await currentGrant(session);
    const status = store && identity.emailVerified && grant ? await getGuideCreditStatus(store, identity, grant) : null;
    return withSession(json({ ...empty, authenticated: true, verified: identity.emailVerified, creditAvailable: enabled && status?.creditAvailable === true, reports, credit: status, message: enabled ? (identity.emailVerified ? "완료한 보고서 1건에 사용권 1개를 사용합니다." : "AI 가이드 이용 전에 이메일 소유 확인이 필요합니다.") : "AI 가이드 자동 생성은 출시 준비 중입니다. 공개 예시와 월간 보고서를 먼저 확인해 주세요." }), request, session);
  } catch (error) {
    return withSession(json({ ...empty, message: error instanceof TrialError || error instanceof GuideCreditError ? error.message : "이용 정보를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요." }, error instanceof TrialError || error instanceof GuideCreditError ? error.status : 503), request, session);
  }
}

export async function POST(request: NextRequest) {
  if (!new Set([request.nextUrl.origin, request.nextUrl.protocol + "//" + request.headers.get("host")]).has(request.headers.get("origin") ?? "") || !request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "요청 출처를 확인해 주세요." }, 403);
  const store = availableLedger();
  if (!guideGenerationEnabled() || !store || !guideCreditMaintenanceReady()) return json({ error: "AI 가이드 자동 생성은 출시 준비 중입니다. 사용권은 차감되지 않았습니다.", code: "GUIDE_NOT_ENABLED" }, 503);
  let session: CustomerSession | undefined;
  let reservation: GuideReservation | undefined;
  try {
    const raw = await request.text();
    if (raw.length > 2000) return json({ error: "요청 내용이 너무 깁니다." }, 413);
    let value: unknown;
    try { value = JSON.parse(raw); } catch { return json({ error: "요청 형식을 확인해 주세요." }, 400); }
    const parsed = guideRequestSchema.safeParse(value);
    if (!parsed.success) return json({ error: "서로 다른 서울 지역 2~3곳과 검토 목적·시기를 선택해 주세요." }, 400);
    session = await customerSession(request.cookies.get(CUSTOMER_COOKIE)?.value);
    const identity = await customerIdentity(session);
    const grant = await currentGrant(session);
    if (!grant) throw new GuideCreditError("ENTITLEMENT_REQUIRED", "현재 이용 가능한 AI 가이드 사용권이 없습니다.", 403);
    const inputHash = createHash("sha256").update(JSON.stringify({ regions: parsed.data.regions.toSorted(), purpose: parsed.data.purpose, horizon: parsed.data.horizon })).digest("hex");
    const held = await reserveGuideCredit(store, identity, grant, { requestId: parsed.data.requestId, inputHash });
    if (held.status === "completed") return withSession(json({ id: held.reportId }), request, session);
    if (held.status === "running") return withSession(json({ error: "같은 보고서를 작성하고 있습니다. 잠시 후 내 보고서에서 확인해 주세요.", code: "GUIDE_IN_PROGRESS", jobId: held.jobId }, 409), request, session);
    reservation = held.reservation;
    const report = await generateGuide(parsed.data);
    const stored = await completeGuideCredit(store, reservation, report);
    return withSession(json({ id: stored.id }), request, session);
  } catch (error) {
    if (reservation) {
      try { await releaseGuideCredit(store, reservation, "GENERATION_FAILED"); }
      catch { return withSession(json({ error: "보고서 저장 상태를 확인하고 있습니다. 잠시 후 내 보고서를 확인해 주세요.", code: "RECONCILIATION_PENDING" }, 503), request, session); }
    }
    const known = error instanceof TrialError || error instanceof GuideCreditError;
    return withSession(json({ error: known ? error.message : "자료 조사 또는 보고서 생성을 완료하지 못했습니다. 사용권은 차감되지 않았습니다.", code: error instanceof GuideCreditError ? error.code : "GUIDE_FAILED" }, known ? error.status : 503), request, session);
  }
}
