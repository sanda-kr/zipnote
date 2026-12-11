import { escapeMailHtml } from "@/lib/monthly/mail-content";
import { MonthlyMailError, unsubscribeRequestMode, unsubscribeUid } from "@/lib/monthly/mail-policy";
import { unsubscribeMonthly } from "@/lib/monthly/mail-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

function tokenData(request: Request) {
  const key = process.env.MONTHLY_EMAIL_UNSUBSCRIBE_SECRET;
  if (!key || key.length < 32) throw new MonthlyMailError("UNSUBSCRIBE_NOT_CONFIGURED", "수신해지 서비스를 준비 중입니다. 관심 지역 관리 화면에서 수신 설정을 변경할 수 있습니다.");
  const token = new URL(request.url).searchParams.get("token");
  const uid = unsubscribeUid(token, [key, process.env.MONTHLY_EMAIL_UNSUBSCRIBE_PREVIOUS_SECRET ?? ""]);
  if (!uid || !token) throw new MonthlyMailError("INVALID_UNSUBSCRIBE", "수신해지 링크를 확인해 주세요. 받은 이메일의 링크를 다시 열거나 관심 지역 관리에서 수신 설정을 변경할 수 있습니다.", 400);
  return { uid, token };
}
function page(title: string, description: string, options: { status?: number; token?: string; success?: boolean } = {}) {
  const form = options.token ? `<form method="post" action="/email/unsubscribe?token=${encodeURIComponent(options.token)}"><input type="hidden" name="confirm" value="monthly"><button type="submit">월간 리포트 이메일 수신해지</button></form>` : "";
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${escapeMailHtml(title)} · 집노트</title><style>*{box-sizing:border-box}body{margin:0;padding:40px 20px;background:#f2f0e7;color:#183c30;font-family:Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif}main{max-width:580px;margin:7vh auto;background:#faf8f0;border-top:4px solid #1b4434;padding:42px}a{color:inherit}header a{text-decoration:none;font-family:Georgia,serif;font-size:28px}header span{font:11px Arial;letter-spacing:2px;margin-left:10px;color:#8b755e}small{display:block;margin:52px 0 12px;color:#977457;font-size:12px;letter-spacing:2px}h1{font-family:Georgia,serif;font-weight:500;font-size:31px;line-height:1.5;margin:0 0 20px}p{font-size:15px;line-height:1.9}form{margin:30px 0}button{background:#174532;color:white;border:0;font:inherit;padding:15px 20px;cursor:pointer}button:focus-visible,a:focus-visible{outline:3px solid #a0774f;outline-offset:4px}footer{border-top:1px solid #d1ccbe;margin-top:36px;padding-top:20px;font-size:13px;line-height:1.9}@media(max-width:520px){main{padding:28px 24px;margin:3vh auto}h1{font-size:27px}}</style></head><body><main><header><a href="/">집노트 <span>ZIPNOTE</span></a></header><small>EMAIL PREFERENCES</small><h1>${escapeMailHtml(title)}</h1><p>${escapeMailHtml(description)}</p>${form}${options.token ? "<p>아래 버튼을 누르기 전에는 수신 설정이 바뀌지 않습니다.</p>" : ""}<footer>${options.success ? "이미 전송을 시작한 이메일은 도착할 수 있습니다.<br>" : ""}<a href="/pro">관심 지역·수신 설정 관리 →</a><br>인증 계정과 이용권은 그대로 유지됩니다.</footer></main></body></html>`;
  return new Response(html, { status: options.status ?? 200, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}

/** Mail scanners may GET the link. Reading it must not write or disclose account data. */
export async function GET(request: Request) {
  try {
    const { token } = tokenData(request);
    return page("월간 리포트 수신을\n해지할까요?", "집노트 관심 지역 월간 리포트 이메일의 수신 동의를 해제합니다. 다른 소식의 수신 설정은 바뀌지 않습니다.", { token });
  } catch (error) {
    return page("수신해지 링크를 확인해 주세요", error instanceof MonthlyMailError ? error.message : "지금 요청을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.", { status: error instanceof MonthlyMailError ? error.status : 503 });
  }
}

export async function POST(request: Request) {
  try {
    const { uid } = tokenData(request);
    const mode = await unsubscribeRequestMode(request);
    await unsubscribeMonthly(uid);
    // RFC 8058: no cookies, login, redirect, or extra confirmation for the signed one-click POST.
    if (mode === "one-click") return new Response(null, { status: 200, headers });
    return page("월간 리포트 수신을\n해지했습니다.", "앞으로 이 계정의 월간 리포트 이메일을 보내지 않습니다. 다시 받으려면 관심 지역 관리에서 수신 동의를 켜 주세요.", { success: true });
  } catch (error) {
    return page("수신 설정을 변경하지 못했습니다", error instanceof MonthlyMailError ? error.message : "잠시 후 다시 시도하거나 관심 지역 관리에서 수신 설정을 변경해 주세요.", { status: error instanceof MonthlyMailError ? error.status : 503 });
  }
}
