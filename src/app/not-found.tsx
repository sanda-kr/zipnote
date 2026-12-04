import Link from "next/link";
import { BookOpen } from "lucide-react";

export default function NotFound() {
  return (
    <main className="error-page" id="main-content">
      <div>
        <BookOpen size={35} style={{ margin: "auto", color: "var(--muted)" }} />
        <p className="eyebrow" style={{ marginTop: 20 }}>
          페이지를 찾을 수 없습니다
        </p>
        <h1>찾으시는 페이지가 없어요.</h1>
        <p>주소가 바뀌었거나 볼 수 없는 리포트일 수 있어요.</p>
        <Link className="button button-primary" href="/">
          집노트 홈으로
        </Link>
      </div>
    </main>
  );
}
