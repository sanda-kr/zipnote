"use client";

import { ArrowLeft, ArrowUpRight, ThumbsDown, ThumbsUp } from "lucide-react";
import type { Report } from "@/lib/domain";
import { EmptyState, formatDate, SourceLink } from "./ui";
import "./reading.css";

export function ReportCover({ label = "주간 리포트" }: { label?: string }) {
  return (
    <div className="zn-report-cover" aria-hidden="true">
      <span>{label}</span>
      <strong>집노트</strong>
      <span>지역과 단지의 변화 기록</span>
    </div>
  );
}

export function ReportsView({
  reports,
  onRead,
}: {
  reports: Report[];
  onRead: (report: Report) => void;
}) {
  if (!reports.length)
    return (
      <EmptyState
        title="아직 발행된 리포트가 없습니다"
        description="관심 지역과 단지의 자료를 확인한 뒤 리포트를 발행합니다."
      />
    );

  return (
    <section className="zn-reports" aria-label="발행된 리포트">
      <div className="zn-report-list-head" aria-hidden="true">
        <span>발행일 · 분류</span>
        <span>리포트</span>
        <span>{reports.length}건</span>
      </div>
      {reports.map((report) => (
        <article className="zn-report-row report-card" key={report.id}>
          <div className="zn-report-date">
            <time dateTime={report.publishedAt || undefined}>
              {formatDate(report.publishedAt, true)}
            </time>
            <span>{report.periodLabel || "집노트 리포트"}</span>
          </div>
          <div className="zn-report-description">
            <div className="zn-report-labels">
              {report.isSample && <span className="badge">샘플 리포트</span>}
              <span>{report.readingMinutes}분 읽기</span>
            </div>
            <h3>{report.title}</h3>
            <p>{report.summary}</p>
          </div>
          <button
            className="button button-quiet zn-report-read"
            type="button"
            onClick={() => onRead(report)}
          >
            리포트 읽기
            <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        </article>
      ))}
    </section>
  );
}

export function ReportReader({
  report,
  onBack,
  onFeedback,
  selectedFeedback,
  pending,
}: {
  report: Report;
  onBack: () => void;
  onFeedback: (helpful: boolean) => void;
  selectedFeedback?: boolean;
  pending: boolean;
}) {
  return (
    <div className="zn-reader">
      <button
        className="button button-quiet zn-reader-back"
        type="button"
        onClick={onBack}
      >
        <ArrowLeft size={16} aria-hidden="true" />
        리포트 목록
      </button>
      <article className="zn-reader-sheet">
        <header className="zn-reader-head">
          <div className="zn-reader-kicker">
            <span>{report.periodLabel || "집노트 리포트"}</span>
            {report.isSample && <span className="badge">샘플 리포트</span>}
          </div>
          <h1>{report.title}</h1>
          <p className="zn-reader-summary">{report.summary}</p>
          <div className="zn-reader-meta">
            <span>
              발행{" "}
              <time dateTime={report.publishedAt || undefined}>
                {formatDate(report.publishedAt, true)}
              </time>
            </span>
            <span>{report.readingMinutes}분 읽기</span>
            <span>{report.sections.length}개 항목</span>
          </div>
        </header>
        <div className="zn-reader-content">
          {report.isSample && (
            <aside className="zn-reader-sample" aria-label="샘플 안내">
              이 리포트의 단지·가격·사건은 서비스 설명을 위한 가상 예시입니다.
            </aside>
          )}
          {report.sections.map((section, index) => (
            <section
              className="zn-reader-section"
              key={`${index}-${section.heading}`}
            >
              <div className="zn-reader-section-title">
                <span aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2>{section.heading}</h2>
              </div>
              <p>{section.content}</p>
              {section.sourceUrl && (
                <div className="zn-reader-source">
                  <SourceLink href={section.sourceUrl}>
                    근거 자료 확인
                  </SourceLink>
                </div>
              )}
            </section>
          ))}
          <footer className="zn-reader-feedback">
            <p>이번 리포트가 비교와 판단에 도움이 되었나요?</p>
            <div
              className="zn-feedback-options"
              role="group"
              aria-label="리포트 평가"
            >
              <button
                className={`button ${selectedFeedback === true ? "button-primary" : "button-secondary"}`}
                type="button"
                disabled={pending}
                aria-pressed={selectedFeedback === true}
                onClick={() => onFeedback(true)}
              >
                <ThumbsUp size={15} aria-hidden="true" />
                도움이 됐어요
              </button>
              <button
                className={`button ${selectedFeedback === false ? "button-primary" : "button-secondary"}`}
                type="button"
                disabled={pending}
                aria-pressed={selectedFeedback === false}
                onClick={() => onFeedback(false)}
              >
                <ThumbsDown size={15} aria-hidden="true" />
                아쉬워요
              </button>
            </div>
          </footer>
        </div>
      </article>
    </div>
  );
}
