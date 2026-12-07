import Link from "next/link";
import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { issues, readIssue } from "@/lib/weekly/archive";
import { pageMetadata } from "@/lib/seo";
import "./weekly.css";
export const metadata = pageMetadata({
  title: "월요일 주택시장 리포트",
  description:
    "월요일마다 지난주 서울 12주 실거래 흐름, 정부 발표와 금리 결정, 이번 주 청약 접수를 정리합니다.",
  path: "/weekly",
});
export default async function Archive() {
  const ids = await issues();
  return (
    <>
      <DeskHeader active="/weekly" />
      <main id="main-content" className="week-paper week-archive">
        <header className="week-mast">
          <span>집노트 리서치</span>
          <Link href="/market">월간 실거래 →</Link>
        </header>
        <p className="week-label">매주 월요일 · 집노트</p>
        <h1>월요일판 보관함</h1>
        <p className="week-deck">
          지난주에 달라진 것과 이번 주에 챙길 일정을 한 호에 담습니다.
        </p>
        {await Promise.all(
          ids.map(async (id) => {
            const d = await readIssue(id);
            return (
              <section key={id}>
                <p className="week-label">{id} 기준호</p>
                <h2>
                  <Link href={"/weekly/" + id}>
                    {d.start.slice(5)} ~ {d.end.slice(5)} 주택시장 리포트 →
                  </Link>
                </h2>
                <p>
                  서울 계약 {d.market.weeks.at(-1)!.n}건 · 기준금리{" "}
                  {d.interest.changes[0].value.toFixed(2)}% · 청약 접수 일정{" "}
                  {d.calendar.length}개
                </p>
              </section>
            );
          }),
        )}
      </main>
      <DeskFoot />
    </>
  );
}
