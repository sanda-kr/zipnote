"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FileText, LockKeyhole } from "lucide-react";
import type { monthlyRegions } from "@/lib/monthly/regions";
import { AI_GUIDE_POLICY } from "@/lib/plans";
import styles from "./guide.module.css";

type GuideAccess = {
  enabled: boolean;
  authenticated: boolean;
  verified: boolean;
  creditAvailable: boolean;
  message: string;
  reports: { id: string; title: string; createdAt: string }[];
};
const reportId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(value);

function accessState(value: unknown): GuideAccess {
  if (!value || typeof value !== "object") throw new Error("이용권 정보를 읽지 못했습니다.");
  const source = value as Record<string, unknown>;
  if (typeof source.enabled !== "boolean") throw new Error("이용권 정보를 읽지 못했습니다.");
  const reports: GuideAccess["reports"] = Array.isArray(source.reports)
    ? source.reports.filter((entry): entry is GuideAccess["reports"][number] => Boolean(entry) && typeof entry === "object" && reportId(entry.id) && typeof entry.title === "string" && typeof entry.createdAt === "string")
    : [];
  return {
    enabled: source.enabled,
    authenticated: source.authenticated === true,
    verified: source.verified === true,
    creditAvailable: source.creditAvailable === true,
    message: typeof source.message === "string" ? source.message : "",
    reports,
  };
}

async function fetchAccess(signal?: AbortSignal): Promise<GuideAccess> {
  const response = await fetch("/api/pro/guide", { cache: "no-store", signal });
  if (!response.ok) throw new Error("현재 이용권 상태를 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.");
  return accessState(await response.json());
}

export function GuideBuilder({
  regions,
  edition,
}: {
  regions: typeof monthlyRegions;
  edition: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(["11440", "11200", ""]);
  const [purpose, setPurpose] = useState<"move" | "buy">("move");
  const [horizon, setHorizon] = useState<"6m" | "12m" | "24m">("6m");
  const [access, setAccess] = useState<GuideAccess | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const pending = useRef<{ input: string; requestId: string } | null>(null);
  const sending = useRef(false);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      setAccess(await fetchAccess(signal));
    } catch (error) {
      if (signal?.aborted) return;
      setAccess(null);
      setFeedback(error instanceof Error ? error.message : "이용권 상태를 확인하지 못했습니다.");
    } finally {
      if (!signal?.aborted) setChecking(false);
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetchAccess(controller.signal)
      .then((value) => { if (!controller.signal.aborted) setAccess(value); })
      .catch((error) => { if (!controller.signal.aborted) setFeedback(error instanceof Error ? error.message : "이용권 상태를 확인하지 못했습니다."); })
      .finally(() => { if (!controller.signal.aborted) setChecking(false); });
    return () => controller.abort();
  }, []);
  const choices = selected
    .map((code) => regions.find((region) => region.code === code))
    .filter((region): region is (typeof regions)[number] => Boolean(region));
  const valid = choices.length >= AI_GUIDE_POLICY.minimumRegions && new Set(choices.map((choice) => choice.code)).size === choices.length;
  const ready = access?.enabled && access.authenticated && access.verified && access.creditAvailable;

  async function generate() {
    if (!ready || !valid || sending.current) return;
    sending.current = true;
    setBusy(true);
    setFeedback("공식 자료와 실거래를 확인해 가이드를 작성하고 있습니다.");
    const input = { regions: choices.map((choice) => choice.code), purpose, horizon };
    const key = JSON.stringify(input);
    try {
      if (pending.current?.input !== key) pending.current = { input: key, requestId: crypto.randomUUID() };
      const response = await fetch("/api/pro/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, requestId: pending.current.requestId }),
      });
      const payload = await response.json() as { id?: unknown; error?: unknown; jobId?: unknown };
      if (response.ok && reportId(payload.id)) {
        setFeedback("가이드가 완성되었습니다. 보고서를 열고 있습니다.");
        router.push(`/guide/${payload.id}`);
        return;
      }
      if (response.status === 409 && payload.jobId) {
        setFeedback(typeof payload.error === "string" ? payload.error : "이미 가이드를 만들고 있습니다. 잠시 후 상태를 다시 확인해 주세요.");
      } else {
        setFeedback(typeof payload.error === "string" ? payload.error : "생성 결과를 확인하지 못했습니다. 이용권 상태를 확인한 뒤 다시 시도해 주세요.");
      }
      setChecking(true);
      await refresh();
    } catch {
      setFeedback("연결이 끊겨 결과를 확인하지 못했습니다. 아래에서 완성된 보고서를 확인하거나 같은 조건으로 다시 시도해 주세요.");
      setChecking(true);
      await refresh();
    } finally {
      setBusy(false);
      sending.current = false;
    }
  }

  const stateTitle = checking
    ? "이용권 확인 중"
    : !access?.enabled
      ? "AI 보고서 생성 준비 중"
      : !access.authenticated || !access.verified
        ? "이메일 인증이 필요합니다"
        : !access.creditAvailable
          ? "사용 가능한 크레딧을 확인해 주세요"
          : "AI 가이드 1크레딧을 사용할 수 있어요";
  const stateMessage = !access?.enabled
    ? "이메일 인증과 크레딧 확인이 연결되면 생성할 수 있습니다. 지금은 보고서 구성과 실제 공개 예시를 확인해 보세요."
    : !access.authenticated || !access.verified
      ? "이메일 소유 확인을 마친 이용권에서 가이드를 만들 수 있습니다. 체험·이용권 화면에서 인증을 완료해 주세요."
      : access.creditAvailable
        ? "선택한 조건의 가이드 한 건이 완성되면 1크레딧을 사용합니다. 같은 버전의 재열람·다운로드에는 추가 차감이 없습니다."
        : access.message || "이번 이용 기간에 남은 크레딧이 없습니다. 완성한 가이드는 아래에서 다시 읽을 수 있습니다.";

  return (
    <div className={styles.builder}>
      <section className={styles.selection} aria-labelledby="selection-heading">
        <p className={styles.eyebrow}>01 / YOUR REGIONS</p>
        <h2 id="selection-heading">비교할 지역을 골라보세요.</h2>
        <p className={styles.help}>서울 25개 자치구 중 2~3곳. 아래 마포·성동은 예시 선택입니다. 직접 선택한 지역과 조건으로 보고서를 만들며, 보유 자산으로 추정하지 않습니다.</p>
        <fieldset className={styles.purpose} disabled={busy}>
          <legend>어떤 결정을 준비하고 있나요?</legend>
          <label><input type="radio" name="purpose" value="move" checked={purpose === "move"} onChange={() => setPurpose("move")} />이사할 동네 비교</label>
          <label><input type="radio" name="purpose" value="buy" checked={purpose === "buy"} onChange={() => setPurpose("buy")} />매수 후보 지역 비교</label>
        </fieldset>
        <div className={styles.regionFields}>
          {selected.map((code, index) => (
            <div key={index}>
              <label htmlFor={`guide-region-${index}`}>관심 지역 {index + 1}<span>{index === 2 ? "선택" : "필수"}</span></label>
              <select
                id={`guide-region-${index}`}
                value={code}
                disabled={busy}
                onChange={(event) => setSelected((current) => current.map((value, position) => position === index ? event.target.value : value))}
              >
                <option value="">{index === 2 ? "추가하지 않음" : "지역을 선택하세요"}</option>
                {regions.map((region) => <option key={region.code} value={region.code} disabled={selected.some((value, position) => position !== index && value === region.code)}>{region.label}</option>)}
              </select>
            </div>
          ))}
          <div>
            <label htmlFor="guide-horizon">검토 기간<span>직접 선택한 가정</span></label>
            <select id="guide-horizon" value={horizon} disabled={busy} onChange={(event) => setHorizon(event.target.value as "6m" | "12m" | "24m")}>
              <option value="6m">6개월 안에 검토</option>
              <option value="12m">1년 안에 검토</option>
              <option value="24m">2년 안에 검토</option>
            </select>
          </div>
        </div>
        <div className={styles.generationState}>
          <LockKeyhole size={18} aria-hidden="true" />
          <p><strong>{stateTitle}</strong><span>{stateMessage}</span></p>
        </div>
        {access?.enabled && (!access.authenticated || !access.verified) && <Link className={styles.verifyLink} href="/pro#access">이메일 인증·이용권 확인 <ArrowRight size={15} aria-hidden="true" /></Link>}
        <button className={`${styles.generateButton} ${!ready || !valid ? styles.disabledButton : ""}`} type="button" disabled={!ready || !valid || busy || checking} onClick={() => void generate()} aria-describedby="generation-note">
          {busy ? "가이드를 작성하고 있습니다" : ready ? "AI 가이드 만들기" : checking ? "이용권 확인 중" : access?.enabled ? !access.verified || !access.authenticated ? "이메일 인증 후 이용할 수 있어요" : "사용 가능한 크레딧이 없습니다" : "AI 보고서 생성 준비 중"}<span>1크레딧</span>
        </button>
        <p id="generation-note" className={styles.fine}>{ready ? "완성 전에는 화면을 열어두세요. 생성이 실패하면 크레딧을 다시 사용할 수 있습니다." : "생성 가능한 이용권이 확인되기 전에는 요청을 보내거나 크레딧을 차감하지 않습니다."}</p>
        <div className={styles.feedback} role="status" aria-live="polite">{feedback}</div>
        <button className={styles.refreshButton} type="button" disabled={checking || busy} onClick={() => { setFeedback(""); setChecking(true); void refresh(); }}>이용권·완성된 보고서 다시 확인</button>
        {Boolean(access?.reports.length) && <section className={styles.ownedReports} aria-labelledby="owned-guides-heading"><h3 id="owned-guides-heading">내가 만든 가이드</h3>{access!.reports.map((report) => <Link key={report.id} href={`/guide/${report.id}`}><span>{report.title}</span><ArrowRight size={15} aria-hidden="true" /></Link>)}</section>}
      </section>

      <aside className={styles.outline} aria-labelledby="outline-heading">
        <div className={styles.outlineTop}><FileText size={21} aria-hidden="true" /><span>REPORT OUTLINE</span></div>
        <p className={styles.eyebrow}>구성 미리보기 · 생성된 보고서 아님</p>
        <h2 id="outline-heading">나의 {purpose === "move" ? "이사" : "매수"} 리서치 가이드</h2>
        <p className={styles.chosenRegions} aria-live="polite">{valid ? choices.map((choice) => choice.label.replace("서울 ", "")).join(" · ") : "서로 다른 관심 지역을 두 곳 이상 골라주세요."}</p>
        <ol className={styles.outlineList}>
          <li><span>01</span><div><strong>비교의 핵심</strong><small>같은 기준에서 먼저 확인할 차이</small></div></li>
          <li><span>02</span><div><strong>실거래와 거래 구성</strong><small>계약 기간·면적·단지별 근거</small></div></li>
          <li><span>03</span><div><strong>정비사업과 최근 소식</strong><small>공식 진행 단계·날짜·원문 링크</small></div></li>
          <li><span>04</span><div><strong>조건별 시나리오</strong><small>확인된 사실과 AI 해석 구분</small></div></li>
          <li><span>05</span><div><strong>다음에 확인할 질문</strong><small>임장·원문 조회·후보 단지 비교</small></div></li>
        </ol>
        <div className={styles.regionLinks}>
          <h3>선택 지역의 월간 보고서 먼저 읽기</h3>
          {choices.map((choice) => <Link key={choice.code} href={`/monthly/${edition}/${choice.code}`}>{choice.label} <ArrowRight size={15} aria-hidden="true" /></Link>)}
        </div>
      </aside>
    </div>
  );
}
