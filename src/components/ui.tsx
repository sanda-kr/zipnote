import { ArrowUpRight, BookOpen, Plus } from "lucide-react";
import type { ReactNode } from "react";

export function TextWithUnits({ text }: { text: string }) {
  return text.split(/(\d+(?:\.\d+)?\s?(?:㎡|평|%))/g).map((part, index) =>
    index % 2 === 1 ? (
      <span className="text-unit" key={index}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <BookOpen size={24} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function SourceLink({
  href,
  children,
}: {
  href: string | null | undefined;
  children?: ReactNode;
}) {
  let valid = false;
  try {
    valid = !!href && new URL(href).protocol === "https:";
  } catch {
    /* An unavailable source is shown as text. */
  }
  if (!valid)
    return (
      <span className="muted source-link">{children || "출처 확인 대기"}</span>
    );
  return (
    <a
      className="source-link"
      href={href!}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children || "원문 확인"}
      <ArrowUpRight size={13} />
    </a>
  );
}

export function AddButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="button button-primary" onClick={onClick}>
      <Plus size={16} />
      관심 단지 추가
    </button>
  );
}

export function formatDate(value: string | null, detailed = false) {
  if (!value) return "확인 중";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "확인 중";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: detailed ? "numeric" : undefined,
    month: "long",
    day: "numeric",
  }).format(date);
}
