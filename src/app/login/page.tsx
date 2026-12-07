import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { LoginForm } from "@/components/login-form";
import { isSupabaseConfigured } from "@/lib/auth";

export const metadata = pageMetadata({
  title: "로그인",
  description: "집노트 계정에 이메일 로그인 링크로 접속합니다.",
  path: "/login",
  index: false,
});
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const params = await searchParams;
  return (
    <div className="login-page">
      <header className="login-header">
        <Brand />
        <Link href="/" className="text-link">
          <ArrowLeft size={14} /> 첫 화면
        </Link>
      </header>
      <main className="login-main" id="main-content">
        <section className="login-context">
          <span className="story-kicker">나의 집노트</span>
          <h1>
            내 집과 다음 집,
            <br />
            변화를 이어서 읽으세요.
          </h1>
          <p>
            관심 단지를 저장하고, 관련 브리핑과 리포트를 한곳에서 확인합니다.
          </p>
          <dl>
            <div>
              <dt>거래</dt>
              <dd>공개된 가격과 비교 조건</dd>
            </div>
            <div>
              <dt>지역</dt>
              <dd>정책·공고·정비사업 단계</dd>
            </div>
            <div>
              <dt>기록</dt>
              <dd>지난 리포트와 이후 정정</dd>
            </div>
          </dl>
          <p className="login-context-note">
            회원별 자료 연결과 정기 발송을 준비하고 있습니다.
            <br />
            서울 실거래 개인 리포트는 바로 열 수 있습니다. <Link href="/research">내 후보 분석 →</Link> · <Link href="/pro#access">체험 이용권 열기 →</Link>
          </p>
        </section>
        <section className="login-card" aria-labelledby="login-title">
          <p className="story-kicker">계정</p>
          <h2 id="login-title">이메일로 시작하기</h2>
          <p>로그인 링크를 이메일로 보내드립니다.</p>
          <LoginForm
            configured={isSupabaseConfigured()}
            reason={params.reason}
          />
        </section>
      </main>
    </div>
  );
}
