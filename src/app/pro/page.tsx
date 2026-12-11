import Link from "next/link";
import { ArrowUpRight, CalendarDays, MapPin, BookOpen } from "lucide-react";
import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { ProAccess } from "@/components/pro-access";
import { pageMetadata } from "@/lib/seo";
import "../research/research.css";
import styles from "./pro.module.css";

export const metadata = pageMetadata({
  title: "1개월 무료 체험 · 관심 지역 월간 리포트",
  description: "이메일과 서울 관심 지역을 등록하고 집노트 Pro를 1개월(30일) 무료로 체험하세요. 월간 지역 리포트 수신 설정과 최대 세 단지 비교를 관리하며, 카드 등록과 자동 결제는 없습니다.",
  path: "/pro",
});
export default function Page() {
  return <>
    <DeskHeader active="/pro" />
    <main id="main-content" className={"desk-shell " + styles.page}>
      <header className={styles.intro}>
        <p className={styles.eyebrow}>ZIPNOTE MEMBERSHIP</p>
        <h1>내가 고른 지역,<br />매달 읽는 한 권의 리포트.</h1>
        <p>흩어진 시세와 청약 정보를, 관심 지역의 흐름으로 읽어보세요.<br />시작은 이메일 하나와 눈여겨보는 지역이면 충분합니다.</p>
      </header>
      <div className={styles.grid}>
        <div className={styles.details}>
          <p className={styles.kicker}>한 달 동안 직접 확인하세요</p>
          <h2>더 자주 찾지 않아도,<br />변화를 놓치지 않도록.</h2>
          <div className={styles.features}>
            <article><CalendarDays size={19} aria-hidden /><div><h3>월 1회, 지역을 읽는 보고서</h3><p>계약 건수와 거래가격 분포, 지난달과의 차이를 출처·기준일과 함께 정리합니다.</p></div></article>
            <article><MapPin size={19} aria-hidden /><div><h3>서울 25개 구, 관심 지역 최대 3곳</h3><p>기본 지역과 비교할 지역을 직접 고르세요. 등록한 지역과 수신 설정은 언제든 바꿀 수 있습니다.</p></div></article>
            <article><BookOpen size={19} aria-hidden /><div><h3>읽고, 비교하고, 보관하는 리포트</h3><p>웹 보고서와 인쇄·PDF를 같은 편집 기준으로 제공합니다. Pro 체험에서는 관심 단지 세 곳의 실제 계약도 비교할 수 있습니다.</p></div></article>
          </div>
          <div className={styles.note}>
            <strong>현재 체험은 Pro 비교 기능 30일입니다.</strong>
            <p>월간 지역 보고서 전문은 웹에서 공개합니다. 이메일과 관심 지역·수신 설정은 저장되며, 정기 이메일 발송과 AI 가이드 생성은 출시 준비 중입니다.</p>
          </div>
          <div className={styles.links}>
            <Link href="/monthly">이번 달 리포트 먼저 보기 <ArrowUpRight size={15} aria-hidden /></Link>
            <Link href="/pricing">Pro 월 19,800원 · 상세 요금제 <ArrowUpRight size={15} aria-hidden /></Link>
          </div>
          <p className={styles.terms}>체험은 최초 시작부터 30일입니다. 종료 후 무료 열람으로 돌아가며, 별도의 유료 신청 전에는 청구하지 않습니다.</p>
        </div>
        <ProAccess />
      </div>
    </main>
    <DeskFoot />
  </>;
}
