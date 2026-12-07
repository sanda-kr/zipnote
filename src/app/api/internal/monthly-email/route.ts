import { monthlyEditions } from "@/lib/monthly/editions";
import { monthlyReport } from "@/lib/monthly/archive";
import { monthlyRegions } from "@/lib/monthly/regions";
import { limitedRequestBody, mailRunInput, mailSettings, MonthlyMailError, releasedMailEdition, verifyCron } from "@/lib/monthly/mail-policy";
import { monthlyMailStore } from "@/lib/monthly/mail-store";
import { resendMailSender } from "@/lib/monthly/mail-provider";
import { runMonthlyMail } from "@/lib/monthly/mail-worker";
import type { MonthlyReport } from "@/lib/monthly/model";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" } });

/** Intentionally POST only: a crawler, preview, or normal page view cannot dispatch mail. */
export async function POST(request: Request) {
  try {
    verifyCron(request.headers.get("authorization"), process.env.CRON_SECRET);
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      throw new MonthlyMailError("INVALID_REQUEST", "JSON 요청이 필요합니다.", 415);
    let input: unknown;
    try { input = JSON.parse(await limitedRequestBody(request)); }
    catch (error) { if (error instanceof MonthlyMailError) throw error; throw new MonthlyMailError("INVALID_REQUEST", "JSON 요청 형식을 확인해 주세요.", 400); }
    const run = mailRunInput(input), settings = mailSettings(process.env, run.dryRun);
    const edition = releasedMailEdition(monthlyEditions, process.env.MONTHLY_EMAIL_RELEASE_MONTH, Date.now());
    const store = monthlyMailStore();
    // Check the actual source archive before inspecting or reserving any recipient.
    const reports = new Map<string, MonthlyReport>();
    for (const region of monthlyRegions) {
      const report = await monthlyReport(edition.month, region.code);
      if (!report || report.sourceIssue !== edition.sourceIssue || report.checked.slice(0, 10) > edition.published)
        throw new MonthlyMailError("REPORT_NOT_READY", "실제 발행 자료를 확인하지 못했습니다.");
      reports.set(region.code, report);
    }
    return json(await runMonthlyMail({ store, sender: resendMailSender(settings), edition, reports, settings, input: run }));
  } catch (error) {
    return json({ error: error instanceof MonthlyMailError ? error.message : "월간 이메일 작업을 완료하지 못했습니다. 운영 설정과 발송 기록을 확인해 주세요.", code: error instanceof MonthlyMailError ? error.code : "MONTHLY_EMAIL_FAILED" }, error instanceof MonthlyMailError ? error.status : 503);
  }
}
