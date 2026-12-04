"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Info,
  LogOut,
  Plus,
  X,
} from "lucide-react";
import type {
  ActionResult,
  Complex,
  Report,
  WatchKind,
  WorkspaceData,
} from "@/lib/domain";
import {
  addWatchlist,
  removeWatchlist,
  saveReportFeedback,
  updatePreferences,
} from "@/lib/actions/workspace";
import { signOut } from "@/lib/actions/auth";
import { Brand } from "./brand";
import { districts } from "@/lib/market/seoul";
import { BriefingList } from "./briefing-list";
import { ReportReader, ReportsView } from "./reports-view";
import { SettingsView } from "./settings-view";
import { AddWatchlistDialog, WatchlistView } from "./watchlist-view";
import { formatDate } from "./ui";
import "./workspace.css";

export type WorkspaceView = "dashboard" | "watchlist" | "reports" | "settings";

const navigation = [
  { id: "dashboard", label: "오늘의 브리핑" },
  { id: "watchlist", label: "관심 단지" },
  { id: "reports", label: "리포트 보관함" },
  { id: "settings", label: "나의 설정" },
] as const;

const headings: Record<WorkspaceView, { title: string; description: string }> =
  {
    dashboard: {
      title: "오늘의 집노트",
      description: "거래·정책·정비사업의 변경 사항을 확인합니다.",
    },
    watchlist: {
      title: "관심 단지",
      description: "보유 주택과 매수 후보의 기본 정보를 비교합니다.",
    },
    reports: {
      title: "리포트 보관함",
      description: "관심 대상의 변화와 확인할 근거를 모았습니다.",
    },
    settings: {
      title: "나의 설정",
      description: "관찰 목적, 수신 주기와 계정 정보를 관리합니다.",
    },
  };

export function Workspace({
  initialData,
  view = "dashboard",
  reportSlug,
}: {
  initialData: WorkspaceData;
  view?: WorkspaceView;
  reportSlug?: string;
}) {
  const router = useRouter();
  const [demoWatchlist, setDemoWatchlist] = useState(initialData.watchlist);
  const [demoProfile, setDemoProfile] = useState(initialData.profile);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<Record<string, boolean>>(
    {},
  );
  const [notice, setNotice] = useState<{
    message: string;
    error?: boolean;
  } | null>(null);
  const [pending, startTransition] = useTransition();
  const demo = initialData.mode === "demo";
  const data = demo
    ? { ...initialData, watchlist: demoWatchlist, profile: demoProfile }
    : initialData;
  const currentReport = reportSlug
    ? data.reports.find((report) => report.slug === reportSlug)
    : undefined;
  const heading = headings[view];
  const route = (target: WorkspaceView) =>
    demo
      ? target === "dashboard"
        ? "/demo"
        : `/demo?view=${target}`
      : `/${target}`;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  function runAction(
    action: () => Promise<ActionResult>,
    fallback: string,
    refresh = true,
    onSuccess?: () => void,
  ) {
    startTransition(async () => {
      try {
        const result = await action();
        setNotice({ message: result.message, error: !result.success });
        if (result.success) {
          onSuccess?.();
          if (refresh) router.refresh();
        }
      } catch {
        setNotice({ message: fallback, error: true });
      }
    });
  }

  function add(complex: Complex, kind: WatchKind) {
    if (demo) {
      setDemoWatchlist((list) =>
        list.some((item) => item.id === complex.id)
          ? list
          : [...list, { ...complex, kind, watchlistId: `demo-${complex.id}` }],
      );
      setNotice({
        message: "샘플 관심 목록에 추가했어요. 새로고침하면 초기화돼요.",
      });
      return;
    }
    runAction(
      () => addWatchlist(complex.id, kind),
      "단지를 추가하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    );
  }

  function remove(complex: Complex) {
    if (demo) {
      setDemoWatchlist((list) => list.filter((item) => item.id !== complex.id));
      setNotice({ message: "샘플 관심 목록에서 삭제했어요." });
      return;
    }
    const watchlistId = complex.watchlistId;
    if (!watchlistId) return;
    runAction(
      () => removeWatchlist(watchlistId),
      "삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    );
  }

  function savePreferences(profile: WorkspaceData["profile"]) {
    if (demo) {
      setDemoProfile(profile);
      setNotice({
        message: "샘플 설정을 변경했어요. 실제 알림은 발송되지 않아요.",
      });
      return;
    }
    runAction(
      () => updatePreferences(profile),
      "설정을 저장하지 못했습니다. 다시 시도해 주세요.",
    );
  }

  function read(report: Report) {
    router.push(
      demo
        ? `/demo?view=reports&report=${encodeURIComponent(report.slug)}`
        : `/reports/${encodeURIComponent(report.slug)}`,
    );
  }

  function feedback(helpful: boolean) {
    if (!currentReport) return;
    const reportId = currentReport.id;
    const selected = () =>
      setReportFeedback((previous) => ({ ...previous, [reportId]: helpful }));
    if (demo) {
      selected();
      setNotice({
        message: "샘플 피드백을 확인했어요. 실제로 전송되지는 않아요.",
      });
      return;
    }
    runAction(
      () => saveReportFeedback(reportId, helpful),
      "의견을 저장하지 못했습니다. 다시 시도해 주세요.",
      false,
      selected,
    );
  }

  return (
    <div className="zn-workspace">
      <header className="zn-workspace-header">
        <div className="zn-masthead">
          <div className="zn-masthead-brand">
            <Brand />
            <span className="zn-publication-label">개인화 부동산 브리핑</span>
          </div>
          <div className="zn-account">
            {demo ? (
              <>
                <span className="zn-account-edition">샘플 에디션</span>
                <Link href="/login" className="button button-primary">
                  나의 집노트 시작
                  <ArrowUpRight size={14} />
                </Link>
              </>
            ) : (
              <>
                <Link href="/settings" className="zn-account-name">
                  {data.user?.displayName || "내 계정"}
                  <span>
                    {data.subscription.plan === "free"
                      ? "무료 베타"
                      : data.subscription.plan.toUpperCase()}
                  </span>
                </Link>
                <button
                  className="zn-icon-button"
                  aria-label="로그아웃"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      await signOut();
                    })
                  }
                >
                  <LogOut size={17} />
                </button>
              </>
            )}
          </div>
        </div>
        <div className="zn-nav-row">
          <nav className="zn-workspace-nav" aria-label="주요 메뉴">
            {navigation.map((item) => (
              <Link
                href={route(item.id)}
                key={item.id}
                className={view === item.id ? "is-active" : ""}
                aria-current={view === item.id ? "page" : undefined}
              >
                {item.label}
                {item.id === "watchlist" && (
                  <span>{data.watchlist.length}</span>
                )}
              </Link>
            ))}
          </nav>
          <span className="zn-data-edition">
            {data.dataStatus.lastChecked
              ? `${demo ? "예시 기준" : "자료 확인"} ${formatDate(data.dataStatus.lastChecked, true)}`
              : "자료 확인 준비 중"}
          </span>
        </div>
      </header>

      <main className="zn-workspace-main" id="main-content">
        {!currentReport && (
          <div className="zn-page-heading">
            <div>
              <h1>{heading.title}</h1>
              {view !== "dashboard" && <p>{heading.description}</p>}
            </div>
            {(view === "dashboard" || view === "watchlist") && (
              <button
                className="button button-secondary"
                onClick={() => setDialogOpen(true)}
              >
                <Plus size={16} />
                관심 단지 추가
              </button>
            )}
          </div>
        )}

        {demo && (
          <div className="zn-sample-notice">
            <strong>예시 데이터</strong>
            <span>
              실제 거래 정보가 아닙니다. 변경 사항은 새로고침하면 초기화됩니다.
            </span>
            <Link href="/login">
              계정 시작
              <ArrowRight size={13} />
            </Link>
          </div>
        )}
        {data.error && (
          <div className="zn-data-error" role="alert">
            <Info size={17} />
            <span>{data.error}</span>
            <button
              onClick={() => router.refresh()}
              className="button button-secondary"
            >
              다시 불러오기
            </button>
          </div>
        )}
        {!demo && !data.error && data.dataStatus.status !== "ready" && (
          <p className="zn-data-pending">{data.dataStatus.message}</p>
        )}

        {view === "dashboard" && (
          <>
            <BriefingList events={data.briefings} />
            <section
              className="zn-dashboard-section"
              aria-labelledby="watched-properties-title"
            >
              <div className="zn-section-heading">
                <h2 id="watched-properties-title">관심 단지 현황</h2>
                <Link className="text-link" href={route("watchlist")}>
                  목록 관리
                  <ArrowUpRight size={14} />
                </Link>
              </div>
              <WatchlistView
                watchlist={data.watchlist}
                onAdd={() => setDialogOpen(true)}
                compact
              />
            </section>
            <section
              className="zn-dashboard-section"
              aria-labelledby="recent-reports-title"
            >
              <div className="zn-section-heading">
                <h2 id="recent-reports-title">최근 리포트</h2>
                <Link className="text-link" href={route("reports")}>
                  모든 리포트
                  <ArrowUpRight size={14} />
                </Link>
              </div>
              <ReportsView reports={data.reports.slice(0, 2)} onRead={read} />
            </section>
          </>
        )}

        {view === "watchlist" && (
          <WatchlistView
            watchlist={data.watchlist}
            onAdd={() => setDialogOpen(true)}
            onRemove={remove}
            pending={pending}
          />
        )}
        {view === "reports" &&
          (currentReport ? (
            <ReportReader
              report={currentReport}
              onBack={() => router.push(route("reports"))}
              onFeedback={feedback}
              selectedFeedback={reportFeedback[currentReport.id]}
              pending={pending}
            />
          ) : (
            <>
              {!demo && (
                <section
                  className="zn-market-entry"
                  aria-labelledby="public-market-title"
                >
                  <h2 id="public-market-title">집노트 발행 리포트</h2>
                  <Link href="/weekly" className="text-link">월요일판 읽기 →</Link>
                  <p>서울시 공개 원본의 거래를 계약월 기준으로 확인합니다.</p>
                  <div className="zn-market-entry-links">
                    {[
                      ...new Set(
                        data.watchlist.map((item) =>
                          item.regionCode.slice(0, 5),
                        ),
                      ),
                    ]
                      .filter((code) => Object.hasOwn(districts, code))
                      .map((code) => (
                        <Link
                          key={code}
                          className="text-link"
                          href={`/market?district=${code}`}
                        >
                          {districts[code]} 실거래 보기{" "}
                          <ArrowUpRight size={14} />
                        </Link>
                      ))}
                    <Link className="text-link" href="/market">
                      서울 자치구 선택 <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </section>
              )}
              <ReportsView reports={data.reports} onRead={read} />
            </>
          ))}
        {view === "settings" && (
          <SettingsView
            data={data}
            onSave={savePreferences}
            pending={pending}
          />
        )}

        <footer className="zn-workspace-footer">
          <span>
            {demo
              ? "집노트 샘플 에디션 · 데이터 연결 전 서비스 구조를 확인하는 화면입니다."
              : data.dataStatus.message}
          </span>
          <span>© {new Date().getFullYear()} ZIPNOTE / SANDA</span>
        </footer>
      </main>

      {dialogOpen && (
        <AddWatchlistDialog
          catalog={data.catalog}
          watchlist={data.watchlist}
          pending={pending}
          onAdd={add}
          onClose={() => setDialogOpen(false)}
        />
      )}
      {notice && (
        <div
          className={`zn-toast${notice.error ? " is-error" : ""}`}
          role="status"
        >
          {notice.error ? <Info size={17} /> : <Check size={17} />}
          <span>{notice.message}</span>
          <button
            className="zn-icon-button"
            aria-label="알림 닫기"
            onClick={() => setNotice(null)}
          >
            <X size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
