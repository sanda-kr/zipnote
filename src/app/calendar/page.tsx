import { province } from "@/lib/weekly/property";
import Link from "next/link";
import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { CalendarView } from "@/components/calendar-view";
import { catalogs } from "@/lib/weekly/catalog";
export const metadata = {
  title: "청약 캘린더 · 분양가와 주변 시세",
  description:
    "날짜·지역·공급유형별 청약 접수와 단지별 공급조건, 주변 실거래를 확인하세요.",
};
export default async function Calendar({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const all = await catalogs(),
    q = await searchParams;
  const latest = all.find((o) => o.start === q.week) ?? all[0];
  return (
    <>
      <DeskHeader active="/calendar" />
      <main className="desk-shell" id="main-content">
        <div className="desk-page-title">
          <p className="desk-label">분양·임대 일정</p>
          <h1>청약 캘린더</h1>
          <p>접수일을 고르고 단지별 공급가격과 주변 거래를 확인하세요.</p>
          <small>
            수록 기간 {latest.start} ~ {latest.end} · 공고 확인 {latest.checked}{" "}
            KST
          </small>
        </div>
        {all.length > 1 && (
          <form className="desk-filters" action="/calendar">
            <label>
              달력 보관함
              <select name="week" defaultValue={latest.start}>
                {all.map((o) => (
                  <option value={o.start} key={o.start}>
                    {o.start} 시작 주
                  </option>
                ))}
              </select>
            </label>
            <button className="desk-btn">열기</button>
          </form>
        )}
        <CalendarView
          key={latest.start}
          data={{
            ...latest,
            entries: latest.entries.map((e) => ({
              id: e.id,
              name: e.name,
              region: e.region,
              regions: [
                ...new Set(e.profile.sites.map((s) => province(s.address))),
              ],
              kind: e.kind,
              sites: e.profile.sites.map((s) => s.address + " " + s.name),
              stages: e.stages.map(({ type, start, end }) => ({
                type,
                start,
                end,
              })),
            })),
          }}
        />
        <div className="desk-disclosure">
          LH·3기 신도시와 별도 확인한 공고를 수록합니다. 정정·접수시간은
          모집기관 원문에서 확인하세요.{" "}
          <a href="https://www.applyhome.co.kr/">청약홈 ↗</a> ·{" "}
          <Link href="/weekly">발행일별 일정 보기 →</Link>
        </div>
      </main>
      <DeskFoot />
    </>
  );
}
