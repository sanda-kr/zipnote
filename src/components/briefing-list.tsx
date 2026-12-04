"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { Briefing, EventCategory } from "@/lib/domain";
import { EmptyState, formatDate, SourceLink } from "./ui";

export const categories: Record<
  EventCategory,
  { label: string; style: string }
> = {
  trade: { label: "거래 소식", style: "badge-green" },
  policy: { label: "정책", style: "badge-blue" },
  development: { label: "정비사업", style: "badge-amber" },
  correction: { label: "정정 안내", style: "badge-purple" },
};

function BriefingCard({ event }: { event: Briefing }) {
  const [expanded, setExpanded] = useState(false);
  const category = categories[event.category];
  return (
    <article className="briefing-card">
      <div className="briefing-meta">
        <span className={`badge ${category.style}`}>{category.label}</span>
        <span>{event.district || "공통 소식"}</span>
        <span>·</span>
        <span>{formatDate(event.firstSeenAt)}</span>
      </div>
      <h3>{event.title}</h3>
      <p>{event.summary}</p>
      <div className="briefing-bottom">
        <SourceLink href={event.isSample ? null : event.sourceUrl}>
          {event.isSample ? "형식 설명용 예시" : event.sourceName}
        </SourceLink>
        <button
          className="briefing-detail-toggle"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          aria-controls={`event-${event.id}`}
        >
          나와 어떤 관련이 있나요?
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
      </div>
      {expanded && (
        <dl className="briefing-details" id={`event-${event.id}`}>
          <dt>관심 대상과의 관련성</dt>
          <dd>{event.impact}</dd>
          <dt>함께 확인할 내용</dt>
          <dd>{event.verificationNote}</dd>
          <dt>자료 시점</dt>
          <dd>
            최초 확인 {formatDate(event.firstSeenAt, true)}
            {event.contractDate
              ? ` · 계약일 ${formatDate(event.contractDate, true)}`
              : ""}
            {event.publishedAt
              ? ` · 원문 게시 ${formatDate(event.publishedAt, true)}`
              : ""}
          </dd>
          {event.isSample && (
            <>
              <dt>예시 안내</dt>
              <dd>실제 거래나 공고가 아닌 서비스 설명용 데이터입니다.</dd>
            </>
          )}
        </dl>
      )}
    </article>
  );
}

export function BriefingList({ events }: { events: Briefing[] }) {
  const [filter, setFilter] = useState<EventCategory | "all">("all");
  const filtered =
    filter === "all"
      ? events
      : events.filter((event) => event.category === filter);
  return (
    <div>
      <div className="segment-control" aria-label="브리핑 분류">
        <button
          className={filter === "all" ? "selected" : ""}
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
        >
          전체
        </button>
        {Object.entries(categories).map(([key, category]) => (
          <button
            key={key}
            className={filter === key ? "selected" : ""}
            aria-pressed={filter === key}
            onClick={() => setFilter(key as EventCategory)}
          >
            {category.label}
          </button>
        ))}
      </div>
      {filtered.length ? (
        <div className="briefing-list">
          {filtered.map((event) => (
            <BriefingCard event={event} key={event.id} />
          ))}
        </div>
      ) : (
        <EmptyState
          title={
            events.length
              ? "이 분류의 새 소식이 없어요"
              : "관심 단지의 소식을 준비하고 있어요"
          }
          description={
            events.length
              ? "다른 분류에서 최근 변화를 확인해 보세요."
              : "공개된 자료와 확인할 근거가 준비되면 이곳에 모아 드릴게요."
          }
        />
      )}
    </div>
  );
}
