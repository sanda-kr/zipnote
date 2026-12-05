import Link from "next/link";
import "./research/research.css";
import { demoWorkspace } from "@/lib/demo-data";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { issues, readIssue } from "@/lib/weekly/archive";
import { books, catalogs } from "@/lib/weekly/catalog";
import { DeskHeader, DeskFoot, Price } from "@/components/property-desk";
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
              관심 단지의 <b>최근 12주 실제 계약</b>을 비교하세요.<br />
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
