import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { Brand } from "@/components/brand";
import { LoginForm } from "@/components/login-form";
import { isSupabaseConfigured } from "@/lib/auth";

export const metadata: Metadata = {
  title: "나의 집노트 시작",
  robots: { index: false, follow: false },
};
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
      </header>
      <main className="login-main" id="main-content">
        <section className="panel login-card">
          <div className="empty-icon" style={{ margin: "0 0 20px" }}>
            <BookOpen size={24} />
          </div>
          <p className="eyebrow">YOUR NEXT CHAPTER</p>
          <h1>
            나의 집노트를
            <br />
            시작해 볼까요?
          </h1>
          <p>
            관심 있는 집과 동네를 담고,
            <br />
            나에게 필요한 변화를 모아보세요.
          </p>
          <LoginForm
            configured={isSupabaseConfigured()}
            reason={params.reason}
          />
        </section>
      </main>
    </div>
  );
}
