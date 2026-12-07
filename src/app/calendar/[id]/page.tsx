import { AreaPlaces } from "@/components/area-places";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, ArrowUpRight } from "lucide-react";
import { bookAt, findProperty, propertyIds } from "@/lib/weekly/catalog";
import { matchRegion } from "@/lib/weekly/regional";
import {
  Benchmark,
  DeskHeader,
  DeskFoot,
  Price,
} from "@/components/property-desk";
import { issues, readIssue } from "@/lib/weekly/archive";
import { StructuredData } from "@/components/structured-data";
import { absoluteUrl, breadcrumbData, pageMetadata } from "@/lib/seo";
type Props = { params: Promise<{ id: string }> };
export async function generateStaticParams() {
  return (await propertyIds()).map((id) => ({ id }));
}
export const dynamicParams = false;
export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const hit = await findProperty(id);
  if (!hit) notFound();
  return pageMetadata({
    title: `${hit.entry.name} · 청약 일정과 공급조건`,
    description:
      `${hit.entry.region} ${hit.entry.name}의 ${hit.entry.kind} 접수 일정, 공급 위치와 주택형별 조건을 확인하세요. 주변 주택가격·생활시설과 모집기관 원문을 함께 제공합니다.`,
    path: `/calendar/${id}`,
  });
}
export default async function Detail({ params }: Props) {
  const hit = await findProperty((await params).id);
  if (!hit) notFound();
  const { entry: e, checked } = hit,
    b = await bookAt(checked),
    p = e.profile,
    regions = new Map<string, NonNullable<ReturnType<typeof matchRegion>>>();
  for (const site of p.sites) {
    const r = b && matchRegion(site.address, b.regions);
    if (r) regions.set(r.code, r);
  }
  const related = (
    await Promise.all(
      (await issues()).map(async (id) => ({
        id,
        match: (await readIssue(id)).calendar.some((c) => c.url === e.url),
      })),
    )
  ).filter((x) => x.match);
  return (
    <>
      <StructuredData data={breadcrumbData([
        { name: "집노트", path: "/" },
        { name: "청약 캘린더", path: "/calendar" },
        { name: e.name, path: `/calendar/${e.id}` },
      ])} />
      <StructuredData data={{
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: `${e.name} · 청약 일정과 공급조건`,
        url: absoluteUrl(`/calendar/${e.id}`),
        description: `${e.region} ${e.kind} 공고의 접수 일정과 주택형별 공급조건`,
        inLanguage: "ko-KR",
        citation: e.url,
        isPartOf: { "@type": "WebSite", "@id": absoluteUrl("/#website"), name: "집노트" },
      }} />
      <DeskHeader active="/calendar" />
      <main id="main-content" className="desk-shell">
        <Link className="desk-back" href="/calendar">
          ← 청약 캘린더
        </Link>
        <header className="desk-page-title">
          <p className="desk-label">
            {e.region} · {e.kind}
          </p>
          <h1>{e.name}</h1>
          <p>
            {p.sites[0]?.address}
            {p.sites.length > 1 ? " 외 " + (p.sites.length - 1) + "곳" : ""}
          </p>
          <small>
            공고일 {e.published} · 자료 확인 {checked}
          </small>
          <div>
            <Link className="detail-personal" href={"/research?notice=" + e.id}>
              이 공고를 내 자금 비교표에 열기 →
            </Link>
          </div>
        </header>
        <div className="detail-layout">
          <article>
            <section className="desk-panel">
              <h2>주택형별 공급조건</h2>
              {p.rentTable && p.pdf && (
                <div className="rent-file">
                  <h3>임대조건 원문 표</h3>
                  {p.rentTable.low && (
                    <>
                      <p>
                        공고문에서 총보증금이 계약금과 잔금의 합과 일치하는
                        기본조건 {p.rentTable.verifiedPairs}쌍을 확인했습니다.
                        아래는 그중 실제로 짝을 이루는 금액입니다.
                      </p>
                      <ul>
                        {[p.rentTable.low, p.rentTable.high]
                          .filter((v) => v != null)
                          .map((v) => (
                            <li key={v.deposit + "-" + v.rent}>
                              <strong>
                                보증금 {v.deposit.toLocaleString("ko-KR")}원
                              </strong>{" "}
                              · 월 {v.rent.toLocaleString("ko-KR")}원{" "}
                              <a href={p.pdf + "#page=" + v.page}>
                                원문 {v.page}쪽 ↗
                              </a>
                            </li>
                          ))}
                      </ul>
                    </>
                  )}
                  <p className="desk-note">
                    주택형·소득구간과 보증금 전환 선택에 따라 달라집니다.{" "}
                    {p.rentTable.pages.map((n) => (
                      <a key={n} href={p.pdf + "#page=" + n}>
                        조건표 {n}쪽 ↗{" "}
                      </a>
                    ))}
                  </p>
                </div>
              )}
              {p.sites.map((s, i) => (
                <div className="site-block" key={s.address + i}>
                  <h3>{s.name || "공급 단지"}</h3>
                  <p className="site-address">
                    <MapPin size={15} />
                    {s.address}
                  </p>
                  <p className="desk-note">
                    {[
                      s.homes
                        ? "단지 규모 " +
                          String(s.homes).replace(/세대$/, "") +
                          "세대"
                        : "",
                      s.move
                        ? (e.kind === "공공임대"
                            ? "공고상 최초 입주월 "
                            : "입주 예정 ") + s.move
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {s.units.length > 0 && (
                    <div className="desk-scroll">
                      <table>
                        <caption>
                          전용면적과{" "}
                          {e.kind === "공공임대"
                            ? "모집호수·기본 임대조건"
                            : "공급 세대·공고 가격"}
                        </caption>
                        <thead>
                          <tr>
                            <th>주택형</th>
                            <th>전용㎡</th>
                            <th>{e.kind === "공공임대" ? "모집¹" : "공급"}</th>
                            <th>
                              {e.kind === "공공임대"
                                ? "보증금 / 월임대료"
                                : "분양가"}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {s.units.map((u, j) => (
                            <tr key={u.name + j}>
                              <th>{u.name}</th>
                              <td>{u.area}</td>
                              <td>{u.count == null ? "—" : u.count + "호"}</td>
                              <td>
                                {e.kind === "공공임대" ? (
                                  u.deposit || u.rent ? (
                                    (u.deposit
                                      ? u.deposit + "원"
                                      : "원문 확인") +
                                    " / " +
                                    (u.rent ? u.rent + "원" : "원문 확인")
                                  ) : (
                                    "공고문 확인"
                                  )
                                ) : u.maxPrice ? (
                                  <>
                                    {u.minPrice ? (
                                      <>
                                        <Price v={u.minPrice} /> ~{" "}
                                      </>
                                    ) : (
                                      "최고 "
                                    )}
                                    <Price v={u.maxPrice} />
                                  </>
                                ) : (
                                  "공고문 확인"
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div className="desk-links">
                    <a
                      href={
                        "https://map.naver.com/p/search/" +
                        encodeURIComponent(s.address)
                      }
                    >
                      공급지 지도 ↗
                    </a>
                    <a href="https://rt.molit.go.kr/pt/gis/gis.do?mobileAt=">
                      국토부 실거래 지도 ↗
                    </a>
                  </div>
                  {(s.point || Boolean(s.places?.length)) && (
                    <AreaPlaces places={s.places ?? []} point={s.point} />
                  )}
                </div>
              ))}
              {e.kind === "공공임대" && (
                <p className="desk-note">
                  ¹ 공고의 모집 인원에는 예비자가 포함될 수 있습니다. 임대조건
                  전환·자격별 금액은 모집공고를 확인하세요.
                </p>
              )}
              {p.notes?.map((n) => (
                <p className="desk-note" key={n}>
                  {n}
                </p>
              ))}
              <a className="desk-source" href={p.pdf || e.url}>
                모집공고 원문에서 세부 조건 확인 ↗
              </a>
            </section>
            <section className="desk-panel">
              <h2>주변 시세와 계약 사례</h2>
              {b &&
                [...regions.values()].map((r) => (
                  <Benchmark key={r.code} region={r} book={b} />
                ))}
              {p.compare?.map((v, i) => (
                <div className="contract-group" key={i}>
                  <h3>{v.locality}</h3>
                  <p className="desk-note">
                    국토교통부 신고자료 · 확인 {v.checked} · 발췌{" "}
                    {v.contracts.length}건
                  </p>
                  <div className="desk-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>단지 · 계약일</th>
                          <th>면적 · 층</th>
                          <th>거래 금액</th>
                        </tr>
                      </thead>
                      <tbody>
                        {v.contracts.map((c, j) => (
                          <tr key={j}>
                            <th>
                              {c.name}
                              <small>{c.day}</small>
                            </th>
                            <td>
                              {c.area}㎡<small>{c.floor}</small>
                            </td>
                            <td>
                              {c.price}
                              <small>{c.kind}</small>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <a className="desk-source" href={v.url}>
                    계약 자료 확인 ↗
                  </a>
                </div>
              ))}
              {!p.compare?.length && (
                <p className="desk-note">
                  이 공고에 연결된 개별 계약 표본은 아직 없습니다. 지역 통계의
                  면적 구성과 개별 단지의 층·연식은 다를 수 있습니다.
                </p>
              )}
            </section>
          </article>
          <aside>
            <section className="desk-panel timeline">
              <p className="desk-label">모집기관 공고 기준</p>
              <h2>청약 일정</h2>
              <ol>
                {[
                  ...e.stages.map((s) => ({
                    name: s.type,
                    value: s.start + (s.start === s.end ? "" : " ~ " + s.end),
                  })),
                  ...(p.extraDates ?? []),
                ].map((s, i) => (
                  <li key={i}>
                    <b>{s.name}</b>
                    <span>{s.value}</span>
                  </li>
                ))}
              </ol>
              <a className="desk-btn" href={e.url}>
                공식 공고 확인 <ArrowUpRight size={16} />
              </a>
            </section>
            {related.map((r) => (
              <Link
                key={r.id}
                className="desk-related"
                href={"/weekly/" + r.id}
              >
                이 공고가 실린 {r.id.slice(5)} 월요일판 →
              </Link>
            ))}
          </aside>
        </div>
      </main>
      <DeskFoot />
    </>
  );
}
