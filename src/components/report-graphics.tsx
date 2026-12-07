import type { ReactNode } from "react";

/** Editorial furniture and charts shared by the public, source-backed reports. */
export function ReportChapterHeading({
  number,
  eyebrow,
  title,
  id,
}: {
  number: string;
  eyebrow: string;
  title: ReactNode;
  id?: string;
}) {
  return (
    <header className="report-chapter-head">
      <span className="report-chapter-number" aria-hidden="true">{number}</span>
      <div>
        <p className="report-eyebrow">{eyebrow}</p>
        <h2 id={id}>{title}</h2>
      </div>
    </header>
  );
}

export function ReportVolumeChart({
  id,
  title,
  points,
  source,
  unitLabel = "단위: 건 · 계약일 기준",
  note = "마지막 기간은 신고가 추가될 수 있는 잠정 집계입니다. 같은 값은 아래 표에서도 확인할 수 있습니다.",
  highlightLast = true,
}: {
  id: string;
  title: string;
  points: { label: string; value: number }[];
  source: string;
  unitLabel?: string;
  note?: string;
  highlightLast?: boolean;
}) {
  const maximum = Math.max(1, ...points.map((point) => point.value));
  const top = Math.ceil(maximum / (maximum > 100 ? 100 : 10)) * (maximum > 100 ? 100 : 10);
  const left = 48, width = 790, baseline = 206, height = 164;
  const slot = width / Math.max(points.length, 1);
  const barWidth = Math.min(52, slot * 0.58);
  return (
    <figure className="report-figure">
      <figcaption><strong>{title}</strong><span>{unitLabel}</span></figcaption>
      <svg viewBox="0 0 870 250" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
        <title id={`${id}-title`}>{title}</title>
        <desc id={`${id}-desc`}>
          {points.map((point) => `${point.label}: ${point.value.toLocaleString("ko-KR")}건`).join(". ")}
          . {note}
        </desc>
        {[0, 0.5, 1].map((fraction) => {
          const y = baseline - height * fraction;
          return (
            <g key={fraction}>
              <line x1={left} y1={y} x2={left + width} y2={y} stroke="#dedfd6" strokeWidth="1" className="report-chart-grid" />
              <text x={left - 10} y={y + 4} textAnchor="end" fill="#6e756b" fontSize="11" fontFamily="Arial, Noto Sans CJK KR, sans-serif" className="report-chart-axis">
                {(top * fraction).toLocaleString("ko-KR")}
              </text>
            </g>
          );
        })}
        {points.map((point, index) => {
          const x = left + slot * (index + 0.5);
          const barHeight = (point.value / top) * height;
          return (
            <g key={point.label}>
              <rect
                x={x - barWidth / 2} y={baseline - barHeight}
                width={barWidth} height={barHeight}
                fill={highlightLast && index === points.length - 1 ? "#244e3e" : "#a4b59a"}
                className={highlightLast && index === points.length - 1 ? "report-chart-bar-current" : "report-chart-bar"}
              />
              <text x={x} y={baseline - barHeight - 9} textAnchor="middle" fill="#2b4537" fontSize="12" fontFamily="Arial, Noto Sans CJK KR, sans-serif" className="report-chart-value">
                {point.value.toLocaleString("ko-KR")}
              </text>
              <text x={x} y={baseline + 23} textAnchor="middle" fill="#6e756b" fontSize="11" fontFamily="Arial, Noto Sans CJK KR, sans-serif" className="report-chart-axis">{point.label}</text>
            </g>
          );
        })}
      </svg>
      <p className="report-figure-source">{source}</p>
    </figure>
  );
}

export function ReportFinding({ label, children }: { label: string; children: ReactNode }) {
  return <div className="report-finding"><span>{label}</span><p>{children}</p></div>;
}
