"use client";

import Link from "next/link";
import { BookOpen } from "lucide-react";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="error-page" id="main-content">
      <div>
        <BookOpen size={35} style={{ margin: "auto", color: "var(--muted)" }} />
        <h1>집노트를 불러오지 못했어요.</h1>
        <p>
          잠시 후 다시 시도해 주세요. 문제가 계속되면 처음 화면에서 다시 시작할
          수 있어요.
        </p>
        <div className="hero-actions">
          <button className="button button-primary" onClick={reset}>
            다시 불러오기
          </button>
          <Link className="button button-secondary" href="/">
            처음으로
          </Link>
        </div>
      </div>
    </main>
  );
}
