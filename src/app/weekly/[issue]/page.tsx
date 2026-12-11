import Link from "next/link";
import { DeskHeader, DeskFoot, Price } from "@/components/property-desk";
import { catalogs, bookAt } from "@/lib/weekly/catalog";
import { regionLabel } from "@/lib/weekly/regional";
import { PrintWeekly } from "@/components/print-weekly";
import { notFound } from "next/navigation";
import { Brand } from "@/components/brand";
import { issues, readIssue } from "@/lib/weekly/archive";
import { shift } from "@/lib/weekly/dates";
import { money } from "@/lib/market/seoul";
import { StructuredData } from "@/components/structured-data";
import { absoluteUrl, breadcrumbData, pageMetadata } from "@/lib/seo";
import { ReportChapterHeading, ReportVolumeChart } from "@/components/report-graphics";
import "../weekly.css";
import "@/components/report-editorial.css";

export async function generateStaticParams() {
  return (await issues()).map((issue) => ({ issue }));
}
export const dynamicParams = false;
export async function generateMetadata({
  params,
}: {
  params: Promise<{ issue: string }>;
}) {
  const { issue } = await params;
  if (!(await issues()).includes(issue)) notFound();
  const edition = await readIssue(issue);
  return pageMetadata({
    title: issue + " 주택시장 리포트 · 서울 실거래와 청약 일정",
    description:
      `${edition.start}~${edition.end} 서울 아파트 계약 흐름과 정부 주택정책·기준금리, 청약 접수 일정을 확인하세요. 집계 기간과 실제 발행일, 공식 출처를 함께 제공합니다.`,
    path: `/weekly/${issue}`,
    article: { publishedTime: edition.publishedAt },
  });
}
const md = (s: string) => s.slice(5).replace("-", ".");
const kr = (v: number) => v.toLocaleString("ko-KR");
export default async function Page({
  params,
}: {
  params: Promise<{ issue: string }>;
}) {
  const { issue } = await params;
  if (!(await issues()).includes(issue)) notFound();
  const d = await readIssue(issue),
    last = d.market.weeks.at(-1)!,
    prev = d.market.weeks.at(-2)!,
    peak = Math.max(1, ...d.market.weeks.map((w) => w.n)),
    [current, before] = d.interest.changes;
  const pub = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    dateStyle: "short",
  }).format(new Date(d.publishedAt));
  const direction = current.value > before.value ? "인상" : "인하",
    change = Number(Math.abs(current.value - before.value).toFixed(2));
  const [calendar, book] = await Promise.all([catalogs(), bookAt(d.end)]);
  const linked = new Map(
    calendar.flatMap((c) => c.entries).map((e) => [e.url, e.id]),
  );
  const editionCatalog = calendar.find((v) => v.start === issue);
  const capturedUrls = new Set(d.calendar.map((v) => v.url));
  const featured =
    editionCatalog?.entries
      .filter(
        (e) =>
          capturedUrls.has(e.url) &&
          e.profile.compare?.length &&
          e.kind.includes("분양"),
      )
      .slice(0, 2) ?? [];
  const reportRegions =
    book?.regions.filter((r) =>
      ["00000", "11000", "41000", "26000", "27000"].includes(r.code),
    ) ?? [];
  return (
    <>
      <StructuredData data={breadcrumbData([
        { name: "집노트", path: "/" },
        { name: "주택시장 리포트", path: "/weekly" },
        { name: `${issue} 월요일판`, path: `/weekly/${issue}` },
      ])} />
      <StructuredData data={{
        "@context": "https://schema.org",
        "@type": "Article",
        headline: `${issue} 주택시장 리포트 · 한 주의 주택시장`,
        description: `${d.start}~${d.end} 서울 아파트 계약 흐름, 정부 주택정책과 기준금리, 청약 접수 일정`,
        url: absoluteUrl(`/weekly/${issue}`),
        mainEntityOfPage: absoluteUrl(`/weekly/${issue}`),
        datePublished: d.publishedAt,
        inLanguage: "ko-KR",
        isAccessibleForFree: true,
        author: { "@type": "Organization", name: "집노트", url: absoluteUrl("/") },
        publisher: { "@type": "Organization", name: "집노트", url: absoluteUrl("/") },
        citation: [...new Set(d.policy.map((item) => item.url))],
      }} />
      <DeskHeader active="/weekly" />
      <main id="main-content" className="week-paper report-edition">
        <header className="week-mast">
          <Brand />
          <div className="week-tools">
            <PrintWeekly />
            <Link href="/weekly">지난 호 보기 →</Link>
          </div>
        </header>
        <article>
          <header className="report-cover week-cover">
          <div className="report-cover-top"><b>집노트 <span>ZIPNOTE</span></b><span>WEEKLY HOUSING REPORT</span></div>
          <p className="week-label">집노트 월요일판 · {issue} 기준호</p>
          <h1>한 주의<br />주택시장</h1>
          <p className="week-deck report-cover-subtitle">
            서울 아파트 계약, 정부 주택정책, 대출 예산과 청약 접수 일정을 한
            번에 읽습니다.
          </p>
          <p className="week-date report-cover-date">
            집계 {d.start} ~ {d.end} · 실제 발행 {pub} KST
            {pub !== issue ? " · 소급 작성" : ""}
          </p>
          <dl className="report-cover-stats">
            <div><dt>지난주 서울 일반 매매</dt><dd>{kr(last.n)}<small>건</small></dd><span>계약일 기준 · 신고 추가 가능</span></div>
            <div><dt>전용 84㎡대 계약</dt><dd>{kr(last.band)}<small>건</small></dd><span>전용 84㎡ 이상 85㎡ 미만</span></div>
            <div><dt>한국은행 기준금리</dt><dd>{current.value.toFixed(2)}<small>%</small></dd><span>{current.day} 결정 · 주 마감일 기준</span></div>
          </dl>
          <nav className="week-contents" aria-label="이 호의 목차">
            {[
              ["market", "실거래", "01"],
              ["areas", "지역 비교", "02"],
              ["national", "전국 시세", "03"],
              ["rates", "금리", "04"],
              ["policy", "정부 발표", "05"],
              ["apply", "청약 일정", "06"],
            ].filter(([k]) => k !== "national" || book).map(([k, v, number]) => (
              <a key={k} href={"#" + k}>
                <span>{number}</span>{v}
              </a>
            ))}
          </nav>
          <p className="week-cover-guide">계약일·발표일·접수일을 구분하고,<br />숫자 옆에 자료의 범위와 공식 출처를 남깁니다.</p>
          <div className="report-cover-bottom"><span>PUBLIC DATA · INDEPENDENT RESEARCH</span><span>{issue.replaceAll("-", ".")}</span></div>
          </header>
          <Link className="wk-personal" href="/research">
            내 관심 단지의 최신 실거래와 자금 차이 비교 →
          </Link>
          <section className="week-lead">
            <p className="report-eyebrow">KEY FINDINGS</p>
            <h2>이번 호에서 먼저 볼 세 가지</h2>
            <p>
              <b>매매</b> {md(last.start)}~{md(last.end)} 계약분 중 서울시
              원본에서 {kr(last.n)}건을 확인했습니다. 전용 84㎡대는{" "}
              {kr(last.band)}건
              {last.median === null
                ? "입니다."
                : ", 중앙값은 " + money(last.median) + "입니다."}
            </p>
            <p>
              <b>자금</b> 주 마감일 기준 한국은행 기준금리는{" "}
              {current.value.toFixed(2)}%입니다. 가장 최근 변경일은{" "}
              {current.day}로 직전 결정 대비 {change}%p {direction}됐습니다.
            </p>
            <p>
              <b>청약</b> {md(issue)}~{md(shift(issue, 6))}에 접수일이 걸친 공식
              공고 중 {new Set(d.calendar.map((c) => c.url)).size}개 공고의{" "}
              {d.calendar.length}개 일정을 확인했습니다. 특별공급과 일반공급은
              같은 단지라도 신청일이 다를 수 있습니다.
            </p>
          </section>
          <section id="market" className="week-chapter">
            <ReportChapterHeading number="01" eyebrow="SEOUL APARTMENT TRANSACTIONS" title="최근 12주, 얼마나 거래됐나" />
            <p>
              직전 주에는 {kr(prev.n)}건이 공개돼 있습니다. 최근 계약은 신고와
              취소가 더 들어옵니다. 아래 막대는 발행 시점까지 확인한 계약
              건수이며, 최근 막대가 짧다는 이유만으로 수요가 줄었다고 판단하기
              어렵습니다.
            </p>
            <ReportVolumeChart
              id="weekly-volume"
              title="그림 1. 서울 아파트 주간 일반 매매 건수"
              points={d.market.weeks.map((w) => ({ label: md(w.start), value: w.n }))}
              source={`자료: 서울 열린데이터광장 OA-21275 · ${pub} 발행 시점 고정 집계. 가로축은 계약 주간의 시작일이며, 최근 주는 신고가 추가될 수 있습니다.`}
            />
            <table>
              <caption>표 1. 주별 일반 매매와 전용 84㎡대 거래 · 단위: 건, 원</caption>
              <thead>
                <tr>
                  <th>계약 주간</th>
                  <th>전체</th>
                  <th>84㎡대</th>
                  <th>84㎡대 중앙값</th>
                </tr>
              </thead>
              <tbody>
                {d.market.weeks.map((w) => (
                  <tr key={w.start}>
                    <th>
                      {md(w.start)}–{md(w.end)}
                    </th>
                    <td className="wk-bar">
                      <i
                        style={{ width: Math.round((92 * w.n) / peak) + "%" }}
                      />
                      {kr(w.n)}건
                    </td>
                    <td>{w.band}건</td>
                    <td>{w.median === null ? "거래 없음" : money(w.median)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="week-fine">
              발행본은 계약일로 묶은 고정 집계입니다. 마지막 주 취소 표시{" "}
              {d.market.canceled}건과 그 외 권리 거래 {d.market.rights}건을
              제외했습니다. 전용 84㎡대는 84㎡ 이상 85㎡ 미만입니다.{" "}
              <a href={d.market.sourceUrl}>서울시 실거래 원본 ↗</a>
            </p>
          </section>
          <section id="areas" className="week-chapter">
            <ReportChapterHeading number="02" eyebrow="DISTRICT COMPARISON" title="내가 보는 구는 어떤가" />
            <p>
              지난 한 주와 앞선 4주의 주당 평균을 같은 표에서 확인하세요. 중앙값
              옆의 건수가 적을수록 단지 한 곳의 거래가 대표값을 크게 움직일 수
              있습니다.
            </p>
            <table>
              <caption>표 2. 서울 25개 구 · 지난주 공개 계약 건수 순</caption>
              <thead>
                <tr>
                  <th>자치구</th>
                  <th>지난주</th>
                  <th>앞 4주 평균</th>
                  <th>84㎡대 건수 / 중앙값</th>
                </tr>
              </thead>
              <tbody>
                {d.market.areas.map((a) => (
                  <tr key={a.code}>
                    <th>
                      <Link href={"/market?district=" + a.code}>{a.name}</Link>
                    </th>
                    <td>{a.n}</td>
                    <td>{kr(a.prior / 4)}</td>
                    <td>
                      {a.band}건 / {a.median === null ? "—" : money(a.median)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {d.market.examples.length > 0 && (
              <div className="week-examples">
                <h3>같은 면적대의 실제 계약</h3>
                <p>
                  최근 계약일부터 자치구당 한 건씩 골랐습니다. 가격을 비교할
                  때는 같은 단지의 층·향·수리 상태도 따로 확인해 보세요.
                </p>
                <ul className="week-lines">
                  {d.market.examples.map((t) => (
                    <li key={t.code}>
                      <strong>
                        {t.name} · {money(t.amount)}
                      </strong>
                      <small>
                        {t.day} 계약 · {t.district} {t.dong} · 전용 {t.area}㎡ ·{" "}
                        {t.floor === null ? "층 미공개" : t.floor + "층"}
                      </small>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
          {book && (
            <section id="national" className="wk-bench week-chapter">
              <ReportChapterHeading number="03" eyebrow={`REGIONAL BENCHMARK · ${book.period}`} title="지역별 매매와 전세의 가격 수준" />
              <p>
                한국부동산원의 같은 조사에서 뽑은 지역별 아파트 중위가격입니다.
                앞의 서울 표는 그 주에 계약한 집을, 아래 표는 크기와 연식이
                다양한 조사 표본을 대상으로 합니다.
              </p>
              <table>
                <caption>
                  표 3. 기준월 {book.period} · 공표 {book.published}
                </caption>
                <thead>
                  <tr>
                    <th>지역</th>
                    <th>중위 매매가</th>
                    <th>중위 전세가</th>
                  </tr>
                </thead>
                <tbody>
                  {reportRegions.map((r) => (
                    <tr key={r.code}>
                      <th>{regionLabel(r)}</th>
                      <td>
                        <Price v={r.sale.at(-1)} />
                      </td>
                      <td>
                        <Price v={r.lease.at(-1)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="week-fine">
                <a href={book.source}>공식 통계표 ↗</a> ·{" "}
                <Link href="/regions">두 지역의 최근 6개월 비교 →</Link>
              </p>
            </section>
          )}
          <section id="rates" className="week-chapter">
            <ReportChapterHeading number="04" eyebrow="FINANCING NOTES" title={<>기준금리 {current.value.toFixed(2)}%,<br />내 대출에서 볼 항목</>} />
            <p>
              한국은행의 결정과 개별 은행 대출의 금리 변경일은 다를 수 있습니다.
              변동형 대출은 다음 재산정일과 기준지표를, 고정형은 고정기간
              종료일을 약정서에서 확인하세요.
            </p>
            <table>
              <caption>표 4. 최근 기준금리 결정 · 주 마감일 이전</caption>
              <thead>
                <tr>
                  <th>변경일</th>
                  <th>한국은행 기준금리</th>
                </tr>
              </thead>
              <tbody>
                {d.interest.changes.map((c) => (
                  <tr key={c.day}>
                    <th>{c.day}</th>
                    <td>{c.value.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="week-note">
              이자 예산 예시 · 대출잔액 1억 원에 실제 적용금리가 0.25%p 오르고
              잔액이 1년 내내 같다면, 단순 이자 차이는 연 25만 원(월평균 약 2만
              833원)입니다. 원리금 분할상환이나 우대금리 변경은 별도입니다.
            </p>
            <a href={d.interest.sourceUrl}>한국은행 기준금리 이력 ↗</a>
          </section>
          <section id="policy" className="week-chapter">
            <ReportChapterHeading number="05" eyebrow="POLICY & ANNOUNCEMENTS" title="지난주 주택정책과 정부 발표" />
            {d.policy.length === 0 ? (
              <p>
                이번 검색 범위에서 해당 주에 실을 주택 관련 발표를 확인하지
                못했습니다.
              </p>
            ) : (
              d.policy.map((a) => (
                <div className="week-story" key={a.url}>
                  <small>
                    {a.day} · {a.agency}
                  </small>
                  <h3>
                    <a href={a.url}>
                      {a.title.replace(/^\[(보도자료|장관동정)\]\s*/, "")} ↗
                    </a>
                  </h3>
                  {a.summary ? (
                    <p>{a.summary}</p>
                  ) : a.quote ? (
                    <p>원문에서 고른 대목 · “{a.quote}”</p>
                  ) : null}
                  {a.reading && <p className="week-fine">{a.reading}</p>}
                </div>
              ))
            )}
          </section>
          <section id="apply" className="week-chapter">
            <ReportChapterHeading number="06" eyebrow="SUBSCRIPTION CALENDAR" title="이번 주 청약 달력" />
            <p className="week-label">
              {issue} ~ {shift(issue, 6)} · 접수일 기준
            </p>
            <p className="week-note">
              <Link href="/calendar">전체 청약 캘린더 열기 →</Link> · 단지명을
              누르면 공급조건과 주변 시세를 볼 수 있습니다.
            </p>
            <p>
              아래 날짜는 접수기간입니다. 예비입주자 모집은 예비 순번을 정하는
              절차입니다. 정정 공고, 신청 가능 지역, 유형별 마감 시각은 각
              공고에서 확인하세요.
            </p>
            {featured.length > 0 && (
              <div className="wk-cases">
                <h3>청약 전에 비교할 두 가격</h3>
                <p className="week-fine">
                  단지별 추가 확인 {editionCatalog!.checked}. 기존 아파트 계약과
                  신규 주택의 공급조건은 연식·층·옵션이 다릅니다.
                </p>
                {featured.map((e) => {
                  const unit = e.profile.sites[0]?.units.find(
                      (u) => u.maxPrice != null,
                    ),
                    group = e.profile.compare![0],
                    deal =
                      unit &&
                      group.contracts.find(
                        (c) =>
                          c.kind === "매매" &&
                          Math.abs(c.area - unit.area) <= 3,
                      );
                  return unit && deal ? (
                    <div key={e.id}>
                      <strong>
                        <Link href={"/calendar/" + e.id}>
                          {e.profile.sites[0].name} →
                        </Link>
                      </strong>
                      <p>
                        {unit.name}형 최고 공급금액은 {money(unit.maxPrice!)}
                        입니다. {group.locality}에서 확인한 {deal.name} 전용{" "}
                        {deal.area}㎡는 {deal.day}에 {deal.price}({deal.floor}
                        )에 계약됐습니다.
                      </p>
                      <p className="week-fine">
                        <a href={e.url}>공급 공고 ↗</a> ·{" "}
                        <a href={group.url}>거래 자료 ↗</a>
                      </p>
                    </div>
                  ) : null;
                })}
              </div>
            )}
            <ul className="week-lines">
              {d.calendar.map((c, i) => (
                <li key={i}>
                  <small>
                    {c.type} · 공고 {c.published}
                  </small>
                  <strong>
                    {linked.has(c.url) ? (
                      <Link href={"/calendar/" + linked.get(c.url)}>
                        {c.name} →
                      </Link>
                    ) : (
                      <a href={c.url}>{c.name} ↗</a>
                    )}
                  </strong>
                  <span>
                    접수 {c.start}
                    {c.end !== c.start ? " ~ " + c.end : ""}
                  </span>
                </li>
              ))}
            </ul>
            <p className="week-fine">
              {d.calendar.length === 0
                ? "이번 주에 이 자료원에서 확인한 접수 일정이 없습니다. "
                : ""}
              LH 달력과 3기 신도시 공고를 선별하고, 별도로 원문을 확인한 분양
              공고를 함께 실었습니다.{" "}
              {d.hasApplyHome
                ? "청약홈 APT 분양정보도 포함합니다."
                : "전국 민간분양 전수 일정은 청약홈을 함께 확인하세요."}{" "}
              <a href={d.calendarSources[0]}>LH 달력 ↗</a> ·{" "}
              <a href="https://www.applyhome.co.kr/">청약홈 ↗</a>
            </p>
          </section>
          <footer className="report-method">
            <h2>자료와 읽는 기준</h2>
            <dl>
              <dt>실거래</dt><dd>서울시 공개 원본의 아파트 일반 매매를 계약일로 집계했습니다. 취소·권리 거래는 제외하고 전용 84㎡ 이상 85㎡ 미만의 중앙값을 함께 표시합니다. 최근 주는 신고가 덜 반영될 수 있습니다.</dd>
              <dt>지역 통계</dt><dd>한국부동산원 조사 표본의 중위가격과 실제 계약금액은 집계 대상이 다릅니다. 각 표의 기준월·공표일을 확인하세요.</dd>
              <dt>청약 일정</dt><dd>실제 발행 당시 확인한 공식 공고를 선별했습니다. 접수 가능 여부와 유형별 마감 시각은 최종 정정 공고를 기준으로 확인하세요.</dd>
            </dl>
            <div className="report-source-list"><a href={d.market.sourceUrl}>서울시 실거래</a><a href={d.interest.sourceUrl}>한국은행 기준금리</a>{book && <a href={book.source}>한국부동산원 통계</a>}</div>
            <p>
              집노트 월요일판 · 실제 집계와 원문이 확인된 항목만 싣습니다.{" "}
              {d.editor.provider === "ollama" ? "로컬 모델" : "모델"}{" "}
              {d.editor.model}이 정부 발표의 읽는 순서와 근거 구절을
              편집했습니다.
            </p>
            <Link href="/weekly">지난 호 전체 보기 →</Link>
          </footer>
        </article>
      </main>
      <DeskFoot />
    </>
  );
}
