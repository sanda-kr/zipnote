import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="brand" aria-label="집노트 홈">
      <svg
        width="35"
        height="35"
        viewBox="0 0 35 35"
        fill="none"
        aria-hidden="true"
      >
        <rect width="35" height="35" rx="10" fill="currentColor" />
        <path
          d="m9 15 8.5-6 8.5 6v11H9V15Z"
          stroke="#fff"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M14 18h7M14 22h7"
          stroke="#fff"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <span>
          집노트<span className="brand-dot">.</span>
        </span>
      )}
    </Link>
  );
}
