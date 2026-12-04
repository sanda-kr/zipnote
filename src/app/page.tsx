import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  BookOpen,
  Bookmark,
  Check,
  FileText,
  LayoutDashboard,
  LockKeyhole,
  ScanSearch,
  Sparkles,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { CityIllustration } from "@/components/city-illustration";
import { Sparkline } from "@/components/sparkline";

export default function HomePage() {
  return (
    <>
      <header className="site-header">
        <Brand />
        <nav className="site-nav" aria-label="메인 메뉴">
          <Link href="/market">실거래 리포트</Link>
          <a href="#pricing">구독 안내</a>
          <Link href="/login" className="button button-secondary">
            로그인
            <ArrowUpRight size={14} />
          </Link>
        </nav>
      </header>
      <main id="main-content" className="landing-main">
        <section className="landing-hero">
          <span className="hero-label">
            <Sparkles size={12} />
            나의 다음 집을 위한 작은 습관
          </span>
          <h1>
            관심 있는 집과 동네,
            <br />
            <em>변화를 읽는 시간.</em>
          </h1>
          <p>
            공개 거래부터 정책과 정비사업 소식까지.
            <br />
            내가 보는 집에 필요한 변화와 근거를 차곡차곡 정리해 드려요.
          </p>
          <div className="hero-actions">
            <Link href="/demo" className="button button-primary">
              집노트 먼저 둘러보기
              <ArrowRight size={16} />
            </Link>
            <Link href="/login" className="button button-secondary">
              나의 집노트 시작
            </Link>
          </div>
          <small className="hero-footnote">
            <Link href="/market" className="text-link">서울 25개 구 실거래 리포트 읽기 →</Link>
          </small>
        </section>
        <section className="product-preview" aria-label="집노트 화면 예시">
          <div className="preview-top">
            <div className="preview-dots">
              <i />
              <i />
              <i />
            </div>
            <div className="preview-address">
              <LockKeyhole size={10} />
              집노트 미리보기 · 예시 데이터
            </div>
            <ArrowUpRight size={12} color="#9caf89" />
          </div>
          <div className="preview-body">
            <aside className="preview-sidebar" aria-hidden="true" inert>
              <Brand />
              <div className="nav-item active">
                <LayoutDashboard size={14} />
                오늘의 브리핑
              </div>
              <div className="nav-item">
                <Bookmark size={14} />
                관심 단지
              </div>
              <div className="nav-item">
                <FileText size={14} />
                리포트 보관함
              </div>
            </aside>
            <div className="preview-content">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">YOUR PROPERTY JOURNAL</p>
                  <h2>오늘의 집노트</h2>
                </div>
                <span className="badge badge-green">SAMPLE</span>
              </div>
              <div className="intro-panel">
                <div>
                  <p className="eyebrow">A LITTLE CLOSER TO YOUR NEXT HOME</p>
                  <h2>
                    집을 고르는 긴 여정,
                    <br />
                    <strong>변화부터 함께 읽어요.</strong>
                  </h2>
                </div>
                <CityIllustration />
              </div>
              <div className="preview-bottom">
                <div className="preview-note">
                  <span className="badge badge-green">
                    거래 소식 · 가상 예시
                  </span>
                  <h3>관심 단지의 거래, 새로 확인했어요.</h3>
                  <p>
                    가격만 보지 않고 계약일과 면적, 층까지.
                    <br />
                    비교에 필요한 조건을 함께 알려드려요.
                  </p>
                </div>
                <div className="preview-chart">
                  <strong>내가 지켜보는 집의 흐름</strong>
                  <small>서비스 설명용 가상 데이터</small>
                  <Sparkline
                    points={[45, 49, 46, 53, 55, 51, 60, 58, 64, 68, 66, 72]}
                    wide
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="landing-section" id="features">
          <div className="section-heading">
            <div>
              <p className="eyebrow">A CLEARER VIEW</p>
              <h2>많은 정보 속, 내게 필요한 것만.</h2>
            </div>
          </div>
          <div className="feature-grid">
            {[
              {
                icon: ScanSearch,
                title: "내 관심 단지에 맞춰",
                description:
                  "보유한 집과 매수 후보를 등록하세요. 관심 지역과 연결된 변화에 집중할 수 있어요.",
              },
              {
                icon: BookOpen,
                title: "사실과 해석을 나눠서",
                description:
                  "무엇이 바뀌었고, 어떤 근거를 더 확인해야 하는지. 자료의 시점과 한계까지 함께 전해요.",
              },
              {
                icon: BellRing,
                title: "꾸준히 이어지는 관찰",
                description:
                  "새로운 정보와 이전 기록을 연결해요. 바쁜 일상에도 관심 있는 집의 흐름을 이어가세요.",
              },
            ].map((item) => (
              <article className="feature-item" key={item.title}>
                <item.icon size={25} strokeWidth={1.4} />
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="landing-pricing" id="pricing">
          <div>
            <p className="eyebrow">START WITH A SMALL HABIT</p>
            <h2>
              좋은 판단은
              <br />
              꾸준한 관찰에서 시작되니까.
            </h2>
            <p>
              먼저 샘플 리포트와 무료 베타를 경험해 보세요.
              <br />
              개인화 구독은 준비가 끝나는 대로 안내드릴게요.
            </p>
            <Link
              href="/market/sample"
              className="text-link"
              style={{ marginTop: 20, color: "#617c50" }}
            >
              샘플 리포트 읽어보기
              <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="panel settings-panel">
            <span className="badge badge-green">출시 예정</span>
            <h3 style={{ fontSize: 21, fontWeight: 700, marginTop: 13 }}>
              집노트 Pro
            </h3>
            <div className="plan-price">
              19,900<small> 원 / 월 · 부가세 포함</small>
            </div>
            <ul className="plan-features">
              <li>
                <Check size={15} />
                관심 지역 3곳 · 단지 10곳 추적 예정
              </li>
              <li>
                <Check size={15} />
                개인화 브리핑과 주간 비교 리포트
              </li>
              <li>
                <Check size={15} />
                중요 변경 및 정정 알림
              </li>
            </ul>
            <Link
              href="/login"
              className="button button-primary"
              style={{ width: "100%" }}
            >
              무료 베타 시작하기
              <ArrowRight size={15} />
            </Link>
            <p className="settings-note">
              현재 유료 결제는 제공하지 않습니다. 가격과 기능은 출시 전 확정해
              안내합니다.
            </p>
          </div>
        </section>
        <footer className="site-footer">
          <Brand />
          <div>
            <p>관심 있는 집과 동네의 변화를 읽다.</p>
            <p>ZIPNOTE by SANDA · 데이터는 판단을 위한 참고 자료입니다.</p>
          </div>
        </footer>
      </main>
    </>
  );
}
