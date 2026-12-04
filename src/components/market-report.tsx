import Link from "next/link";
import { Brand } from "./brand";
import {
  defaultDistrict,
  districts,
  kstDate,
  money,
  monthLabel,
  sourceUrl,
  type Report,
} from "@/lib/market/seoul";
import "@/app/market/report.css";

export function MarketHeader({
  sample = false,
  code = defaultDistrict,
}: {
  sample?: boolean;
  code?: string;
}) {
  return (
    <header className="market-header">
      <div className="market-masthead">
        <Brand />
        <span>공개자료 리포트</span>
      </div>
      {sample ? (
        <Link href="/market" className="text-link">
          다른 지역 보기 →
        </Link>
      ) : (
        <form action="/market" method="get" aria-label="자치구별 리포트 조회">
          <label htmlFor="district">서울 자치구</label>
          <select id="district" name="district" defaultValue={code}>
            {Object.entries(districts)
              .sort((a, b) => a[1].localeCompare(b[1], "ko"))
              .map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </select>
          <button type="submit" className="button button-primary">
            조회
          </button>
        </form>
      )}
    </header>
  );
}
export function MarketReport({
  data,
  sample = false,
}: {
  data: Report;
  sample?: boolean;
}) {
  const [current, previous] = data.months;
  const { stats } = current;
  const mm = (m: string) => Number(m.slice(4)) + "월";
  return (
    <article className="market-sheet">
      <header className="market-report-heading">
        <p className="market-kicker">
          <span>집노트 월간 리포트 · 서울 아파트 매매</span>
          {sample && <span className="market-edition">고정 발행본</span>}
        </p>
        <h1>{data.name} 거래 노트</h1>
        <p className="market-period">
          {monthLabel(current.period)} 계약분 · 잠정{" "}
          <span>
            원본 확인{" "}
            <time dateTime={current.checkedAt}>
              {kstDate(current.checkedAt)}
            </time>{" "}
            (한국시간)
          </span>
        </p>
      </header>
      {sample && (
        <p className="market-archive-note">
          서울시 실제 공개자료로 작성한 보관본입니다. 표시된 확인일 이후의
          신고·취소는 이 발행본에 반영되지 않습니다.
        </p>
      )}
      <p className="market-lede">
        {mm(current.period)}에 계약한 {data.name} 아파트 중 서울시 공개 자료에서
        일반 매매 <strong>{stats.count}건</strong>을 확인했습니다.
        {stats.bandCount ? (
          <>
            {" "}
            <span className="market-unit">전용 84㎡대</span>는 {stats.bandCount}
            건으로, 거래금액의 중앙값은{" "}
            <strong className="market-unit">{money(stats.bandMedian!)}</strong>
            입니다.
          </>
        ) : (
          <> 전용 84㎡대 거래는 이 자료에서 확인되지 않았습니다.</>
        )}
      </p>
      <section
        className="market-section"
        aria-labelledby="market-comparison-title"
      >
        <h2 id="market-comparison-title">같은 기준으로 본 두 달</h2>
        <p className="market-scroll-hint">
          가로로 밀어 월별 거래금액을 비교할 수 있습니다.
        </p>
        <div
          className="market-table-scroll"
          tabIndex={0}
          role="region"
          aria-label="계약월별 거래 비교 표, 가로 스크롤 가능"
        >
          <table className="market-stats">
            <caption className="sr-only">
              계약월별 일반 매매 및 전용면적 84㎡ 이상 85㎡ 미만 거래
            </caption>
            <thead>
              <tr>
                <th scope="col">계약월</th>
                <th scope="col">일반 매매</th>
                <th scope="col">84㎡대</th>
                <th scope="col">84㎡대 중앙값</th>
              </tr>
            </thead>
            <tbody>
              {[previous, current].map((m) => (
                <tr key={m.period}>
                  <th scope="row">{mm(m.period)}</th>
                  <td>{m.stats.count}건</td>
                  <td>{m.stats.bandCount}건</td>
                  <td>
                    {m.stats.bandMedian === null
                      ? "거래 없음"
                      : money(m.stats.bandMedian)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="market-note">
          84㎡대는 전용 84㎡ 이상 85㎡ 미만입니다. 두 달의 거래 단지·층·면적
          구성이 달라 중앙값 차이를 개별 집값의 변동률로 읽기 어렵습니다.
        </p>
      </section>
      <section className="market-section" aria-labelledby="market-latest-title">
        <h2 id="market-latest-title">
          {mm(current.period)} 계약일이 최근인 거래
        </h2>
        {stats.latest.length ? (
          <ol className="market-trades">
            {stats.latest.map((t, i) => (
              <li key={i}>
                <time
                  dateTime={
                    t.day.slice(0, 4) +
                    "-" +
                    t.day.slice(4, 6) +
                    "-" +
                    t.day.slice(6)
                  }
                >
                  {t.day.slice(4, 6)}.{t.day.slice(6)}
                </time>
                <div>
                  <strong>{t.name}</strong>
                  <small>
                    {t.dong} ·{" "}
                    <span className="market-unit">전용 {t.area}㎡</span> ·{" "}
                    <span className="market-unit">
                      {t.floor === null ? "층 미공개" : t.floor + "층"}
                    </span>
                  </small>
                </div>
                <b className="market-unit">{money(t.amount)}</b>
              </li>
            ))}
          </ol>
        ) : (
          <p>공개된 일반 매매 거래가 없습니다.</p>
        )}
      </section>
      <footer className="market-source">
        <h2>자료를 읽을 때</h2>
        <p>
          {mm(current.period)} 아파트 항목 {stats.total}건에서 취소 표시{" "}
          {stats.canceled}건, 나머지 중 분양권·입주권 등 권리 거래{" "}
          {stats.rights}건을 제외했습니다. 신고·취소가 뒤늦게 반영되면 건수와
          중앙값이 달라집니다. 거래일은 계약일 기준입니다.
        </p>
        <p>
          출처{" "}
          <a href={sourceUrl}>
            서울특별시 열린데이터광장 · 부동산 실거래가 정보 (OA-21275)
          </a>
        </p>
      </footer>
    </article>
  );
}
