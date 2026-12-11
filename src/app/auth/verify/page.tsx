import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { EmailVerify } from "./verify-client";
import "./verify.css";

export const metadata: Metadata = { title: "이메일 소유 확인 | 집노트", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function VerifyPage() {
  return <main id="main-content" className="email-verify-page"><Brand /><section className="email-verify-card"><p className="email-verify-eyebrow">ZIPNOTE · ACCOUNT</p><h1>내 이메일 확인</h1><p>체험을 신청한 이메일을 확인하고<br />내 계정으로 계속 이용하세요.</p><EmailVerify /></section><Link href="/pro#access" className="email-verify-back">← 등록 정보로 돌아가기</Link></main>;
}
