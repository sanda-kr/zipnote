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
      <Brand />
      {sample ? (
        <Link href="/market" className="text-link">
          다른 지역 보기 →
        </Link>
      ) : (
        <form action="/market">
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
          <button type="submit">조회</button>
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
      <p className="market-kicker">
        집노트 월간 리포트 · 서울 아파트 매매{sample ? " · 보관본" : ""}
      </p>
      <h1>{data.name} 거래 노트</h1>
      <p className="market-period">
        {monthLabel(current.period)} 계약분 · 잠정{" "}
        <span>원본 확인 {kstDate(current.checkedAt)} (한국시간)</span>
      </p>
      <p className="market-lede">
        {mm(current.period)}에 계약한 {data.name} 아파트 중 서울시 공개 자료에서
        일반 매매 <strong>{stats.count}건</strong>을 확인했습니다.
        {stats.bandCount ? (
          <>
            {" "}
            전용 84㎡대는 {stats.bandCount}건으로, 거래금액의 중앙값은{" "}
            <strong>{money(stats.bandMedian!)}</strong>입니다.
          </>
        ) : (
          <> 전용 84㎡대 거래는 이 자료에서 확인되지 않았습니다.</>
        )}
      </p>
      <h2>같은 기준으로 본 두 달</h2>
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
      <p className="market-note">
        84㎡대는 전용 84㎡ 이상 85㎡ 미만입니다. 두 달의 거래 단지·층·면적
        구성이 달라 중앙값 차이를 개별 집값의 변동률로 읽기 어렵습니다.
      </p>
      <h2>{mm(current.period)} 계약일이 최근인 거래</h2>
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
                  {t.dong} · 전용 {t.area}㎡ ·{" "}
                  {t.floor === null ? "층 미공개" : t.floor + "층"}
                </small>
              </div>
              <b>{money(t.amount)}</b>
            </li>
          ))}
        </ol>
      ) : (
        <p>공개된 일반 매매 거래가 없습니다.</p>
      )}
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
