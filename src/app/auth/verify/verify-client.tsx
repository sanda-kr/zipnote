"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import config from "@/lib/research/firebase-web.json";

function codeFromLink(value: string): string | null {
  try {
    let url = new URL(value);
    for (let depth = 0; depth < 4; depth++) {
      const code = url.searchParams.get("oobCode"), mode = url.searchParams.get("mode"), key = url.searchParams.get("apiKey");
      if (mode === "signIn" && code && (!key || key === config.apiKey)) return code;
      const nested = url.searchParams.get("link") ?? url.searchParams.get("deep_link_id");
      if (!nested) break;
      url = new URL(nested);
    }
  } catch { /* A malformed link never starts authentication. */ }
  return null;
}
export function EmailVerify() {
  const originalCode = useRef<string | null | undefined>(undefined);
  const [code, setCode] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    if (originalCode.current === undefined) originalCode.current = codeFromLink(window.location.href);
    const parsed = originalCode.current;
    // The one-time code is kept only in memory, never localStorage or a referrer.
    if (window.location.search) window.history.replaceState(null, "", "/auth/verify");
    async function load() {
      await Promise.resolve();
      if (alive) setCode(parsed);
      const response = await fetch("/api/pro/verify", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw Error(data.error ?? "계정을 확인하지 못했습니다.");
      if (!alive) return;
      setVerified(data.verified === true);
      if (typeof data.email === "string") setEmail(data.email);
      if (data.requiresRegistration) setError("체험을 신청한 브라우저에서 메일의 링크를 열어 주세요. 다른 기기에서는 기존 계정을 확인할 수 없습니다.");
      else if (!parsed && !data.verified) setError("메일에 담긴 인증 링크를 다시 열어 주세요.");
    }
    load().catch((cause) => { if (alive) setError(cause.message); }).finally(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, []);
  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!code || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/pro/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, oobCode: code }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok || data.verified !== true) throw Error(data.error ?? "이메일을 확인하지 못했습니다.");
      setVerified(true); setCode(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  if (!ready) return <p className="email-verify-message" role="status">등록한 계정을 확인하고 있습니다.</p>;
  if (verified) return <div className="email-verify-success" role="status"><strong>이메일 확인을 마쳤어요.</strong><p>{email}</p><p>기존 체험 기간과 등록한 관심 지역이 그대로 유지됩니다.</p><Link href="/pro#access">내 지역 리포트로 돌아가기 →</Link></div>;
  return <form onSubmit={verify}><label htmlFor="verify-email">등록한 이메일</label><input id="verify-email" type="email" autoComplete="email" inputMode="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required /><p className="email-verify-hint">메일을 요청한 브라우저에서 진행해 주세요.</p><button type="submit" disabled={!code || busy}>{busy ? "확인 중…" : "이메일 확인 완료하기 →"}</button>{error && <p className="email-verify-error" role="alert">{error}</p>}<p className="email-verify-hint">링크가 만료되었다면 <Link href="/pro#access">등록 정보에서 새 링크를 요청</Link>할 수 있습니다.</p></form>;
}
