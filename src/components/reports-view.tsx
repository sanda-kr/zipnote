"use client";

import { ArrowLeft, ArrowUpRight, ThumbsDown, ThumbsUp } from "lucide-react";
import type { Report } from "@/lib/domain";
import { EmptyState, formatDate, SourceLink } from "./ui";

export function ReportCover({ label = "WEEKLY NOTE" }: { label?: string }) {
  return (
    <div className="weekly-cover" aria-hidden="true">
      <span>{label}</span>
      <strong>
        집을 읽는
        <br />한 주.
      </strong>
      <i className="cover-lines" />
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
        title="첫 번째 리포트를 준비하고 있어요"
        description="관심 대상에 연결된 자료가 모이면 근거를 확인하고 읽기 좋은 리포트로 정리할게요."
      />
    );
  return (
    <div className="reports-grid">
      {reports.map((report) => (
        <article className="panel report-card" key={report.id}>
          <ReportCover />
          <div>
            <span className="badge badge-green">
              {report.isSample ? "샘플 리포트" : "주간 리포트"}
            </span>
            <h3>{report.title}</h3>
            <p>{report.summary}</p>
          </div>
          <div className="report-card-bottom">
            <span>
              {report.periodLabel || formatDate(report.publishedAt)} ·{" "}
              {report.readingMinutes}분 읽기
            </span>
            <button
              className="button button-ghost button-small"
              onClick={() => onRead(report)}
            >
              리포트 읽기
              <ArrowUpRight size={15} />
            </button>
          </div>
        </article>
      ))}
    </div>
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
    <div className="report-reader">
      <button
        className="button button-ghost button-small"
        style={{ marginBottom: 17 }}
        onClick={onBack}
      >
        <ArrowLeft size={15} />
        리포트 목록
      </button>
      <article className="panel">
        <header className="report-reader-head">
          <p className="eyebrow">ZIPNOTE WEEKLY</p>
          <h1>{report.title}</h1>
          <p>{report.summary}</p>
          <small>
            {report.periodLabel || formatDate(report.publishedAt, true)} ·{" "}
            {report.readingMinutes}분 읽기
          </small>
        </header>
        <div className="report-reader-content">
          {report.isSample && (
            <div
              className="sample-strip"
              style={{ marginTop: 23, marginBottom: 0 }}
            >
              이 리포트의 단지·가격·사건은 서비스 설명을 위한 가상 예시입니다.
            </div>
          )}
          {report.sections.map((section, index) => (
            <section key={`${index}-${section.heading}`}>
              <h2>{section.heading}</h2>
              <p>{section.content}</p>
              {section.sourceUrl && (
                <div style={{ marginTop: 10 }}>
                  <SourceLink href={section.sourceUrl}>
                    근거 자료 확인
                  </SourceLink>
                </div>
              )}
            </section>
          ))}
          <div className="feedback-panel">
            <p>이번 리포트가 비교와 판단에 도움이 되었나요?</p>
            <div className="feedback-buttons">
              <button
                className={`button ${selectedFeedback === true ? "button-primary" : "button-secondary"} button-small`}
                disabled={pending}
                aria-pressed={selectedFeedback === true}
                onClick={() => onFeedback(true)}
              >
                <ThumbsUp size={14} />
                도움이 됐어요
              </button>
              <button
                className={`button ${selectedFeedback === false ? "button-primary" : "button-secondary"} button-small`}
                disabled={pending}
                aria-pressed={selectedFeedback === false}
                onClick={() => onFeedback(false)}
              >
                <ThumbsDown size={14} />
                아쉬워요
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
