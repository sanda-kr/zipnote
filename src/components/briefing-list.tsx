"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight } from "lucide-react";
import type { Briefing, EventCategory } from "@/lib/domain";
import { EmptyState, formatDate, SourceLink, TextWithUnits } from "./ui";

export const categories: Record<EventCategory, { label: string }> = {
  trade: { label: "거래 소식" },
  policy: { label: "정책" },
  development: { label: "정비사업" },
  correction: { label: "정정 안내" },
};

function checkedAt(value: string, withDate = true) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "시점 확인 중";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: withDate ? "2-digit" : undefined,
    day: withDate ? "2-digit" : undefined,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

function BriefingArticle({
  event,
  lead = false,
}: {
  event: Briefing;
  lead?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const corrected =
    event.status === "corrected" || event.category === "correction";
  const detailId = `briefing-details-${event.id}`;
  return (
    <article
      className={`zn-briefing-article${lead ? " zn-briefing-lead" : ""}`}
      id={`briefing-${event.id}`}
      data-expanded={expanded}
    >
      <div className="zn-article-meta">
        <span
          className={`zn-category${corrected ? " zn-category-correction" : ""}`}
        >
          {categories[event.category].label}
        </span>
        <span>{event.district || "공통"}</span>
        {event.isSample && <span className="zn-sample-label">가상 예시</span>}
      </div>
      {lead ? (
        <h2>
          <TextWithUnits text={event.title} />
        </h2>
      ) : (
        <h3>
          <TextWithUnits text={event.title} />
        </h3>
      )}
      <p className="zn-article-summary">{event.summary}</p>
      {lead && (
        <div className="zn-lead-context">
          <span>관심 대상과의 연결</span>
          <p>{event.impact}</p>
        </div>
      )}
      {lead && event.contractDate && (
        <dl className="zn-contract-fact">
          <dt>계약일</dt>
          <dd>
            <time dateTime={event.contractDate}>
              {formatDate(event.contractDate, true)}
            </time>
          </dd>
          <dt>최초 확인</dt>
          <dd>
            <time dateTime={event.firstSeenAt}>
              {checkedAt(event.firstSeenAt)}
            </time>
          </dd>
        </dl>
      )}
      <div className="zn-article-source">
        <SourceLink href={event.isSample ? null : event.sourceUrl}>
          {event.isSample
            ? "보고서 형식 예시"
            : event.sourceName || "출처 확인 중"}
        </SourceLink>
        {(!lead || !event.contractDate) && (
          <time dateTime={event.firstSeenAt}>
            최초 확인 {checkedAt(event.firstSeenAt)}
          </time>
        )}
      </div>
      <button
        className="zn-details-button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-controls={detailId}
      >
        {expanded ? "상세 접기" : "관련성과 근거 보기"}
        {expanded ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
      </button>
      {expanded && (
        <dl className="zn-article-details" id={detailId}>
          {!lead && (
            <>
              <dt>관심 대상과의 관련성</dt>
              <dd>{event.impact}</dd>
            </>
          )}
          <dt>확인할 점</dt>
          <dd>{event.verificationNote}</dd>
          <dt>자료 시점</dt>
          <dd>
            {event.contractDate && (
              <span>계약일 {formatDate(event.contractDate, true)}</span>
            )}
            {event.publishedAt && (
              <span>원문 게시 {formatDate(event.publishedAt, true)}</span>
            )}
            <span>
              최초 확인 {formatDate(event.firstSeenAt, true)}{" "}
              {checkedAt(event.firstSeenAt, false)}
            </span>
          </dd>
          {corrected && (
            <>
              <dt>상태</dt>
              <dd>
                정정된 내용을 확인하세요. 이전 자료와 비교할 때 이 변경 사항을
                함께 반영해야 합니다.
              </dd>
            </>
          )}
          {event.isSample && (
            <>
              <dt>데이터 구분</dt>
              <dd>실제 거래나 공고가 아닌 서비스 설명용 예시입니다.</dd>
            </>
          )}
        </dl>
      )}
    </article>
  );
}

export function BriefingList({ events }: { events: Briefing[] }) {
  const [filter, setFilter] = useState<EventCategory | "all">("all");
  const filtered = events
    .filter((event) => filter === "all" || event.category === filter)
    .toSorted((a, b) => Date.parse(b.firstSeenAt) - Date.parse(a.firstSeenAt));
  const [lead, ...latest] = filtered;
  return (
    <section className="zn-briefings" aria-label="관심 대상 브리핑">
      <div className="zn-briefing-toolbar">
        <div className="zn-category-nav" role="group" aria-label="브리핑 분류">
          <button
            className={filter === "all" ? "is-selected" : ""}
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            전체 <span>{events.length}</span>
          </button>
          {Object.entries(categories).map(([key, category]) => (
            <button
              key={key}
              className={filter === key ? "is-selected" : ""}
              aria-pressed={filter === key}
              onClick={() => setFilter(key as EventCategory)}
            >
              {category.label}
            </button>
          ))}
        </div>
        <span className="zn-order-note">최초 확인일 순</span>
      </div>
      {lead ? (
        <div
          className={`zn-briefing-grid${latest.length ? "" : " zn-briefing-single"}`}
        >
          <BriefingArticle event={lead} lead key={lead.id} />
          {latest.length > 0 && (
            <div className="zn-latest-list">
              <div className="zn-latest-heading">
                <h2>최근 변경</h2>
                <ArrowUpRight size={16} aria-hidden="true" />
              </div>
              {latest.map((event) => (
                <BriefingArticle event={event} key={event.id} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          title={
            events.length
              ? "이 분류에 등록된 소식이 없습니다"
              : "아직 공개된 브리핑이 없습니다"
          }
          description={
            events.length
              ? "다른 분류에서 확인된 내용을 살펴보세요."
              : "관심 대상에 연결된 자료가 확인되면 출처와 함께 제공합니다."
          }
        />
      )}
    </section>
  );
}
