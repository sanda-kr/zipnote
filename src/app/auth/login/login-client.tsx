"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import config from "@/lib/research/firebase-web.json";
import { emailCodeFromLink, loginProofFromLink } from "@/lib/research/email-link-parser";

export function ReturningLogin() {
  const originalCode = useRef<string | null | undefined>(undefined);
  const originalProof = useRef<string | null | undefined>(undefined);
  const [code, setCode] = useState<string | null>(null);
  const [mailProof, setMailProof] = useState<string | null>(null);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    if (originalCode.current === undefined) originalCode.current = emailCodeFromLink(window.location.href, config.apiKey);
    if (originalProof.current === undefined) originalProof.current = loginProofFromLink(window.location.href);
    if (window.location.search || window.location.hash) window.history.replaceState(null, "", "/auth/login");
    fetch("/api/pro/login", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw Error("로그인 상태를 확인하지 못했습니다.");
      if (alive) {
        setCode(originalCode.current ?? null); setMailProof(originalProof.current ?? null); setEnabled(result.enabled === true);
        if (originalCode.current && !originalProof.current) setError("로그인 링크의 확인 정보가 없습니다. 메일의 전체 링크를 다시 열거나 새 링크를 요청해 주세요.");
      }
    }).catch((cause) => { if (alive) { setError(cause.message); setEnabled(false); } });
    return () => { alive = false; };
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !enabled || (code && !mailProof)) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(code ? "/api/pro/login/complete" : "/api/pro/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, ...(code ? { oobCode: code, loginProof: mailProof } : {}) }), cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error ?? "로그인 요청을 완료하지 못했습니다.");
      if (code) {
        if (result.authenticated !== true) throw Error("기존 계정을 확인하지 못했습니다.");
        try { localStorage.removeItem("zipnote.research.pass.v1"); sessionStorage.removeItem("zipnote.customer.pending.v1"); }
        catch { /* HttpOnly cookies remain the authoritative account identity. */ }
        setDone(true); setCode(null); setMailProof(null);
      } else setMessage(result.message ?? "기존 계정이 있으면 로그인 링크를 보냅니다. 이 브라우저에서 열어 주세요.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  if (enabled === null) return <p className="email-verify-message" role="status">로그인 기능을 확인하고 있습니다.</p>;
  if (done) return <div className="email-verify-success" role="status"><strong>기존 계정으로 로그인했습니다.</strong><p>원래 이용권 기간, 관심 지역과 저장한 AI 보고서를 그대로 이용할 수 있습니다.</p><Link href="/pro#access">내 지역 리포트로 돌아가기 →</Link></div>;
  if (!enabled) return <div className="email-verify-message"><strong>이메일 재로그인을 준비 중입니다.</strong><p>현재는 등록한 기기에서 설정을 관리할 수 있습니다. 이용권 복구코드로 Pro 비교 기능을 다시 열 수 있습니다.</p>{error && <p className="email-verify-error" role="alert">{error}</p>}<Link href="/pro#access">이용권 복구로 돌아가기 →</Link></div>;
  return <form onSubmit={submit}>
    <label htmlFor="login-email">이미 확인한 이메일</label>
    <input id="login-email" type="email" autoComplete="email" inputMode="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required disabled={busy} />
    <p className="email-verify-hint">{code ? "로그인 링크를 요청한 이메일을 입력해 주세요. 기존 계정으로만 로그인합니다." : "이메일 소유 확인을 마친 기존 계정으로 돌아옵니다. 처음 등록한다면 체험 신청부터 진행해 주세요."}</p>
    <button type="submit" disabled={busy || (!!code && !mailProof)}>{busy ? "확인 중…" : code ? "기존 계정으로 로그인 →" : "로그인 링크 요청 →"}</button>
    {message && <p className="email-verify-success" role="status">{message}</p>}
    {error && <p className="email-verify-error" role="alert">{error}</p>}
    <p className="email-verify-hint">링크는 요청 후 15분 이내, 같은 브라우저에서 한 번 사용할 수 있습니다. 링크가 만료되었거나 시도가 실패했다면 <Link href="/auth/login" onClick={() => { setCode(null); setMailProof(null); setError(""); }}>새 로그인 링크를 요청</Link>해 주세요.</p>
  </form>;
}
