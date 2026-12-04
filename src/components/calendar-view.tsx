"use client";
import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Search, ArrowUpRight } from "lucide-react";
import { datesInMonth, monthRange, type Outlook } from "@/lib/weekly/property";
type Summary = Pick<Outlook, "start" | "end" | "checked"> & {
  entries: {
    id: string;
    region: string;
    regions: string[];
    name: string;
    kind: string;
    sites: string[];
    stages: { type: string; start: string; end: string }[];
  }[];
};
export function CalendarView({ data }: { data: Summary }) {
  const months = monthRange(data.start, data.end);
  const [month, setMonth] = useState(data.checked.slice(0, 7)),
    [day, setDay] = useState(""),
    [kind, setKind] = useState("전체"),
    [region, setRegion] = useState("전체"),
    [text, setText] = useState("");
  const regions = [
    ...new Set(
      data.entries.flatMap((e) => (e.regions.length ? e.regions : [e.region])),
    ),
  ].sort((a, b) => a.localeCompare(b, "ko"));
  const dates = datesInMonth(month),
    first = dates[0],
    last = dates.at(-1)!;
  const entries = data.entries.filter(
    (e) =>
      (region === "전체" ||
        e.regions.includes(region) ||
        e.region === region) &&
      (kind === "전체" || e.kind === kind) &&
      [e.name, ...e.sites].join(" ").includes(text.trim()),
  );
  const inRange = (start: string, end: string) =>
    entries.filter((e) =>
      e.stages.some((s) => s.start <= end && s.end >= start),
    );
  const result = inRange(day || first, day || last),
    i = months.indexOf(month);
  const move = (d: number) => {
    setMonth(months[i + d]);
    setDay("");
  };
  return (
    <>
      <section className="desk-filters" aria-label="청약 검색">
        <label className="desk-search">
          <Search size={17} />
          <input
            type="search"
            placeholder="단지명 또는 동네 검색"
            aria-label="단지명 또는 동네 검색"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <label>
          지역
          <select value={region} onChange={(e) => setRegion(e.target.value)}>
            <option value="전체">전국</option>
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          공급유형
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option>전체</option>
            {[...new Set(data.entries.map((e) => e.kind))].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      </section>
      <div className="cal-layout">
        <section className="desk-panel cal-panel">
          <div className="cal-month">
            <h2>
              {month.slice(0, 4)}년 {Number(month.slice(5))}월
            </h2>
            <div>
              <button
                onClick={() => move(-1)}
                disabled={i <= 0}
                aria-label="이전 달"
              >
                <ChevronLeft />
              </button>
              <button
                onClick={() => move(1)}
                disabled={i < 0 || i >= months.length - 1}
                aria-label="다음 달"
              >
                <ChevronRight />
              </button>
            </div>
          </div>
          <div className="cal-grid">
            {["월", "화", "수", "목", "금", "토", "일"].map((k) => (
              <b className="cal-head" key={k}>
                {k}
              </b>
            ))}
            {Array.from(
              { length: (new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7 },
              (_, j) => (
                <span className="cal-blank" key={"blank" + j} />
              ),
            )}
            {dates.map((d) => {
              const arr = inRange(d, d),
                enabled = d >= data.start && d <= data.end;
              return (
                <button
                  key={d}
                  className={"cal-day" + (d === data.checked ? " checked" : "")}
                  disabled={!enabled}
                  onClick={() => setDay(d === day ? "" : d)}
                  aria-label={d + " 접수 공고 " + arr.length + "개"}
                  aria-pressed={day === d}
                >
                  <span>{Number(d.slice(-2))}</span>
                  {arr.length > 0 && <small>{arr.length}건</small>}
                </button>
              );
            })}
          </div>
          <p className="desk-note">
            표시된 건수는 그날 접수하는 공고 수입니다. 여러 날 접수하는 공고는
            해당 날짜마다 표시합니다.
          </p>
        </section>
        <section className="desk-panel cal-results">
          <div className="desk-section-top">
            <div>
              <p className="desk-label">
                {day ? day : month} · 조건에 맞는 공고
              </p>
              <h2 aria-live="polite">청약 공고 {result.length}건</h2>
            </div>
            {day && <button onClick={() => setDay("")}>월 전체 보기</button>}
          </div>
          <ul>
            {result.map((e) => (
              <li key={e.id}>
                <Link href={"/calendar/" + e.id}>
                  <small>
                    {e.kind} · {e.regions.join("·") || e.region}
                  </small>
                  <strong>
                    {e.name} <ArrowUpRight size={15} />
                  </strong>
                  <span>
                    {(day
                      ? e.stages.filter((s) => s.start <= day && s.end >= day)
                      : e.stages.filter(
                          (s) => s.start <= last && s.end >= first,
                        )
                    )
                      .map(
                        (s) =>
                          s.type +
                          " " +
                          s.start.slice(5) +
                          (s.start !== s.end ? "~" + s.end.slice(5) : ""),
                      )
                      .join(" · ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {!result.length && <p>이 조건에서 확인된 공고가 없습니다.</p>}
        </section>
      </div>
    </>
  );
}
