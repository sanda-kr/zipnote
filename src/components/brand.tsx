import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="brand" aria-label="집노트 홈">
      <span className="brand-name">
        집노트<span className="brand-period">.</span>
      </span>
      {!compact && (
        <span className="brand-english" aria-hidden="true">
          ZIPNOTE
        </span>
      )}
    </Link>
  );
}
