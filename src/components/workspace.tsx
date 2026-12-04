"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  FileText,
  House,
  Info,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import type { Complex, Report, WatchKind, WorkspaceData } from "@/lib/domain";
import {
  addWatchlist,
  removeWatchlist,
  saveReportFeedback,
  updatePreferences,
} from "@/lib/actions/workspace";
import { signOut } from "@/lib/actions/auth";
import { Brand } from "./brand";
import { BriefingList } from "./briefing-list";
import { CityIllustration } from "./city-illustration";
import { districts } from "@/lib/market/seoul";
import { ReportCover, ReportReader, ReportsView } from "./reports-view";
import { SettingsView } from "./settings-view";
import { AddWatchlistDialog, WatchCard, WatchlistView } from "./watchlist-view";
import { AddButton, EmptyState, formatDate, SectionHeading } from "./ui";

export type WorkspaceView = "dashboard" | "watchlist" | "reports" | "settings";
const navigation = [
  { id: "dashboard", label: "오늘의 브리핑", icon: LayoutDashboard },
  { id: "watchlist", label: "관심 단지", icon: Bookmark },
  { id: "reports", label: "리포트 보관함", icon: FileText },
  { id: "settings", label: "나의 설정", icon: Settings },
] as const;
const headings: Record<
  WorkspaceView,
  { title: string; description: string; eyebrow: string }
> = {
  dashboard: {
    title: "오늘의 집노트",
    description: "관심 있는 집과 동네, 달라진 점을 차분하게 살펴보세요.",
    eyebrow: "YOUR PROPERTY JOURNAL",
  },
  watchlist: {
    title: "관심 단지",
    description: "보유한 집과 다음 집을 함께 관찰하는 공간이에요.",
    eyebrow: "MY WATCHLIST",
  },
  reports: {
    title: "리포트 보관함",
    description: "하루의 변화를 한 주의 흐름으로 읽어보세요.",
    eyebrow: "THE WEEKLY COLLECTION",
  },
  settings: {
    title: "나의 설정",
    description: "내게 필요한 소식을, 내게 맞는 속도로.",
    eyebrow: "MADE FOR YOU",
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
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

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
    startTransition(async () => {
      try {
        const result = await addWatchlist(complex.id, kind);
        setNotice({ message: result.message, error: !result.success });
        if (result.success) router.refresh();
      } catch {
        setNotice({
          message: "단지를 추가하지 못했어요. 잠시 후 다시 시도해 주세요.",
          error: true,
        });
      }
    });
  }
  function remove(complex: Complex) {
    if (demo) {
      setDemoWatchlist((list) => list.filter((item) => item.id !== complex.id));
      setNotice({ message: "샘플 관심 목록에서 삭제했어요." });
      return;
    }
    if (!complex.watchlistId) return;
    startTransition(async () => {
      try {
        const result = await removeWatchlist(complex.watchlistId!);
        setNotice({ message: result.message, error: !result.success });
        if (result.success) router.refresh();
      } catch {
        setNotice({
          message: "삭제하지 못했어요. 잠시 후 다시 시도해 주세요.",
          error: true,
        });
      }
    });
  }
  function savePreferences(profile: WorkspaceData["profile"]) {
    if (demo) {
      setDemoProfile(profile);
      setNotice({
        message: "샘플 설정을 변경했어요. 실제 알림은 발송되지 않아요.",
      });
      return;
    }
    startTransition(async () => {
      try {
        const result = await updatePreferences(profile);
        setNotice({ message: result.message, error: !result.success });
        if (result.success) router.refresh();
      } catch {
        setNotice({
          message: "설정을 저장하지 못했어요. 다시 시도해 주세요.",
          error: true,
        });
      }
    });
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
    if (demo) {
      setReportFeedback((previous) => ({
        ...previous,
        [currentReport.id]: helpful,
      }));
      setNotice({
        message: "샘플 피드백을 확인했어요. 실제로 전송되지는 않아요.",
      });
      return;
    }
    startTransition(async () => {
      try {
        const result = await saveReportFeedback(currentReport.id, helpful);
        setNotice({ message: result.message, error: !result.success });
        if (result.success) {
          setReportFeedback((previous) => ({
            ...previous,
            [currentReport.id]: helpful,
          }));
        }
      } catch {
        setNotice({
          message: "의견을 저장하지 못했어요. 다시 시도해 주세요.",
          error: true,
        });
      }
    });
  }

  return (
    <div className="workspace">
      <aside className="sidebar">
        <Brand />
        <p className="sidebar-caption">MY ZIPNOTE</p>
        <nav className="sidebar-nav" aria-label="주요 메뉴">
          {navigation.map((item) => (
            <Link
              href={route(item.id)}
              key={item.id}
              className={`nav-item${view === item.id ? " active" : ""}`}
              aria-current={view === item.id ? "page" : undefined}
            >
              <item.icon size={17} />
              <span>{item.label}</span>
              {item.id === "watchlist" && (
                <span className="nav-count">{data.watchlist.length}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <BookOpen size={19} style={{ color: "#8da47b", marginBottom: 9 }} />
            <strong>
              좋은 판단은,
              <br />
              꾸준한 관찰에서.
            </strong>
            <p>
              내가 보는 집의 변화를
              <br />
              집노트에 차곡차곡 담아보세요.
            </p>
            <Link href={demo ? "/login" : "/reports"} className="text-link">
              {demo ? "나의 집노트 시작하기" : "모아둔 리포트 보기"}
              <ArrowUpRight size={13} />
            </Link>
          </div>
          <div className="sidebar-user">
            <div className="avatar">
              {data.user?.displayName?.slice(0, 1) || "집"}
            </div>
            <div>
              <strong>{data.user?.displayName || "집노트 둘러보기"}</strong>
              <small>
                {demo
                  ? "샘플 워크스페이스"
                  : data.subscription.plan === "free"
                    ? "무료 베타"
                    : data.subscription.plan.toUpperCase()}
              </small>
            </div>
            {!demo && (
              <button
                className="icon-button"
                aria-label="로그아웃"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    await signOut();
                  })
                }
              >
                <LogOut size={14} />
              </button>
            )}
          </div>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="topbar">
          <div className="topbar-crumb">
            <House size={13} />
            <ChevronRight size={11} />
            <strong>
              {navigation.find((item) => item.id === view)?.label}
            </strong>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">
              {formatDate(data.dataStatus.lastChecked, true)}
            </span>
            <span className="live-dot">
              {demo
                ? "SAMPLE PREVIEW"
                : data.dataStatus.status === "ready"
                  ? "관찰 중"
                  : "베타 서비스"}
            </span>
            {demo && (
              <Link href="/login" className="text-link">
                시작하기
                <ArrowRight size={13} />
              </Link>
            )}
          </div>
        </header>
        <main id="main-content" className="main-content">
          {!currentReport && (
            <div className="page-heading">
              <div>
                <p className="eyebrow">{heading.eyebrow}</p>
                <h1>{heading.title}</h1>
                <p>{heading.description}</p>
              </div>
              {(view === "dashboard" || view === "watchlist") && (
                <AddButton onClick={() => setDialogOpen(true)} />
              )}
            </div>
          )}
          {demo && (
            <div className="sample-strip">
              <Info size={13} />
              <span>
                예시 데이터 · 실제 거래 정보가 아닙니다. 변경 사항은 이
                화면에서만 적용돼요.
              </span>
              <Link href="/login">
                나의 집노트 시작
                <ArrowUpRight size={12} />
              </Link>
            </div>
          )}
          {data.error && (
            <div
              className="form-message error"
              role="alert"
              style={{ marginBottom: 20 }}
            >
              {data.error}
              <button
                onClick={() => router.refresh()}
                className="button button-ghost button-small"
              >
                다시 불러오기
              </button>
            </div>
          )}
          {view === "dashboard" && (
            <>
              <section className="intro-panel">
                <div>
                  <p className="eyebrow">A LITTLE CLOSER TO YOUR NEXT HOME</p>
                  <h2>
                    집을 고르는 긴 여정,
                    <br />
                    <strong>변화부터 함께 읽어요.</strong>
                  </h2>
                  <p>
                    {data.watchlist.length
                      ? `관심 단지 ${data.watchlist.length}곳을 나란히 살펴보세요.`
                      : "마음에 둔 단지를 담고 나만의 관찰을 시작해 보세요."}
                  </p>
                </div>
                <CityIllustration />
              </section>
              <div className="summary-row">
                {[
                  {
                    icon: Bookmark,
                    label: "관찰하고 있는 단지",
                    value: data.watchlist.length,
                    unit: "곳",
                  },
                  {
                    icon: Sparkles,
                    label: demo ? "예시 변화 브리핑" : "확인할 변화 브리핑",
                    value: data.briefings.length,
                    unit: "건",
                  },
                  {
                    icon: FileText,
                    label: "차곡차곡 모인 리포트",
                    value: data.reports.length,
                    unit: "편",
                  },
                ].map((item) => (
                  <div className="panel summary-card" key={item.label}>
                    <span className="summary-icon">
                      <item.icon size={19} />
                    </span>
                    <div>
                      <p className="summary-label">{item.label}</p>
                      <div className="summary-value">
                        <strong>
                          {item.value.toString().padStart(2, "0")}
                        </strong>
                        <span>{item.unit}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="dashboard-columns">
                <section>
                  <SectionHeading
                    title="놓치지 말아야 할 변화"
                    eyebrow="IN YOUR NEIGHBORHOOD"
                  />
                  <BriefingList events={data.briefings} />
                </section>
                <section>
                  <SectionHeading
                    title="내가 지켜보는 집"
                    eyebrow="ON MY RADAR"
                    action={
                      <Link className="text-link" href={route("watchlist")}>
                        전체 보기
                        <ArrowUpRight size={13} />
                      </Link>
                    }
                  />
                  <div className="watch-cards">
                    {data.watchlist.length ? (
                      data.watchlist
                        .slice(0, 3)
                        .map((complex) => (
                          <WatchCard complex={complex} key={complex.id} />
                        ))
                    ) : (
                      <EmptyState
                        title="아직 등록한 단지가 없어요"
                        description="관심 단지에서 달라지는 소식을 모아보세요."
                      />
                    )}
                    <button
                      className="watch-add"
                      onClick={() => setDialogOpen(true)}
                    >
                      <Plus size={14} />
                      관심 단지 추가하기
                    </button>
                  </div>
                </section>
              </div>
              <section className="weekly-section">
                <SectionHeading
                  title="한 주를 정리하는 집노트"
                  eyebrow="WEEKLY READING"
                  action={
                    <Link className="text-link" href={route("reports")}>
                      모든 리포트
                      <ArrowUpRight size={13} />
                    </Link>
                  }
                />
                {data.reports[0] ? (
                  <article className="weekly-card">
                    <ReportCover />
                    <div>
                      <span className="badge badge-green">
                        {demo ? "샘플 리포트" : "이번 주의 리포트"}
                      </span>
                      <h3>{data.reports[0].title}</h3>
                      <p>{data.reports[0].summary}</p>
                      <small>
                        {data.reports[0].periodLabel} ·{" "}
                        {data.reports[0].readingMinutes}분 읽기
                      </small>
                    </div>
                    <button
                      className="button button-secondary button-small"
                      onClick={() => read(data.reports[0])}
                    >
                      읽어보기
                      <ArrowUpRight size={14} />
                    </button>
                  </article>
                ) : (
                  <EmptyState
                    title="다음 리포트를 기다리고 있어요"
                    description="확인된 자료를 바탕으로 관심 대상의 흐름을 정리할게요."
                  />
                )}
              </section>
            </>
          )}
          {view === "watchlist" && (
            <WatchlistView
              watchlist={data.watchlist}
              onAdd={() => setDialogOpen(true)}
              onRemove={remove}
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
                {!demo && <section className="panel settings-panel">
                  <h2>서울 아파트 실거래 리포트</h2>
                  <p>관심 지역의 공개 거래를 계약월 기준으로 확인하세요.</p>
                  {[...new Set(data.watchlist.map(item=>item.regionCode.slice(0,5)))].filter(code=>Object.hasOwn(districts,code)).map(code=>
                    <p key={code}><Link className="text-link" href={"/market?district="+code}>{districts[code]} 실거래 보기 →</Link></p>)}
                  <Link className="text-link" href="/market">서울 자치구 선택 →</Link>
                </section>}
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
          <footer className="footer-note">
            <span>
              {demo
                ? "샘플의 단지명·거래·정책은 가상입니다. 실제 부동산 판단에 사용하지 마세요."
                : data.dataStatus.message}
            </span>
            <span>© {new Date().getFullYear()} ZIPNOTE. Made by SANDA.</span>
          </footer>
        </main>
      </div>
      {dialogOpen && (
        <AddWatchlistDialog
          catalog={data.catalog}
          watchlist={data.watchlist}
          pending={pending}
          onAdd={add}
          onClose={() => setDialogOpen(false)}
        />
      )}{" "}
      {notice && (
        <div className={`toast${notice.error ? " error" : ""}`} role="status">
          {notice.error ? <Info size={16} /> : <Check size={16} />}
          <span>{notice.message}</span>
          <button
            className="icon-button"
            aria-label="알림 닫기"
            onClick={() => setNotice(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
