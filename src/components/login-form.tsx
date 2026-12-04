"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, Check, Mail } from "lucide-react";
import { requestSignIn } from "@/lib/actions/auth";

export function LoginForm({
  configured,
  reason,
}: {
  configured: boolean;
  reason?: string;
}) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <form
        className="login-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!configured) return;
          startTransition(async () => {
            try {
              setMessage(await requestSignIn(email));
            } catch {
              setMessage({
                success: false,
                message:
                  "로그인 메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.",
              });
            }
          });
        }}
      >
        <div className="field">
          <label htmlFor="email">이메일</label>
          <input
            id="email"
            name="email"
            autoComplete="email"
            type="email"
            placeholder="hello@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            required
            disabled={!configured || pending}
          />
        </div>
        {!configured && (
          <div className="form-message">
            집노트의 계정 연결을 준비하고 있어요. 지금은 샘플에서 서비스의
            흐름을 먼저 살펴보세요.
          </div>
        )}
        {reason === "expired" && (
          <div className="form-message error">
            로그인 링크가 만료되었거나 확인할 수 없어요. 새로운 링크를
            받아주세요.
          </div>
        )}
        {message && (
          <div
            className={`form-message${message.success ? "" : " error"}`}
            role="status"
          >
            {message.message}
          </div>
        )}
        <button
          type="submit"
          className="button button-primary"
          disabled={!configured || pending}
        >
          {message?.success ? <Check size={15} /> : <Mail size={15} />}
          {pending
            ? "링크 보내는 중…"
            : message?.success
              ? "로그인 링크 다시 받기"
              : "이메일로 로그인 링크 받기"}
        </button>
      </form>
      <p className="login-footnote">
        비밀번호 없이 이메일로 안전하게 시작해요.
        <br />
        처음 방문해도 같은 방식으로 가입할 수 있어요.
      </p>
      <div className="login-divider">먼저 둘러보고 싶다면</div>
      <Link
        className="button button-secondary"
        href="/demo"
        style={{ width: "100%" }}
      >
        샘플 집노트 둘러보기
        <ArrowRight size={15} />
      </Link>
    </>
  );
}
