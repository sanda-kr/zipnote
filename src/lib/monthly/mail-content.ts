import type { MonthlyEdition } from "./editions";
import type { MonthlyReport } from "./model";
import { MonthlyMailError, unsubscribeToken, type MailRecipient, type MailSettings } from "./mail-policy";

export type MonthlyEmail = { from: string; to: string[]; subject: string; html: string; text: string; headers: Record<string, string> };
export const escapeMailHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!);
const amount = (value: number | null) => value === null ? "표본 없음" : `${(value / 10000).toLocaleString("ko-KR", { maximumFractionDigits: 2 })}억 원`;

/** Every number is taken from the same fixed snapshot as the public regional report. */
export function monthlyEmail(edition: MonthlyEdition, recipient: MailRecipient, reports: ReadonlyMap<string, MonthlyReport>, settings: MailSettings): MonthlyEmail {
  const selected = recipient.regions.map((region) => reports.get(region));
  if (selected.some((report) => !report || report.month !== edition.month || report.sourceIssue !== edition.sourceIssue))
    throw new MonthlyMailError("REPORT_NOT_READY", "관심 지역의 발행 자료를 확인하지 못했습니다.");
  const documents = selected as MonthlyReport[];
  const unsubscribe = new URL("/email/unsubscribe", settings.origin);
  unsubscribe.searchParams.set("token", unsubscribeToken(recipient.uid, settings.signingKey));
  const yearMonth = `${edition.month.slice(0, 4)}년 ${Number(edition.month.slice(5))}월`;
  const subject = `[집노트] ${yearMonth} ${documents.map((report) => report.name).join("·")} 지역 리포트`;
  const sections = documents.map((report) => {
    const url = `${settings.origin}/monthly/${edition.month}/${report.region}`;
    const pdf = `${settings.origin}/reports/monthly-${edition.month}-${report.region}.pdf`;
    const checked = new Date(report.checked).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric" });
    const caption = `${report.current.start}~${report.current.end} 계약 · ${checked} 확인`;
    const coverage = report.current.coverage.completePeriod ? "해당 계약월 자료를 집계했습니다. 신고·정정에 따라 수치는 달라질 수 있습니다." : `자료 수록 기간은 ${report.current.coverage.start}~${report.current.coverage.end}로, 월 전체 집계가 아닙니다.`;
    const change = report.volumeChange === null ? "전월 대비 비교를 제공하지 않습니다." : `전월 거래 ${report.previous.count.toLocaleString("ko-KR")}건 대비 ${report.volumeChange > 0 ? "+" : ""}${report.volumeChange.toLocaleString("ko-KR")}건입니다.`;
    return {
      html: `<section style="margin:0 0 28px;border-top:1px solid #cecbbf;padding-top:24px"><p style="color:#9a7355;font-size:12px;letter-spacing:2px;margin:0 0 10px">MONTHLY REGION REPORT</p><h2 style="font-family:Georgia,serif;font-size:26px;line-height:1.3;margin:0 0 12px;color:#123a2f">${escapeMailHtml(report.name)}</h2><p style="font-size:12px;color:#696d64;line-height:1.7">${escapeMailHtml(caption)}</p><table role="presentation" style="width:100%;border-collapse:collapse;margin:20px 0"><tr><td style="width:50%;padding:16px 10px 16px 0;border-top:1px solid #dfddd3;border-bottom:1px solid #dfddd3;vertical-align:top"><span style="font-size:12px;color:#696d64">수록 거래</span><br><strong style="font-size:29px;font-weight:500;line-height:1.8">${report.current.count.toLocaleString("ko-KR")}건</strong></td><td style="padding:16px 0 16px 10px;border-top:1px solid #dfddd3;border-bottom:1px solid #dfddd3;vertical-align:top"><span style="font-size:12px;color:#696d64">84㎡ 거래 중앙값</span><br><strong style="font-size:25px;font-weight:500;line-height:2">${escapeMailHtml(amount(report.current.bandMedian))}</strong><br><span style="font-size:11px;color:#696d64">84~85㎡ 미만 · ${report.current.bandCount}건</span></td></tr></table><p style="font-size:14px;line-height:1.9">${escapeMailHtml(change)} ${escapeMailHtml(coverage)}</p><p style="font-size:13px;line-height:1.9">가격대별 거래, 주요 단지, 확인한 청약 일정을 웹 보고서에서 살펴보세요. 청약 일정은 수집·검수한 공고 범위입니다.</p><p style="margin:24px 0"><a href="${url}" style="background:#143f33;color:white;padding:13px 19px;text-decoration:none;display:inline-block;font-size:14px">지역 보고서 읽기 →</a> <a href="${pdf}" style="color:#143f33;font-size:13px;display:inline-block;padding:12px">PDF 내려받기</a></p></section>`,
      text: `${report.name}\n${caption}\n수록 거래 ${report.current.count}건 / 84㎡ 중앙값 ${amount(report.current.bandMedian)} (84~85㎡ 미만 ${report.current.bandCount}건)\n${change}\n${coverage}\n청약 일정은 수집·검수한 공고 범위입니다.\n보고서: ${url}\nPDF: ${pdf}`,
    };
  });
  const note = "관심 지역 월간 리포트 수신에 동의한 계정에 보내는 자료입니다. 집노트는 거래 결과나 미래 가격을 보장하지 않으며, 지표와 공고는 원문·기준일을 함께 확인해 주세요.";
  return {
    from: `집노트 <${settings.from}>`, to: [recipient.email], subject,
    html: `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeMailHtml(subject)}</title></head><body style="margin:0;background:#efeee7;color:#203d32;font-family:Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif"><div style="display:none;max-height:0;overflow:hidden">관심 지역의 계약·가격대·거래량·청약 일정을 한 번에 확인하세요.</div><main style="max-width:600px;margin:0 auto;padding:40px 28px;background:#faf8f0"><header style="padding-bottom:30px"><a href="${settings.origin}" style="color:#163e32;text-decoration:none;font-family:Georgia,serif;font-size:28px">집노트 <span style="font:11px Arial;letter-spacing:2px">ZIPNOTE</span></a><p style="font-size:12px;color:#826952;letter-spacing:1px;margin:26px 0 10px">${escapeMailHtml(yearMonth)} · 지역 리서치</p><h1 style="font-family:Georgia,serif;font-size:33px;line-height:1.4;margin:0 0 14px">관심 있는 동네의<br>한 달을 읽다.</h1><p style="font-size:14px;line-height:1.8;color:#61665d">선택한 관심 지역의 실제 자료를 모았습니다.<br>숫자의 변화와 표본을 함께 살펴보세요.</p></header>${sections.map((section) => section.html).join("")}<footer style="border-top:2px solid #173f33;padding-top:22px;font-size:11px;line-height:1.9;color:#696d64"><p>${note}</p><p><a href="${escapeMailHtml(unsubscribe.href)}" style="color:#173f33">월간 리포트 이메일 수신해지</a> · <a href="${settings.origin}/pro" style="color:#173f33">관심 지역 관리</a></p><p>© 집노트 · ZIPNOTE</p></footer></main></body></html>`,
    text: `${subject}\n\n${sections.map((section) => section.text).join("\n\n——\n\n")}\n\n${note}\n\n월간 리포트 수신해지: ${unsubscribe.href}\n관심 지역 관리: ${settings.origin}/pro`,
    headers: { "List-Unsubscribe": `<${unsubscribe.href}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}
