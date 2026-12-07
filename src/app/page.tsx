import Link from "next/link";
import "./research/research.css";
import { demoWorkspace } from "@/lib/demo-data";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { issues, readIssue } from "@/lib/weekly/archive";
import { books, catalogs } from "@/lib/weekly/catalog";
import { DeskHeader, DeskFoot, Price } from "@/components/property-desk";
import { StructuredData } from "@/components/structured-data";
import { absoluteUrl, pageMetadata, siteDescription } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "아파트 실거래가 비교·청약 캘린더·주택시장 리포트",
  description: siteDescription,
  path: "/",
});

export default async function HomePage() {
  const [[id], [c], [b]] = await Promise.all([issues(), catalogs(), books()]);
  const w = await readIssue(id),
    week = w.market.weeks.at(-1)!,
    max = Math.max(...w.market.weeks.map((x) => x.n)),
    rate = w.interest.changes[0];
  const featured = [...c.entries]
    .sort(
      (a, b) =>
        Number(Boolean(b.profile.compare?.length)) -
          Number(Boolean(a.profile.compare?.length)) ||
        Number(b.kind.includes("분양")) - Number(a.kind.includes("분양")),
    )
    .slice(0, 4);
  return (
    <>
      <StructuredData data={{
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": absoluteUrl("/#website"),
        name: "집노트",
        alternateName: "ZIPNOTE",
        url: absoluteUrl("/"),
        description: siteDescription,
        inLanguage: "ko-KR",
        publisher: { "@type": "Organization", name: "산다" },
      }} />
      <DeskHeader />
      <main id="main-content" className="desk-shell front-desk">
        <div className="front-date">
          <span>
            <i /> 집노트 시장 브리핑
          </span>
          <time>{c.checked.replaceAll("-", ".")} 기준</time>
        </div>
        <div className="desk-hero">
          <section>
            <p className="desk-label">
              월요일판 &nbsp; / &nbsp; {w.start.slice(5).replace("-", ".")} —{" "}
              {w.end.slice(5).replace("-", ".")}
            </p>
            <h1>
              내 예산으로 <br />
              비교하는 집값
            </h1>
            <p>
              서울 아파트 관심 단지의 <b>최근 12주 실제 계약</b>을 비교하세요.<br />
              내 현금으로 얼마가 더 필요한지 바로 계산합니다.
            </p>
            <div className="hero-actions">
              <Link className="desk-btn" href="/research">
                내 후보 분석하기 <ArrowRight size={17} />
              </Link>
              <Link href={"/weekly/" + id}>이번 호 읽기</Link>
            </div>
          </section>
          <section className="hero-chart">
            <div>
              <span>서울 아파트 거래량</span>
              <small>최근 12주 · 계약일 기준</small>
            </div>
            <strong>
              {week.n.toLocaleString()}
              <small>건</small>
            </strong>
            <div
              className="front-bars"
              role="img"
              aria-label={
                "최근 12주 서울 주간 계약 건수 " +
                w.market.weeks.map((v) => v.n).join(", ")
              }
            >
              {w.market.weeks.map((v, i) => (
                <span
                  key={v.start}
                  title={v.start + " " + v.n + "건"}
                  style={{ height: Math.max(2, (v.n / max) * 100) + "%" }}
                  data-latest={i === 11}
                />
              ))}
            </div>
            <div className="axis">
              <span>{w.market.weeks[0].start.slice(5)}</span>
              <span>{week.end.slice(5)} 잠정</span>
            </div>
          </section>
        </div>
        <div className="front-indicators">
          <div>
            <span>서울 전용 84㎡대 거래 중앙값</span>
            <strong>
              <Price v={week.median} />
            </strong>
            <small>
              {week.band}건 · {w.end} 주 마감
            </small>
          </div>
          <div>
            <span>한국은행 기준금리</span>
            <strong>{rate.value.toFixed(2)}%</strong>
            <small>{rate.day} 결정</small>
          </div>
          <div>
            <span>청약 캘린더 수록 공고</span>
            <strong>
              {c.entries.length}
              <em>건</em>
            </strong>
            <small>
              {c.start.slice(5)} ~ {c.end.slice(5)}
            </small>
          </div>
        </div>
        <div className="front-desk-grid">
          <section className="desk-panel">
            <div className="desk-section-top">
              <div>
                <p className="desk-label">단지별 공급·거래</p>
                <h2>청약 현장</h2>
              </div>
              <Link href="/calendar">
                달력 전체 <ArrowUpRight size={15} />
              </Link>
            </div>
            <ul className="desk-stories">
              {featured.map((e) => (
                <li key={e.id}>
                  <Link href={"/calendar/" + e.id}>
                    <small>
                      {e.region} · {e.kind}
                    </small>
                    <strong>{e.name}</strong>
                    <span>
                      {e.profile.sites[0]?.address} <ArrowUpRight size={14} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section className="desk-panel">
            <div className="desk-section-top">
              <div>
                <p className="desk-label">{b.period} 한국부동산원 조사</p>
                <h2>지역별 중위 매매가</h2>
              </div>
              <Link href="/regions">
                비교 <ArrowUpRight size={15} />
              </Link>
            </div>
            <ul className="quick-regions">
              {["00000", "11000", "41000", "26000", "27000", "51000"].map(
                (code) => {
                  const r = b.regions.find((v) => v.code === code);
                  return (
                    r && (
                      <li key={code}>
                        <Link href={"/regions?area=" + code}>
                          {r.province}
                          <b>
                            <Price v={r.sale.at(-1)} />
                          </b>
                        </Link>
                      </li>
                    )
                  );
                },
              )}
            </ul>
            <Link className="desk-related" href="/market">
              서울 25개 구 월간 실거래 →
            </Link>
          </section>
        </div>
        <section className="desk-panel">
          <div className="desk-section-top">
            <div>
              <p className="desk-label">
                정부 발표 · {w.start} ~ {w.end}
              </p>
              <h2>주택정책 브리핑</h2>
            </div>
            <Link href={"/weekly/" + id + "#policy"}>
              이번 호 정책 <ArrowUpRight size={15} />
            </Link>
          </div>
          <ul className="desk-stories">
            {w.policy.slice(0, 3).map((n) => (
              <li key={n.url}>
                <a href={n.url}>
                  <small>
                    {n.day} · {n.agency}
                  </small>
                  <strong>{n.title}</strong>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section className="desk-panel">
          <h2>청약·시세·실거래, 어떤 자료를 볼까요?</h2>
          <p>
            <Link href="/calendar">청약 캘린더</Link>에서는 수록된 분양·임대 공고의
            접수일과 주택형별 공급조건을 확인합니다. 자격·금액·정정 사항은
            단지 상세에 연결된 모집기관 원문을 함께 살펴보세요.
          </p>
          <p>
            <Link href="/regions">지역별 아파트 시세</Link>는 한국부동산원 조사에
            따른 중위 매매·전세가격입니다. 실제 계약을 비교하려면{" "}
            <Link href="/research">서울 아파트 실거래가와 자금 비교</Link> 또는{" "}
            <Link href="/market">자치구별 월간 실거래 리포트</Link>를 이용하세요.
          </p>
          <p>
            <Link href="/weekly">주택시장 월요일 리포트</Link>는 서울 계약 흐름,
            정부 발표, 기준금리와 청약 일정을 발행일별로 정리합니다.
            각 자료의 기준일과 출처를 표시하며, 신고 시차와 정정에 따라 집계가
            달라질 수 있습니다.
          </p>
        </section>
        <section className="desk-demo" id="subscription">
          <h2>집노트 이용 안내</h2>
          <div>
            <Link href="/market/sample">샘플 리포트 읽어보기</Link>
            <Link href="/demo">샘플 브리핑 읽기</Link>
            <Link href="/pro#access">내 이용권 확인</Link>
          </div>
          <p>
            서울 아파트 단지 한 곳은 무료로 분석할 수 있습니다. Pro는 세 후보의
            자금과 지난 확인 이후 변화를 비교합니다. 7일 체험 후 자동 청구는
            없습니다. <Link href="/pro">Pro 체험과 이용 안내 →</Link>
          </p>
          <details className="demo-examples" open>
            <summary>회원 브리핑 예시</summary>
            <small>샘플 브리핑의 단지·가격·사건은 가상 예시입니다.</small>
            <ul>
              {demoWorkspace.briefings.map((story) => (
                <li key={story.id}>
                  <Link href={"/demo#briefing-" + story.id}>{story.title}</Link>
                </li>
              ))}
            </ul>
          </details>
        </section>
      </main>
      <DeskFoot />
    </>
  );
}
