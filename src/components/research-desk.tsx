"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  Search,
  Check,
  Printer,
  TrendingUp,
} from "lucide-react";
import type { Brief } from "@/lib/research/library";
import { monthlyPayment, type Choice } from "@/lib/research/model";
import { districts, sourceUrl, money, kstDate } from "@/lib/market/seoul";
const settings = "zipnote.research.profile.v1",
  marksKey = "zipnote.research.read.v1";
type Mark = { issue: string; mid: number; count: number };
type Budget = { cash: string; interest: string; years: string };
const initialBudget: Budget = { cash: "50000", interest: "4", years: "30" };
const number = (v: number) =>
  v.toLocaleString("ko-KR", { maximumFractionDigits: 1 });
const won = (n: number) => (n === 0 ? "0원" : money(n));
const date = (v: string) => v.slice(5).replace("-", ".");
function saved(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function put(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
function validBudget(b: Budget) {
  return (
    b.cash !== "" &&
    b.interest !== "" &&
    /^\d+(\.\d+)?$/.test(b.cash) &&
    Number(b.cash) <= 10000000 &&
    Number.isFinite(Number(b.interest)) &&
    Number(b.interest) >= 0 &&
    Number(b.interest) <= 30 &&
    ["10", "20", "30", "40"].includes(b.years)
  );
}
async function fetchBrief(
  ids: string[],
  notice: string | null,
  signal?: AbortSignal,
): Promise<Brief> {
  const q = new URLSearchParams({ ids: ids.join(",") });
  if (notice) q.set("notice", notice);
  const r = await fetch("/api/research?" + q, { signal, cache: "no-store" });
  const v = await r.json();
  if (!r.ok) throw Error(v.error);
  return v;
}
export function ResearchDesk({
  first,
  options,
  district,
  notice,
}: {
  first: Brief;
  options: Choice[];
  district: string;
  notice: string | null;
}) {
  const [report, setReport] = useState(first),
    [ids, setIds] = useState(first.groups.map((g) => g.id)),
    [area, setArea] = useState(district),
    [query, setQuery] = useState(""),
    [found, setFound] = useState(options),
    [budget, setBudget] = useState(initialBudget),
    [marks, setMarks] = useState<Record<string, Mark>>({}),
    [pro, setPro] = useState(false),
    [ready, setReady] = useState(false),
    [status, setStatus] = useState(""),
    [loading, setLoading] = useState(false),
    [searching, setSearching] = useState(false),
    [searchError, setSearchError] = useState(false),
    [gate, setGate] = useState(false);
  const firstIds = useRef(first.groups.map((g) => g.id));
  useEffect(() => {
    let live = true;
    async function init() {
      let full = false;
      try {
        const resp = await fetch("/api/pro/pass", { cache: "no-store" });
        if (!resp.ok) throw Error();
        const a = await resp.json();
        full = ["trial", "pro"].includes(a.plan);
      } catch {
        if (live) setStatus("이용권을 확인할 수 없어 한 곳만 표시합니다.");
      }
      if (!live) return;
      setPro(full);
      const profile = saved(settings),
        read = saved(marksKey);
      if (
        profile?.budget &&
        ["cash", "interest", "years"].every(
          (k) => typeof profile.budget[k] === "string",
        ) &&
        validBudget(profile.budget)
      )
        setBudget(profile.budget);
      if (read && typeof read === "object") setMarks(read);
      if (!district && Array.isArray(profile?.ids)) {
        const restored = profile.ids
          .filter(
            (v: unknown) => typeof v === "string" && /^[a-f0-9]{20}$/.test(v),
          )
          .slice(0, full ? 3 : 1);
        if (restored.length) setIds(restored);
      }
      setReady(true);
    }
    init();
    return () => {
      live = false;
    };
  }, [district]);
  useEffect(() => {
    if (!ready) return;
    const c = new AbortController();
    let live = true;
    const matchesFirst =
      ids.length === first.groups.length &&
      ids.every((id, i) => id === first.groups[i].id);
    const result = matchesFirst
      ? Promise.resolve(first)
      : fetchBrief(ids, notice, c.signal);
    result
      .then((v) => {
        if (live) {
          setReport(v);
          setLoading(false);
        }
      })
      .catch((e) => {
        if (live) {
          setStatus(e.message);
          setLoading(false);
        }
      });
    return () => {
      live = false;
      c.abort();
    };
  }, [ready, ids, notice, first]);
  useEffect(() => {
    const c = new AbortController();
    let live = true;
    if (query === "" && area === district) {
      // The server already supplied the default results, including district filters.
      Promise.resolve().then(() => {
        if (!live) return;
        setFound(options);
        setSearchError(false);
        setSearching(false);
      });
      return () => {
        live = false;
      };
    }
    const timer = setTimeout(() => {
      setSearching(true);
      setSearchError(false);
      fetch(
        "/api/research?" + new URLSearchParams({ q: query, district: area }),
        { signal: c.signal },
      )
        .then(async (r) => {
          if (!r.ok) throw Error();
          return r.json();
        })
        .then((v) => {
          if (live) {
            setFound(v);
            setSearching(false);
          }
        })
        .catch(() => {
          if (live) {
            setSearchError(true);
            setSearching(false);
          }
        });
    }, 180);
    return () => {
      live = false;
      c.abort();
      clearTimeout(timer);
    };
  }, [area, query, district, options]);
  const selected = report.groups,
    valid = validBudget(budget),
    settled =
      !loading &&
      ids.every(
        (id) =>
          selected.some((g) => g.id === id) || report.missing.includes(id),
      ) &&
      selected.every((g) => ids.includes(g.id));
  function choose(id: string, add: boolean) {
    if (add && !pro) {
      setGate(true);
      return;
    }
    if (add && ids.length >= 3) {
      setStatus("후보 세 곳 중 한 곳을 지운 뒤 추가해 주세요.");
      return;
    }
    setGate(false);
    setStatus("");
    setLoading(true);
    setIds((v) => (add ? [...v.filter((x) => x !== id), id] : [id]));
  }
  const mids = selected.map((g) => g.mid);
  const minPrice = Math.min(...mids),
    maxPrice = Math.max(...mids);
  const paymentAt = (price: number) =>
    monthlyPayment(
      Math.max(0, price - Number(budget.cash)),
      Number(budget.interest),
      Number(budget.years),
    );
  function remember() {
    if (!valid || !settled) return;
    const ok = put(settings, { ids, budget });
    setStatus(
      ok
        ? "이 브라우저에 후보와 자금 조건을 저장했습니다."
        : "이 브라우저가 저장을 허용하지 않습니다.",
    );
  }
  function mark() {
    const next = { ...marks };
    for (const g of selected)
      next[g.id] = { issue: report.issue, mid: g.mid, count: g.count };
    if (put(marksKey, next)) {
      setMarks(next);
      remember();
      setStatus(
        "오늘 확인한 가격과 거래 건수를 기록했습니다. 다음 방문에 비교할 수 있습니다.",
      );
    } else setStatus("이 브라우저가 저장을 허용하지 않습니다.");
  }
  return (
    <>
      <div className="research-strip">
        <span>
          기준호 <b>{report.issue}</b>
        </span>
        <span>
          서울시 공개 계약 <b>{number(report.totalDeals)}건</b>
        </span>
        <span>
          계약 기간{" "}
          <b>
            {report.start} ~ {report.end}
          </b>
        </span>
      </div>
      {selected[0] && (
        <div className="mobile-result">
          <div>
            <small>현재 선택 · 전용 {selected[0].band}㎡대</small>
            <b>
              {selected[0].name} · {won(selected[0].mid)}
            </b>
          </div>
          <a href="#my-results">결과 보기 ↓</a>
        </div>
      )}
      <div className="research-grid">
        <aside className="research-controls">
          <div className="control-body">
            <p className="eyebrow">관심 지역</p>
            <label>
              서울 자치구
              <select value={area} onChange={(e) => setArea(e.target.value)}>
                <option value="">서울 전체</option>
                {Object.entries(districts)
                  .sort((a, b) => a[1].localeCompare(b[1], "ko"))
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              단지·동·면적 검색
              <span className="search-wrap">
                <Search size={16} />
                <input
                  type="search"
                  value={query}
                  placeholder="예: 은마, 아현동, 84㎡"
                  onChange={(e) => setQuery(e.target.value)}
                />
              </span>
            </label>
            <div
              className="search-list"
              aria-label="단지 검색 결과"
              aria-busy={searching}
            >
              {searching ? (
                <p>단지를 찾는 중…</p>
              ) : searchError ? (
                <p role="alert">
                  검색을 불러오지 못했습니다. 조건을 바꿔 다시 시도해 주세요.
                </p>
              ) : found.length === 0 ? (
                <p>이번 12주에 해당 조건으로 공개된 계약이 없습니다.</p>
              ) : (
                found.map((g) => (
                  <div key={g.id} className="search-row">
                    <button
                      disabled={!ready}
                        onClick={() => choose(g.id, false)}
                      aria-label={g.name + " " + g.band + "㎡대 분석"}
                    >
                      <b>{g.name}</b>
                      <small>
                        {districts[g.code]} {g.dong} {g.lot} · {g.band}㎡대
                      </small>
                    </button>
                    <button
                      aria-label={g.name + " " + g.band + "㎡대 비교 추가"}
                      title="비교 후보 추가"
                      disabled={!ready || ids.includes(g.id)}
                      onClick={() => choose(g.id, true)}
                    >
                      {ids.includes(g.id) ? <Check size={16} /> : "+"}
                    </button>
                  </div>
                ))
              )}
            </div>
            {gate && (
              <p className="hint" role="status">
                두 번째 후보부터 세 곳을 나란히 볼 수 있어요.{" "}
                <Link href="/pro#access">7일 무료 체험 →</Link>
              </p>
            )}
          </div>
          <div className="control-body">
            <p className="eyebrow">자금 시나리오</p>
            <label>
              가용 현금 (만원)
              <input
                type="number"
                inputMode="decimal"
                min="0"
                max="10000000"
                value={budget.cash}
                onChange={(e) => setBudget({ ...budget, cash: e.target.value })}
              />
            </label>
            <div className="fields">
              <label>
                가정 금리 (%)
                <input
                  type="number"
                  min="0"
                  max="30"
                  step=".1"
                  value={budget.interest}
                  onChange={(e) =>
                    setBudget({ ...budget, interest: e.target.value })
                  }
                />
              </label>
              <label>
                상환 기간
                <select
                  value={budget.years}
                  onChange={(e) =>
                    setBudget({ ...budget, years: e.target.value })
                  }
                >
                  {["10", "20", "30", "40"].map((y) => (
                    <option key={y} value={y}>
                      {y}년
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {!valid && (
              <p role="alert">
                현금은 0~1천억 원, 금리는 0~30% 범위로 입력해 주세요.
              </p>
            )}
            <button
              className="save-btn"
              disabled={!ready || !settled || !valid}
              onClick={remember}
            >
              <Bookmark size={15} />내 조건 저장
            </button>
          </div>
        </aside>
        <article className="research-content" id="my-results">
          <header className="result-head">
            <div>
              <p className="eyebrow">나의 비교표</p>
              <h2>관심 후보 {selected.length}곳</h2>
            </div>
            {pro ? (
              <button
                disabled={!settled || !valid}
                onClick={() => window.print()}
              >
                <Printer size={16} /> 인쇄·PDF
              </button>
            ) : (
              <Link href="/pro">
                Pro 체험 <ArrowRight size={15} />
              </Link>
            )}
          </header>
          <p className="live-message" role="status">
            {loading ? "선택한 후보를 불러오고 있습니다." : status}
          </p>
          {report.missing.length > 0 && (
            <p className="hint">
              저장한 후보 {report.missing.length}곳은 이번 계약 기간에 자료가
              없습니다.{" "}
              <button
                onClick={() =>
                  setIds(
                    selected.length
                      ? selected.map((g) => g.id)
                      : firstIds.current,
                  )
                }
              >
                현재 자료로 다시 선택
              </button>
            </p>
          )}
          {selected.length > 1 && (
            <div className="compare-scroll">
              <p className="spread">
                <b>두 가격의 간격 {won(maxPrice - minPrice)}</b>
                {valid && (
                  <span>
                    {" "}
                    같은 현금 조건에서 가장 높은 후보와 낮은 후보의 월 원리금
                    차이는 약{" "}
                    {number(
                      Math.round(paymentAt(maxPrice) - paymentAt(minPrice)),
                    )}
                    만 원입니다.
                  </span>
                )}
              </p>
              <table aria-label="후보 자금 비교">
                <thead>
                  <tr>
                    <th>내 후보</th>
                    <th>12주 중앙값</th>
                    <th>현금 부족액</th>
                  </tr>
                </thead>
                <tbody>
                  {selected.map((g) => (
                    <tr key={g.id}>
                      <th>
                        {g.name} {g.band}㎡대
                      </th>
                      <td>{won(g.mid)}</td>
                      <td>
                        {valid
                          ? won(Math.max(0, g.mid - Number(budget.cash)))
                          : "입력 확인"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {selected.map((g) => {
            const gap = Math.max(0, g.mid - Number(budget.cash));
            const mark = marks[g.id];
            return (
              <section className="unit-report" key={g.id}>
                <header>
                  <div>
                    <small>
                      {districts[g.code]} · {g.dong} {g.lot}
                    </small>
                    <h3>
                      {g.name} <span>전용 {g.band}㎡대</span>
                    </h3>
                  </div>
                  {ids.length > 1 && (
                    <button
                      aria-label={g.name + " 후보 삭제"}
                      onClick={() =>
                        setIds((v) => v.filter((id) => id !== g.id))
                      }
                    >
                      삭제
                    </button>
                  )}
                </header>
                <div className="value-grid">
                  <div>
                    <small>12주 계약 중앙값</small>
                    <strong>{won(g.mid)}</strong>
                    <span>일반 매매 {g.count}건</span>
                  </div>
                  <div>
                    <small>가용 현금과의 차이</small>
                    <strong>
                      {valid ? won(Math.abs(g.mid - Number(budget.cash))) : "—"}
                    </strong>
                    <span>
                      {valid
                        ? gap
                          ? "추가로 필요한 금액"
                          : "현금 잔액"
                        : "입력 확인"}
                    </span>
                  </div>
                  <div>
                    <small>예상 월 원리금</small>
                    <strong>
                      {valid
                        ? number(
                            Math.round(
                              monthlyPayment(
                                gap,
                                Number(budget.interest),
                                Number(budget.years),
                              ),
                            ),
                          ) + "만 원"
                        : "—"}
                    </strong>
                    <span>
                      연 {budget.interest}% · {budget.years}년 가정
                    </span>
                  </div>
                </div>
                <p className="print-budget">
                  가용 현금 {valid ? won(Number(budget.cash)) : "입력 확인"} ·
                  세금과 중개비 제외 · 부족액 전액을 원리금균등으로 빌린
                  가정이며 실제 대출 한도는 별도입니다.
                </p>
                <div className="deal-chart">
                  <div>
                    <b>주간 계약 건수</b>
                    <small>
                      {date(report.start)} — {date(report.end)}
                    </small>
                  </div>
                  <div
                    className="bars"
                    aria-label={"주간 거래량 " + g.weeks.join(", ")}
                  >
                    {g.weeks.map((v, i) => (
                      <div key={i}>
                        <small>{v}</small>
                        <i
                          style={{
                            height:
                              (v
                                ? Math.max(
                                    3,
                                    (v / Math.max(...g.weeks, 1)) * 52,
                                  )
                                : 1) + "px",
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <p className="fact">
                  <TrendingUp size={17} />
                  <span>
                    마지막 주 계약 <b>{g.newWeek}건</b>.{" "}
                    {g.prior == null
                      ? "이전 호 같은 면적대에 비교할 계약이 없습니다."
                      : g.mid === g.prior
                        ? "이전 호와 12주 중앙값이 같습니다."
                        : "이전 호의 12주 중앙값보다 " +
                          won(Math.abs(g.mid - g.prior)) +
                          (g.mid > g.prior ? " 높습니다." : " 낮습니다.")}
                  </span>
                </p>
                <p className="caption">
                  계약 범위 {won(g.low)} ~ {won(g.high)}.{" "}
                  {g.count === 1
                    ? "1건만 확인돼 대표 가격으로 보기 어렵습니다."
                    : "층·거래 구성과 신고 시차에 따라 중앙값이 달라집니다."}
                </p>
                <details open>
                  <summary>최근 실제 계약 {g.latest.length}건</summary>
                  <table>
                    <thead>
                      <tr>
                        <th>계약일</th>
                        <th>전용면적</th>
                        <th>층</th>
                        <th>거래금액</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.latest.map((d, i) => (
                        <tr key={i}>
                          <td>{d.day.slice(2).replaceAll("-", ".")}</td>
                          <td>{d.area}㎡</td>
                          <td>{d.floor ?? "미공개"}</td>
                          <td>{won(d.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
                {pro && (
                  <p className="read-delta">
                    <Bookmark size={15} />{" "}
                    {mark
                      ? mark.issue +
                        " 기준 저장 이후 중앙값 " +
                        (mark.mid === g.mid
                          ? "동일"
                          : won(Math.abs(g.mid - mark.mid)) +
                            (g.mid > mark.mid ? " 증가" : " 감소")) +
                        " · 계약 " +
                        (g.count - mark.count >= 0 ? "+" : "") +
                        (g.count - mark.count) +
                        "건"
                      : "아래에서 확인 기록을 남기면 다음 방문 때 바뀐 숫자를 비교합니다."}
                  </p>
                )}
              </section>
            );
          })}
          {pro && selected.length > 0 && (
            <button
              className="action mark"
              disabled={!settled || !valid}
              onClick={mark}
            >
              지금 비교표를 확인 기록으로 저장
            </button>
          )}
          <section className="related-notices">
            <h3>함께 확인할 청약</h3>
            <p className="caption">
              관심 자치구의 접수 예정·진행 공고와 직접 고른 공고입니다. 공고
              확인 {report.checkedCalendar}.
            </p>
            {report.notices.length ? (
              report.notices.map((n) => (
                <div key={n.id}>
                  <Link href={"/calendar/" + n.id}>{n.name} ↗</Link>
                  <p>
                    {n.stages
                      .map(
                        (s) =>
                          s.type +
                          " " +
                          s.start +
                          (s.end !== s.start ? " ~ " + s.end : ""),
                      )
                      .join(" · ")}
                  </p>
                  {n.rental && (
                    <p>
                      공고 기본조건 예시 · 보증금 {number(n.rental.deposit)}원 /
                      월 {number(n.rental.rent)}원
                    </p>
                  )}
                  {n.sale && (
                    <p>
                      {n.sale.name} 최고 공급가 {won(n.sale.maxPrice!)}
                      {valid
                        ? " · 현금 부족액 " +
                          won(
                            Math.max(0, n.sale.maxPrice! - Number(budget.cash)),
                          )
                        : ""}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <p>
                확인된 공고가 없습니다.{" "}
                <Link href="/calendar">전국 청약 캘린더 열기 →</Link>
              </p>
            )}
          </section>
          <footer className="research-source">
            자료 확인 {kstDate(report.checked)} · 취소·권리거래 제외 · 전용면적
            1㎡ 단위로 묶었습니다. <a href={sourceUrl}>서울시 실거래 원문 ↗</a>{" "}
            · <Link href={"/weekly/" + report.issue}>이번 주 정책·금리 ↗</Link>
          </footer>
        </article>
      </div>
    </>
  );
}
