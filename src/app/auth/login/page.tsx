import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { ReturningLogin } from "./login-client";
import "../verify/verify.css";

export const metadata: Metadata = { title: "이메일로 다시 로그인 | 집노트", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function LoginPage() {
  return <main id="main-content" className="email-verify-page"><Brand /><section className="email-verify-card"><p className="email-verify-eyebrow">ZIPNOTE · ACCOUNT</p><h1>내 계정으로 돌아오기</h1><p>이메일로 로그인하고<br />기존 이용권과 리포트를 이어서 보세요.</p><ReturningLogin /></section><Link href="/pro#access" className="email-verify-back">← 내 지역 리포트로 돌아가기</Link></main>;
}
