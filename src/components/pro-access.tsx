"use client";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, CreditCard, Mail } from "lucide-react";
import config from "@/lib/research/firebase-web.json";
import type { Access } from "@/lib/research/pass";
import type { Customer } from "@/lib/research/customer";
import { enrollment, PRIVACY_VERSION } from "@/lib/research/trial-policy";
import { monthlyRegions } from "@/lib/monthly/regions";
import styles from "./pro-access.module.css";

const storage = "zipnote.research.pass.v1";
const pendingIdentity = "zipnote.customer.pending.v1";
type View = Access & {
  customer: Customer | null;
  customerSession: boolean;
  customerError?: string | null;
};
const empty: View = { plan: "free", expiry: null, interested: false, customer: null, customerSession: false };
async function call(action: string, body: Record<string, unknown> = {}): Promise<Partial<View> & Access> {
  const response = await fetch("/api/pro/pass", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...body }),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error ?? "요청을 완료하지 못했습니다.");
  return data;
}
function savedPass() {
  try { return localStorage.getItem(storage); } catch { return null; }
}
function rememberPass(pass: string) {
  try { localStorage.setItem(storage, pass); }
  catch { throw Error("복구코드를 안전하게 보관할 수 있도록 브라우저의 사이트 저장을 허용해 주세요."); }
}
function clearPending() {
  try { sessionStorage.removeItem(pendingIdentity); } catch { /* The secure cookie is authoritative after a response. */ }
}

export function ProAccess({
  compact = false,
  regions = monthlyRegions,
}: {
  compact?: boolean;
  regions?: { code: string; label: string }[];
}) {
  const formId = useId();
  const working = useRef(false);
  const [state, setState] = useState<View | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [interestRegions, setInterestRegions] = useState<string[]>([""]);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [monthlyReportOptIn, setMonthlyReportOptIn] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState("");
  const [show, setShow] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState("");
  const [loginEnabled, setLoginEnabled] = useState(false);
  const registeredEmail = state?.customer?.email;
  const hasCustomerSession = state?.customerSession;

  useEffect(() => {
    if (!registeredEmail || !hasCustomerSession) return;
    let alive = true;
    fetch("/api/pro/verify", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw Error(result.error ?? "이메일 확인 상태를 읽지 못했습니다.");
        if (alive) {
          setVerifiedEmail(result.verified === true && result.email === registeredEmail ? registeredEmail : null);
          setVerificationError("");
        }
      })
      .catch((cause) => { if (alive) setVerificationError(cause instanceof Error ? cause.message : "이메일 확인 상태를 읽지 못했습니다."); });
    return () => { alive = false; };
  }, [registeredEmail, hasCustomerSession]);

  useEffect(() => {
    let alive = true;
    fetch("/api/pro/login", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : { enabled: false })
      .then((result) => { if (alive) setLoginEnabled(result.enabled === true); })
      .catch(() => undefined);
    async function init() {
      const response = await fetch("/api/pro/pass", { cache: "no-store" });
      if (!response.ok) throw Error("상태를 읽지 못했습니다. 새로고침해 주세요.");
      let view: View = { ...empty, ...(await response.json()) };
      const saved = savedPass();
      if (saved && /^zn_[0-9a-f]{64}$/.test(saved) && view.plan === "free" && !view.customerSession) {
        try { view = { ...view, ...(await call("restore", { pass: saved })) }; }
        catch { /* An interrupted initial signup resumes with the same code. */ }
      }
      if (alive) {
        setState(view);
        setBackup(saved ?? "");
      }
    }
    init().catch((cause) => { if (alive) setError(cause.message); });
    return () => { alive = false; };
  }, []);

  async function identity() {
    if (state?.customerSession) return undefined;
    let pending: string | null = null;
    try { pending = sessionStorage.getItem(pendingIdentity); } catch { /* Retry still uses the server cookie if present. */ }
    if (pending) return pending;
    const response = await fetch(
      "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + config.apiKey,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ returnSecureToken: true }) },
    );
    if (!response.ok) throw Error("체험 발급 요청이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.");
    const result = await response.json();
    if (typeof result.refreshToken !== "string") throw Error("인증 정보를 확인하지 못했습니다. 다시 시도해 주세요.");
    try { sessionStorage.setItem(pendingIdentity, result.refreshToken); } catch { /* The subsequent API response stores an HttpOnly session. */ }
    return result.refreshToken as string;
  }

  async function perform(action: string, body: Record<string, unknown> = {}) {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (action === "start" || action === "profile") {
        const form = { email, privacyAccepted, privacyVersion: PRIVACY_VERSION, interestRegions, monthlyReportOptIn, marketingOptIn };
        enrollment(form);
        let pass = savedPass() || backup;
        if (action === "start" && !/^zn_[0-9a-f]{64}$/.test(pass)) {
          pass = "zn_" + Array.from(crypto.getRandomValues(new Uint8Array(32)), (value) => value.toString(16).padStart(2, "0")).join("");
          rememberPass(pass);
          setBackup(pass);
        }
        const refreshToken = await identity();
        const result = await call(action, { ...form, ...(action === "start" ? { pass } : {}), ...(refreshToken ? { refreshToken } : {}) });
        clearPending();
        setState((previous) => ({ ...empty, ...previous, ...result }));
        setPrivacyAccepted(false);
        setEditing(false);
        setMessage(action === "start" ? "이메일과 관심 지역을 등록했습니다. Pro 비교 기능 1개월(30일) 무료 체험이 시작되었습니다. AI 가이드와 월간 이메일 발송은 준비 중입니다." : "이메일과 지역 리포트 수신 설정을 저장했습니다.");
        return;
      }
      if (action === "restore") {
        const pass = code.trim();
        if (!/^zn_[0-9a-f]{64}$/.test(pass)) throw Error("zn_으로 시작하는 복구코드 전체를 입력해 주세요.");
        const result = await call("restore", { pass });
        rememberPass(pass);
        setBackup(pass);
        setCode("");
        setState((previous) => ({ ...empty, ...previous, ...result }));
        setMessage("기존 이용권을 열었습니다. 이메일 관리 설정은 등록한 기기에서 확인할 수 있습니다.");
        return;
      }
      const result = await call(action, body);
      setState((previous) => ({ ...empty, ...previous, ...result }));
      if (action === "leave") {
        try { localStorage.removeItem(storage); } catch { /* The server session has already been closed. */ }
        clearPending();
        setBackup("");
        setShow(false);
        setEditing(false);
        setDeleting(false);
        setVerifiedEmail(null);
        setMessage("이 기기에서 로그아웃했습니다.");
      } else if (action === "delete-customer") {
        setDeleting(false);
        setEmail("");
        setInterestRegions([""]);
        setMonthlyReportOptIn(false);
        setMarketingOptIn(false);
        setPrivacyAccepted(false);
        setVerifiedEmail(null);
        setMessage("이메일·관심 지역·수신 동의 정보를 수신 목록에서 삭제했습니다. 인증 계정과 이용권은 유지됩니다.");
      } else {
        setMessage("선택한 내용을 저장했습니다.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "다시 시도해 주세요.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  function editProfile() {
    const customer = state?.customer;
    if (!customer) return;
    setEmail(customer.email);
    setInterestRegions(customer.interestRegions.length ? customer.interestRegions : [""]);
    setMonthlyReportOptIn(customer.monthlyReportOptIn);
    setMarketingOptIn(customer.marketingOptIn);
    setPrivacyAccepted(false);
    setEditing(true);
    setMessage("");
  }

  async function sendVerification() {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/pro/email-link", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error ?? "확인 링크를 보내지 못했습니다.");
      if (result.verified === true && registeredEmail) setVerifiedEmail(registeredEmail);
      setMessage(result.sent === true
        ? "이메일 확인 링크를 보냈습니다. 신청한 이 브라우저에서 링크를 열어주세요. 다시 요청하려면 1분 후 시도해 주세요."
        : "이메일 소유 확인이 완료되었습니다.");
      setVerificationError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "확인 링크를 보내지 못했습니다.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void perform(editing || (state && state.plan !== "free") ? "profile" : "start");
  }

  const active = state?.plan === "trial" || state?.plan === "pro";
  const showForm = editing || (!state?.customer && !state?.customerError);
  const customer = state?.customer;
  const verified = !!customer && (customer.emailVerified || verifiedEmail === customer.email);
  return (
    <section className={styles.card + (compact ? " " + styles.compact : "")} id="access" aria-labelledby={formId + "-title"}>
      <header className={styles.heading}>
        {!compact && <p className={styles.eyebrow}>ZIPNOTE · MONTHLY RESEARCH</p>}
        <h2 id={formId + "-title"}>
          {customer ? "내 지역 리포트" : active ? "관심 지역 리포트도 받아보세요" : state?.plan === "expired" ? "관심 지역 리포트 수신 설정" : compact ? "관심 지역부터 골라보세요" : "한 달, 관심 지역을 깊이 읽어보세요"}
        </h2>
        {!customer && <p className={styles.intro}>{state && state.plan !== "free" ? "기존 이용권의 기간을 유지한 채 관심 지역과 수신 정보를 등록합니다." : "이메일과 관심 지역을 등록하면 Pro 비교 기능을 1개월(30일) 무료로 이용할 수 있습니다. AI 가이드와 월간 이메일 발송은 준비 중입니다."}</p>}
        {state && (!state.customerSession || state.customerError) && <p className={styles.hint}>이미 이메일을 확인한 계정이 있나요? <Link className={styles.secondaryLink} href="/auth/login">{loginEnabled ? "이메일로 다시 로그인" : "이메일 재로그인 준비 중"}</Link></p>}
      </header>

      {customer && !editing && <div className={styles.summary}>
        <p className={styles.status}><CheckCircle2 size={15} aria-hidden /> 이메일·관심 지역 등록 완료</p>
        <p className={styles.email}>{customer.email}</p>
        <div className={styles.actions}>
          <span className={styles.status}>{verified ? "이메일 소유 확인 완료" : "이메일 소유 확인 필요"}</span>
          {!verified && <button className={styles.textButton} disabled={busy} onClick={sendVerification}>이메일 확인 링크 받기</button>}
        </div>
        {verificationError && <p className={styles.hint}>{verificationError}</p>}
        <div className={styles.tags}>
          {customer.interestRegions.map((region, index) => <span className={styles.tag} key={region}>
            {regions.find((option) => option.code === region)?.label ?? region}{index === 0 ? " · 기본" : ""}
          </span>)}
        </div>
        <div className={styles.delivery}>
          <strong>{customer.monthlyReportOptIn ? "월간 지역 리포트 수신 신청됨" : "월간 이메일 수신 중지"}</strong>
          <p>{customer.monthlyReportOptIn
            ? verified ? "월간 리포트 발송은 준비 중입니다. 지금은 웹에서 이번 달 리포트를 읽을 수 있습니다." : "이메일 소유 확인과 월간 발송 연결이 필요합니다. 지금은 웹에서 이번 달 리포트를 읽을 수 있습니다."
            : "이메일 수신을 중지해도 공개 지역 리포트는 계속 읽을 수 있습니다."}</p>
        </div>
        <Link className={styles.submit} href="/monthly">이번 달 지역 리포트 읽기 <ArrowRight size={16} aria-hidden /></Link>
        <div className={styles.actions}>
          <button className={styles.textButton} disabled={busy} onClick={editProfile}>관심 지역·수신 설정 변경</button>
          <button className={styles.textButton} disabled={busy} onClick={() => perform("marketing", { enabled: !customer.marketingOptIn })}>
            {customer.marketingOptIn ? "마케팅 수신 동의 철회" : "마케팅 소식 수신 동의"}
          </button>
        </div>
      </div>}

      {showForm && <form className={styles.form} onSubmit={submit}>
        {editing && <h3 className={styles.formTitle}>관심 지역과 수신 정보를 바꿉니다</h3>}
        <label className={styles.field} htmlFor={formId + "-email"}>
          이메일
          <input id={formId + "-email"} type="email" name="email" autoComplete="email" inputMode="email" placeholder="name@example.com" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required disabled={busy} readOnly={editing && verified} />
          {editing && verified && <span className={styles.hint}>인증한 이메일 변경은 SANDA 운영팀에 문의해 주세요.</span>}
        </label>
        <fieldset className={styles.regions} disabled={busy}>
          <legend>관심 지역 <span aria-hidden>·</span> 최대 3곳</legend>
          <div className={styles.regionRows}>
            {interestRegions.map((selected, index) => <div className={styles.regionRow} key={index}>
              <select value={selected} aria-label={"관심 지역 " + (index + 1) + (index === 0 ? " (기본)" : "")} onChange={(event) => setInterestRegions((previous) => previous.map((value, at) => at === index ? event.target.value : value))} required>
                <option value="">{index === 0 ? "기본 수신 지역 선택" : "비교할 지역 선택"}</option>
                {regions.map((region) => <option key={region.code} value={region.code} disabled={interestRegions.includes(region.code) && selected !== region.code}>{region.label}</option>)}
              </select>
              {index > 0 && <button type="button" aria-label={"관심 지역 " + (index + 1) + " 삭제"} onClick={() => setInterestRegions((previous) => previous.filter((_, at) => at !== index))}>삭제</button>}
            </div>)}
          </div>
          {interestRegions.length < 3 && <button className={styles.addRegion} type="button" onClick={() => setInterestRegions((previous) => [...previous, ""])}>+ 관심 지역 추가</button>}
          <p className={styles.hint}>서울 25개 구를 지원합니다. 첫 번째 지역이 기본 수신 지역입니다.</p>
        </fieldset>
        <div className={styles.consents}>
          <label className={styles.consent}>
            <input type="checkbox" checked={privacyAccepted} onChange={(event) => setPrivacyAccepted(event.target.checked)} required disabled={busy} />
            <span><strong>[필수] 이메일·관심 지역 수집 및 이용에 동의합니다.</strong><br />고객 등록·체험 관리·선택한 리포트 제공에 사용합니다. 수신 정보는 수신 등록 삭제 시까지, 인증 정보는 계정 유지 기간 동안 보관합니다. <Link href="/privacy" target="_blank" rel="noopener noreferrer">자세히 보기</Link></span>
          </label>
          <label className={styles.consent}>
            <input type="checkbox" checked={monthlyReportOptIn} onChange={(event) => setMonthlyReportOptIn(event.target.checked)} disabled={busy} />
            <span><strong>[선택] 관심 지역 리포트를 월 1회 이메일로 받겠습니다.</strong><br />발송 준비 중이며, 수신 신청과 이메일 확인 후 제공됩니다.</span>
          </label>
          <label className={styles.consent}>
            <input type="checkbox" checked={marketingOptIn} onChange={(event) => setMarketingOptIn(event.target.checked)} disabled={busy} />
            <span>[선택] 집노트 소식·혜택 이메일을 받겠습니다.</span>
          </label>
        </div>
        <button className={styles.submit} disabled={busy || !state} type="submit">
          {busy ? "저장하고 있습니다" : editing || (state && state.plan !== "free") ? "지역 리포트 수신 설정 저장" : "Pro 비교 1개월(30일) 무료 체험 시작"}
          {!busy && <ArrowRight size={16} aria-hidden />}
        </button>
        {editing && <button className={styles.textButton} type="button" disabled={busy} onClick={() => setEditing(false)}>변경 취소</button>}
        <p className={styles.fineprint}><span><CreditCard size={12} aria-hidden /> 카드 등록 없음</span><span><Check size={12} aria-hidden /> 자동 결제 없음</span><span><Mail size={12} aria-hidden /> 수신 설정 언제든 변경</span></p>
      </form>}

      {state?.expiry && <p className={styles.expiry}>
        {state.plan === "expired" ? "체험 종료" : "Pro 이용 기한"} · {new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Seoul" }).format(new Date(state.expiry))} (한국시간)
      </p>}
      {active && <p><Link className={styles.secondaryLink} href="/research">관심 단지 세 곳 비교도 이용하기 →</Link></p>}
      {message && <p className={styles.success} role="status">{message}</p>}
      {(error || state?.customerError) && <div className={styles.error} role="alert">
        {error || state?.customerError}
        {!state && <p><button type="button" className={styles.textButton} onClick={() => window.location.reload()}>다시 확인</button></p>}
      </div>}
      {!state && !error && <p className={styles.loading} role="status">이용권 상태를 확인하고 있습니다.</p>}

      {customer && !editing && <div className={styles.preferenceTools}>
        {!deleting ? <button className={styles.textButton} disabled={busy} onClick={() => setDeleting(true)}>이메일·관심 지역 수신 등록 삭제</button> : <div className={styles.deleteBox}>
          <p>수신 목록의 이메일·관심 지역·동의 정보를 삭제합니다. 이메일 확인을 마친 인증 계정의 이메일, 체험 시작·만료 기록과 비교표는 유지됩니다. 계정 전체 삭제는 SANDA 운영팀에 요청할 수 있습니다.</p>
          <div className={styles.actions}><button className={styles.textButton} disabled={busy} onClick={() => perform("delete-customer")}>수신 등록 삭제하기</button><button className={styles.textButton} disabled={busy} onClick={() => setDeleting(false)}>취소</button></div>
        </div>}
      </div>}

      {state && state.plan !== "free" && <details className={styles.recovery}>
        <summary>내 이용권 복구코드·출시 관심 관리</summary>
        <p>복구코드는 이용권을 여는 열쇠입니다. 본인 기기에 보관하세요. 수신 설정은 등록한 기기 또는 이메일 재로그인 후 관리할 수 있으며, 단지 비교표는 이 브라우저에 저장됩니다.</p>
        {backup && <><button type="button" onClick={() => setShow(!show)}>{show ? "복구코드 숨기기" : "내 복구코드 보기"}</button>{show && <input aria-label="내 복구코드" value={backup} readOnly onFocus={(event) => event.target.select()} />}</>}
        <p>Pro 정식 출시 가격은 월 19,800원입니다. 유료 결제는 준비 중이며, 출시 관심은 결제 신청이나 마케팅 수신 동의와 별개입니다.</p>
        {backup && <button disabled={busy} onClick={() => perform("interest", { enabled: !state.interested })}>{state.interested ? "출시 관심 취소" : "월 19,800원 출시 관심 등록"}</button>}
        {!backup && <p>이메일로 로그인한 기존 계정에 이용권이 연결되어 있습니다. 새로운 복구코드나 체험 기간을 발급하지 않습니다.</p>}
      </details>}

      {state?.plan === "free" && <details className={styles.recovery}>
        <summary>기존 이용권 복구하기</summary>
        <label htmlFor={formId + "-restore"}>복구코드</label>
        <input id={formId + "-restore"} type="password" autoComplete="off" value={code} onChange={(event) => setCode(event.target.value)} />
        <button disabled={busy} onClick={() => perform("restore")}>이용권 열기</button>
      </details>}
      {(state?.customerSession || (state && state.plan !== "free")) && <details className={styles.recovery}>
        <summary>이 기기에서 로그아웃</summary>
        <p>등록 정보 삭제와 로그아웃은 별개입니다. {loginEnabled ? <>이메일 확인을 마친 계정은 <Link href="/auth/login">이메일 링크로 다시 로그인</Link>할 수 있습니다.</> : <>이메일 재로그인은 준비 중입니다. 기존 이용권 복구코드를 보관하고, 고객 정보 관리 세션을 잃으면 <a href="mailto:official.sanda.kr@gmail.com">SANDA 운영팀</a>에 문의해 주세요.</>}</p>
        <button disabled={busy} onClick={() => perform("leave")}>이 기기에서 로그아웃하기</button>
      </details>}
    </section>
  );
}
