import Link from "next/link";
import {getSupabaseConfig} from "@/lib/supabase/config";
import { Brand } from "./brand";
import {
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  BookOpen,
} from "lucide-react";
import type { Region, Benchmarks } from "@/lib/weekly/regional";
import { regionLabel } from "@/lib/weekly/regional";
import { money } from "@/lib/market/seoul";
import "@/app/desk.css";
const nav = [
  { url: "/monthly", name: "월간 지역 리포트", icon: BookOpen },
  { url: "/research", name: "내 후보 비교", icon: ChartNoAxesCombined },
  { url: "/calendar", name: "청약 캘린더", icon: CalendarDays },
  { url: "/pricing", name: "요금제", icon: BookOpen },
];
export function DeskHeader({ active }: { active?: string }) {
  return (
    <header className="desk-mast">
      <div className="desk-mast-inner">
        <Brand />
        <nav aria-label="부동산 메뉴">
          {nav.map((x) => (
            <Link
              key={x.url}
              href={x.url}
              aria-current={active === x.url ? "page" : undefined}
            >
              {x.name}
            </Link>
          ))}
        </nav>
        <div className="desk-account">
          <Link className="desk-login" href={getSupabaseConfig()?"/login":"/pro#access"}>
            {getSupabaseConfig()?"로그인":"내 구독"}
          </Link>
          <Link className="desk-trial" href="/pro#access">1개월 무료 체험 <ArrowUpRight size={14} aria-hidden /></Link>
        </div>
      </div>
    </header>
  );
}
export function DeskFoot() {
  return (
    <footer className="desk-foot">
      <div className="desk-foot-top">
        <div className="desk-foot-brand"><Brand /><p>내가 궁금한 동네를, 더 깊이 이해하는 시간.</p></div>
        <nav aria-label="하단 메뉴">
          <Link href="/monthly">월간 지역 리포트</Link>
          <Link href="/weekly">주간 리포트</Link>
          <Link href="/regions">지역 시세</Link>
          <Link href="/pricing">요금제</Link>
          <Link href="/pro#access">내 구독 관리</Link>
          <Link href="/privacy">개인정보 처리방침</Link>
        </nav>
      </div>
      <div className="desk-foot-bottom"><span>© {new Date().getFullYear()} SANDA. ZIPNOTE RESEARCH.</span><span>공식 자료를 바탕으로 작성하는 독립 부동산 리서치</span></div>
    </footer>
  );
}
export function Price({ v }: { v: number | null | undefined }) {
  return <>{v == null ? "미공표" : money(v)}</>;
}
export function Benchmark({
  region: r,
  book: b,
}: {
  region: Region;
  book: Benchmarks;
}) {
  return (
    <section className="region-bench">
      <div className="desk-section-top">
        <div>
          <p className="desk-label">한국부동산원 · {b.period} 조사</p>
          <h3>{regionLabel(r)} 아파트 시세</h3>
        </div>
        <Link href={"/regions?area=" + r.code}>
          지역 비교 <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className="price-pair">
        <div>
          중위 매매가격
          <strong>
            <Price v={r.sale.at(-1)} />
          </strong>
        </div>
        <div>
          중위 전세가격
          <strong>
            <Price v={r.lease.at(-1)} />
          </strong>
        </div>
      </div>
      <p className="desk-note">
        지역 전체 면적대를 포함한 조사 표본의 중간 가격입니다. 공표일{" "}
        {b.published}. <a href={b.index}>통계 원문 ↗</a>
      </p>
    </section>
  );
}
export function Trend({
  values,
  labels,
  label,
}: {
  values: (number | null)[];
  labels: string[];
  label: string;
}) {
  const present = values.filter((v): v is number => v !== null),
    max = Math.max(...present, 1);
  return (
    <div className="desk-trend" aria-label={label}>
      {values.map((v, i) => (
        <div className="trend-col" key={labels[i]}>
          <span>
            {v === null ? "—" : Number((v / 10000).toFixed(2)) + "억"}
          </span>
          <i style={{ height: (v === null ? 0 : (v / max) * 68) + "px" }} />
          <small>{labels[i].slice(2).replace("-", ".")}</small>
        </div>
      ))}
    </div>
  );
}
