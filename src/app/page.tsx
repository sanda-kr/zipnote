import Link from "next/link";
import { issues, readIssue } from "@/lib/weekly/archive";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Brand } from "@/components/brand";
import { demoWorkspace } from "@/lib/demo-data";
import { formatDate, TextWithUnits } from "@/components/ui";

const categories = {
  trade: "거래",
  policy: "정책",
  development: "정비사업",
  correction: "정정",
};

export default async function HomePage() {
  const [latestId] = await issues();
  const weekly = await readIssue(latestId);
  const { briefings, watchlist, reports } = demoWorkspace;
  const lead = briefings[0];
  return (
    <>
      <div className="edition-strip">
        <div>
          <span>주택 거래 · 정책 · 정비사업</span>
          <span>매주 월요일 · 주택시장 리포트</span>
        </div>
      </div>
      <header className="publication-header">
        <div className="publication-masthead">
          <div className="publication-identity">
            <Brand />
            <p>내 집과 다음 집의 변화를 읽다</p>
          </div>
          <div className="publication-account">
            <Link href="/login" className="publication-login">
              로그인
            </Link>
            <Link href="/demo" className="button button-primary">
              샘플 브리핑 읽기 <ArrowRight size={15} />
            </Link>
          </div>
        </div>
        <nav className="publication-nav" aria-label="메인 메뉴">
          <div>
            <Link href="/market">실거래 리포트</Link>
            <Link href="/demo?view=watchlist">관심 단지</Link>
            <Link href="/weekly">월요일판</Link>
            <a href="#subscription">구독 안내</a>
          </div>
          <span>수도권 아파트 리서치</span>
        </nav>
      </header>
      <main className="front-page" id="main-content">
        <section aria-labelledby="weekly-front-heading" className="weekly-front">
          <div className="story-kicker"><span>집노트 월요일판</span><span>{latestId} 기준호</span></div>
          <h1 id="weekly-front-heading"><Link href={"/weekly/"+latestId}>지난주 주택시장과 이번 주 청약</Link></h1>
          <p>{weekly.start.slice(5)} ~ {weekly.end.slice(5)} 서울 아파트 계약 {weekly.market.weeks.at(-1)!.n}건, 기준금리 {weekly.interest.changes[0].value.toFixed(2)}%. 12주 흐름과 각 구의 거래, 청약 접수일을 함께 읽어보세요.</p>
          <Link href={"/weekly/"+latestId} className="button button-primary">이번 호 읽기 <ArrowRight size={15}/></Link>
          <Link href="/weekly" className="text-link">지난 호 보관함</Link>
        </section>
        <div className="sample-disclosure">
          <strong>샘플</strong>
          <p>
            이 지면의 단지·가격·사건은 가상 예시입니다. 회원별 자료 연결과 정기
            발송은 준비 중입니다.
          </p>
        </div>
        <section aria-labelledby="edition-title">
          <div className="edition-heading">
            <h2 id="edition-title">오늘의 집노트</h2>
            <p>
              <time dateTime="2026-12-04">2026.12.04 금요일</time>
              <span>샘플 기준일</span>
            </p>
          </div>
          <div className="front-news-grid">
            <article className="front-lead">
              <div className="story-kicker">
                <span>주요 브리핑</span>
                <span>{lead.district} · 거래 예시</span>
              </div>
              <h2>
                <Link href={`/demo#briefing-${lead.id}`}>
                  <TextWithUnits text={lead.title} />
                </Link>
              </h2>
              <p className="front-lead-summary">{lead.summary}</p>
              <div className="trade-exhibit" aria-label="가상 거래 조건 예시">
                <div className="trade-exhibit-price">
                  <span>가상 거래금액</span>
                  <strong>{watchlist[0].samplePrice}</strong>
                  <small>연남 숲길마을 · {watchlist[0].areaLabel}</small>
                </div>
                <dl>
                  <div>
                    <dt>계약일</dt>
                    <dd>2026.11.20</dd>
                  </div>
                  <div>
                    <dt>자료 확인일</dt>
                    <dd>2026.12.04</dd>
                  </div>
                  <div>
                    <dt>거래의 성격</dt>
                    <dd>서비스 설명용 가상 예시</dd>
                  </div>
                </dl>
              </div>
              <p className="front-reading-note">
                확인할 점{" "}
                <span>
                  공개된 날과 계약한 날은 다릅니다. 같은 면적의 거래라도
                  층·조건·정정 여부를 함께 확인합니다.
                </span>
              </p>
              <Link href={`/demo#briefing-${lead.id}`} className="text-link">
                브리핑과 확인 근거 읽기 <ArrowUpRight size={15} />
              </Link>
            </article>
            <aside className="front-latest" aria-labelledby="latest-heading">
              <div className="front-rail-heading">
                <h2 id="latest-heading">함께 볼 변화</h2>
                <span>샘플 3건</span>
              </div>
              {briefings.slice(1).map((item) => (
                <article className="front-news-item" key={item.id}>
                  <div className="story-kicker">
                    <span>{categories[item.category]}</span>
                    <time dateTime={item.firstSeenAt}>
                      {formatDate(item.firstSeenAt)}
                    </time>
                  </div>
                  <h3>
                    <Link href={`/demo#briefing-${item.id}`}>{item.title}</Link>
                  </h3>
                  <p>{item.summary}</p>
                  <span className="front-item-source">
                    {item.district} · {item.sourceName}
                  </span>
                </article>
              ))}
            </aside>
          </div>
        </section>
        <div className="front-data-grid">
          <section className="front-watch" aria-labelledby="watch-heading">
            <div className="section-heading">
              <h2 id="watch-heading">관심 단지 한눈에</h2>
              <Link href="/demo?view=watchlist" className="text-link">
                목록 관리 <ArrowUpRight size={14} />
              </Link>
            </div>
            <p className="front-section-note">
              보유한 집과 매수 후보를 같은 기준으로 비교합니다.
            </p>
            <p className="front-table-hint" id="front-table-guide">
              가로로 밀어 예시 가격과 구분을 확인하세요.{" "}
              <ArrowRight size={13} aria-hidden="true" />
            </p>
            <div
              className="front-table-scroll"
              aria-describedby="front-table-guide"
              tabIndex={0}
              role="region"
              aria-label="샘플 관심 단지 표, 가로 스크롤 가능"
            >
              <table className="front-watch-table">
                <caption className="sr-only">
                  가상 단지의 면적과 예시 가격
                </caption>
                <thead>
                  <tr>
                    <th scope="col">단지 / 지역</th>
                    <th scope="col">전용면적</th>
                    <th scope="col">가상 가격</th>
                    <th scope="col">구분</th>
                  </tr>
                </thead>
                <tbody>
                  {watchlist.map((item) => (
                    <tr key={item.id}>
                      <th scope="row">
                        <Link href="/demo?view=watchlist">{item.name}</Link>
                        <span>{item.district}</span>
                      </th>
                      <td>{item.areaLabel.replace("전용 ", "")}</td>
                      <td>{item.samplePrice}</td>
                      <td>
                        <span className="watch-kind-label">
                          {item.kind === "owned" ? "보유" : "매수 후보"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="data-footnote">
              단지명·금액 모두 가상 예시입니다. 실제 실거래가나 시장 가격이
              아닙니다.
            </p>
          </section>
          <aside className="front-method" aria-labelledby="method-heading">
            <span className="story-kicker">집노트의 읽는 기준</span>
            <h2 id="method-heading">
              숫자 옆에,
              <br />
              판단에 필요한 조건.
            </h2>
            <ol>
              <li>
                <strong>시점</strong>
                <span>계약일과 자료를 확인한 날을 구분합니다.</span>
              </li>
              <li>
                <strong>근거</strong>
                <span>확인된 사실과 해석을 나눠 읽습니다.</span>
              </li>
              <li>
                <strong>정정</strong>
                <span>이전 자료가 바뀌면 다시 확인합니다.</span>
              </li>
            </ol>
            <Link
              href="/demo?view=reports&report=reading-transactions"
              className="text-link"
            >
              실거래가 읽기 가이드 <ArrowUpRight size={14} />
            </Link>
          </aside>
        </div>
        <section className="front-reports" aria-labelledby="reports-heading">
          <div className="section-heading">
            <h2 id="reports-heading">리포트</h2>
            <Link href="/weekly" className="text-link">
              월요일판 보관함 <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="front-report-grid">
            {reports.map((report, index) => (
              <article className="front-report-item" key={report.id}>
                <div className="front-report-meta">
                  <span>
                    {index === 0 ? "주간 브리핑" : "데이터 가이드"} · 샘플
                  </span>
                  <time dateTime={report.publishedAt ?? undefined}>
                    {formatDate(report.publishedAt)}
                  </time>
                </div>
                <h3>
                  <Link href={`/demo?view=reports&report=${report.slug}`}>
                    {report.title}
                  </Link>
                </h3>
                <p>{report.summary}</p>
                <Link
                  href={`/demo?view=reports&report=${report.slug}`}
                  className="text-link"
                >
                  리포트 읽기 <ArrowRight size={14} />
                  <span className="muted">약 {report.readingMinutes}분</span>
                </Link>
              </article>
            ))}
          </div>
        </section>
        <section
          className="subscription-section"
          id="subscription"
          aria-labelledby="subscription-heading"
        >
          <div className="subscription-intro">
            <span className="story-kicker">구독 안내 · 출시 준비 중</span>
            <h2 id="subscription-heading">
              계속 볼 집이 있다면,
              <br />
              계속 읽을 집노트.
            </h2>
            <p>
              관심 단지의 거래와 지역 소식, 지난 자료의 정정까지.
              <br className="desktop-break" />
              매일의 변화와 한 주의 비교를 한곳에서 확인하도록 준비합니다.
            </p>
            <Link href="/market/sample" className="button button-secondary">
              샘플 리포트 읽어보기 <ArrowRight size={15} />
            </Link>
            <p className="public-report-note">
              서울시 실제 공개자료로 만든 마포구 보관본과 PDF를 제공합니다.
            </p>
          </div>
          <div className="subscription-terms">
            <div className="subscription-price">
              <h3>
                집노트 Pro <span>예정</span>
              </h3>
              <p>
                19,900<span>원 / 월</span>
              </p>
              <small>부가세 포함 · 출시 전 확정 안내</small>
            </div>
            <dl>
              <div>
                <dt>관심 범위</dt>
                <dd>지역 3곳 · 단지 10곳 추적 예정</dd>
              </div>
              <div>
                <dt>브리핑</dt>
                <dd>관심 대상의 거래·정책·정비사업</dd>
              </div>
              <div>
                <dt>리포트</dt>
                <dd>주간 비교와 근거 자료</dd>
              </div>
              <div>
                <dt>변경 알림</dt>
                <dd>중요 변경과 이전 정보의 정정</dd>
              </div>
            </dl>
            <p className="subscription-status">
              현재 유료 결제는 제공하지 않습니다. 회원별 자료 연결과 정기 발송은
              준비 중입니다.
            </p>
          </div>
        </section>
      </main>
      <footer className="publication-footer">
        <div>
          <Brand />
          <span>ZIPNOTE by SANDA</span>
        </div>
        <p>
          공개 거래와 지역의 변화를 읽는 부동산 리서치.
          <br />
          개인화 화면은 가상 샘플이며, 서울 실거래 리포트는 공개 원본을
          사용합니다.
        </p>
        <div className="publication-footer-links">
          <Link href="/market">실거래 리포트</Link>
          <Link href="/demo">샘플 브리핑</Link>
          <a href="#subscription">구독 안내</a>
          <Link href="/login">로그인</Link>
        </div>
      </footer>
    </>
  );
}
