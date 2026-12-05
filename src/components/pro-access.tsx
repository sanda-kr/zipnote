"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import config from "@/lib/research/firebase-web.json";
import type { Access } from "@/lib/research/pass";
const storage = "zipnote.research.pass.v1";
const empty: Access = { plan: "free", expiry: null, interested: false };
async function call(
  action: string,
  body: Record<string, unknown> = {},
): Promise<Access> {
  const r = await fetch("/api/pro/pass", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...body }),
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
export function ProAccess() {
  const [state, setState] = useState<Access | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [code, setCode] = useState(""),
    [backup, setBackup] = useState(""),
    [show, setShow] = useState(false);
  useEffect(() => {
    let alive = true;
    async function init() {
      const r = await fetch("/api/pro/pass", { cache: "no-store" });
      if (!r.ok) throw Error("상태를 읽지 못했습니다. 새로고침해 주세요.");
      let s = await r.json();
      const saved = localStorage.getItem(storage);
      if (saved && s.plan === "free") {
        try {
          s = await call("restore", { pass: saved });
        } catch {
          /* A previously interrupted signup can resume below. */
        }
      }
      if (alive) {
        setState(s);
        setBackup(saved ?? "");
      }
    }
    init().catch((e) => {
      if (alive) setError(e.message);
    });
    return () => {
      alive = false;
    };
  }, []);
  async function apply(action: "start" | "restore" | "interest" | "leave") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (action === "interest") {
        setState(await call("interest", { enabled: !state?.interested }));
        return;
      }
      if (action === "leave") {
        await call("leave");
        localStorage.removeItem(storage);
        setBackup("");
        setShow(false);
        setState(empty);
        return;
      }
      let pass =
        action === "restore" ? code.trim() : localStorage.getItem(storage);
      if (action === "restore" && !/^zn_[0-9a-f]{64}$/.test(pass ?? ""))
        throw Error("zn_으로 시작하는 복구코드 전체를 입력해 주세요.");
      if (!pass) {
        pass =
          "zn_" +
          Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) =>
            x.toString(16).padStart(2, "0"),
          ).join("");
        localStorage.setItem(storage, pass);
      }
      let s: Access;
      if (action === "restore") s = await call("restore", { pass });
      else {
        const user = await fetch(
          "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" +
            config.apiKey,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ returnSecureToken: true }),
          },
        );
        if (!user.ok)
          throw Error(
            "체험 발급 요청이 지연되고 있습니다. 잠시 뒤 다시 시도해 주세요.",
          );
        const u = await user.json();
        s = await call("start", { pass, idToken: u.idToken, uid: u.localId });
      }
      localStorage.setItem(storage, pass);
      setBackup(pass);
      setState(s);
      setCode("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  const active = state?.plan === "trial" || state?.plan === "pro";
  return (
    <section className="offer-box" id="access">
      <p className="eyebrow">집노트 Pro</p>
      <h2>
        {active
          ? "내 이용권"
          : state?.plan === "expired"
            ? "체험 기간이 끝났습니다"
            : "7일간 내 후보를 비교해 보세요"}
      </h2>
      {state?.expiry && (
        <p>
          이용 기한{" "}
          {new Intl.DateTimeFormat("ko-KR", {
            dateStyle: "long",
            timeStyle: "short",
            timeZone: "Asia/Seoul",
          }).format(new Date(state.expiry))}{" "}
          (한국시간)
        </p>
      )}
      {state?.plan === "free" && (
        <>
          <p>
            이름이나 카드번호 없이 시작합니다. 체험이 끝나면 무료 열람으로
            돌아갑니다.
          </p>
          <button
            className="action"
            disabled={busy}
            onClick={() => apply("start")}
          >
            7일 무료 체험 시작
          </button>
        </>
      )}
      {active && (
        <Link className="action" href="/research">
          내 후보 비교하러 가기 →
        </Link>
      )}
      {state && state.plan !== "free" && (
        <>
          <div className="interest">
            <h3>정식 출시 때도 쓰고 싶으신가요?</h3>
            <p>
              예정 가격은 월 19,900원입니다. 관심을 등록하면 출시 소식을 이
              화면에서 확인할 수 있습니다. 청구나 자동 갱신은 없습니다.
            </p>
            <button disabled={busy} onClick={() => apply("interest")}>
              {state.interested
                ? "관심 등록 취소"
                : "월 19,900원 출시 관심 등록"}
            </button>
            {state.interested && (
              <span role="status"> 출시 관심을 기록했습니다.</span>
            )}
          </div>
          <details>
            <summary>다른 기기에서 내 이용권 열기</summary>
            <p>
              복구코드는 이용권을 여는 열쇠입니다. 본인 기기에만 보관하세요.
              저장한 단지와 예산은 이 브라우저에 남습니다.
            </p>
            {backup && (
              <>
                <button onClick={() => setShow(!show)}>
                  {show ? "복구코드 숨기기" : "내 복구코드 보기"}
                </button>
                {show && (
                  <input
                    aria-label="내 복구코드"
                    value={backup}
                    readOnly
                    onFocus={(e) => e.target.select()}
                  />
                )}
              </>
            )}
            <button disabled={busy} onClick={() => apply("leave")}>
              이 기기에서 이용권 닫기
            </button>
          </details>
        </>
      )}
      {state?.plan === "free" && (
        <details>
          <summary>기존 이용권 복구하기</summary>
          <label>
            복구코드
            <input
              type="password"
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <button disabled={busy} onClick={() => apply("restore")}>
            이용권 열기
          </button>
        </details>
      )}
      {!state && !error && <p role="status">이용권을 확인하고 있습니다.</p>}
      {busy && <p role="status">처리 중…</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
