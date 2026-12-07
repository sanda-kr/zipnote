import Link from "next/link";
import { books } from "@/lib/weekly/catalog";
import { regionLabel } from "@/lib/weekly/regional";
import { pageMetadata } from "@/lib/seo";
import {
  DeskHeader,
  DeskFoot,
  Benchmark,
  Trend,
  Price,
} from "@/components/property-desk";
export const metadata = pageMetadata({
  title: "지역별 아파트 시세 비교 · 중위 매매가와 전세가",
  description:
    "한국부동산원 공식 조사로 지역별 아파트 중위 매매·전세가격과 최근 6개월을 같은 기준으로 비교합니다.",
  path: "/regions",
});
export default async function Regions({
  searchParams,
}: {
  searchParams: Promise<{ area?: string; compare?: string }>;
}) {
  const [b] = await books(),
    q = await searchParams,
    options = b.regions.toSorted((a, c) =>
      regionLabel(a).localeCompare(regionLabel(c), "ko"),
    );
  const a =
      options.find((r) => r.code === q.area) ??
      options.find((r) => r.code === "11000")!,
    c =
      options.find((r) => r.code === q.compare) ??
      options.find((r) => r.code === "41000")!;
  const selected = a.code === c.code ? [a] : [a, c];
  return (
    <>
      <DeskHeader active="/regions" />
      <main className="desk-shell" id="main-content">
        <header className="desk-page-title">
          <p className="desk-label">한국부동산원 · 전국주택가격동향조사</p>
          <h1>지역 시세 비교</h1>
          <p>
            관심 있는 두 지역의 매매와 전세를 같은 조사월, 같은 단위로
            비교하세요.
          </p>
          <small>
            {b.period} 기준 · {b.published} 공표 · 지역·전국 통계{" "}
            {options.length}개
          </small>
        </header>
        <form className="desk-filters" action="/regions">
          {[a, c].map((r, i) => {
            return (
              <label key={i}>
                {i === 0 ? "기준 지역" : "비교 지역"}
                <select
                  name={i === 0 ? "area" : "compare"}
                  defaultValue={r.code}
                >
                  {options.map((o) => (
                    <option value={o.code} key={o.code}>
                      {regionLabel(o)}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
          <button className="desk-btn" type="submit">
            비교하기
          </button>
        </form>
        <div className="region-panels">
          {selected.map((r) => (
            <article key={r.code} className="desk-panel">
              <Benchmark book={b} region={r} />
              <h3>최근 6개월 중위 매매가</h3>
              <Trend
                values={r.sale}
                labels={b.months}
                label={regionLabel(r) + " 매매가격 추이"}
              />
            </article>
          ))}
        </div>
        <section className="desk-panel">
          <h2>월별 비교표</h2>
          <div className="desk-scroll">
            <table>
              <caption>아파트 · 조사 표본 중위가격</caption>
              <thead>
                <tr>
                  <th>조사월</th>
                  {selected.map((r) => (
                    <th key={r.code}>
                      {regionLabel(r)}
                      <small>매매 / 전세</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.months.toReversed().map((m, i) => (
                  <tr key={m}>
                    <th>{m}</th>
                    {selected.map((r) => (
                      <td key={r.code}>
                        <Price v={r.sale[b.months.length - 1 - i]} />
                        <small>
                          <Price v={r.lease[b.months.length - 1 - i]} />
                        </small>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="desk-note">
            지역 전체 주택형을 포함하는 조사 표본의 가격입니다. 실제 계약
            중앙값과 집계 방식이 다르고 표본 개편 시에는 전후 수치 해석에 주의가
            필요합니다. <a href={b.source}>공식 통계표 내려받기 ↗</a>
          </p>
        </section>
        <Link className="desk-related" href="/market">
          서울 자치구별 실제 계약 보기 →
        </Link>
      </main>
      <DeskFoot />
    </>
  );
}
