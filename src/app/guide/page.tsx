import Link from "next/link";
import { ArrowRight, BookOpen, FileCheck2 } from "lucide-react";
import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { monthlyRegions } from "@/lib/monthly/regions";
import { latestMonthlyEdition } from "@/lib/monthly/archive";
import { PLANNED_PRICES } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";
import { GuideBuilder } from "./guide-builder";
import styles from "./guide.module.css";

export const metadata = pageMetadata({
  title: "AI 이사·매수 리서치 가이드 · 관심 지역 비교",
  description: "관심 지역 2~3곳의 실거래와 정비사업, 최근 소식을 근거와 함께 비교하는 AI 리서치 가이드입니다. 실제 자료로 작성한 마포·성동 공개 예시와 월 1크레딧 구성을 확인하세요.",
  path: "/guide",
});

export default function GuidePage() {
  return <>
    <DeskHeader active="/guide" />
    <main id="main-content" className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div><p className={styles.eyebrow}>ZIPNOTE / AI RESEARCH GUIDE</p><h1>두세 동네의 차이를,<br />내 선택의 기준으로.</h1><p className={styles.heroLead}>이사·매수를 고민하는 지역이 있다면.<br />거래의 숫자부터 정비사업의 단계까지, 근거를 따라 읽는 가이드입니다.</p></div>
          <div className={styles.heroIndex}><span>PRO MEMBERSHIP</span><strong>1<small>크레딧 / 월</small></strong><p>월간 지역 보고서와<br />AI 리서치 가이드 한 권</p><Link href="/pricing">월 {PLANNED_PRICES.pro.monthly.toLocaleString("ko-KR")}원 · 출시 예정 <ArrowRight size={14} aria-hidden="true" /></Link></div>
        </header>

        <section className={styles.sampleBanner} aria-labelledby="sample-heading">
          <div className={styles.sampleMark}><BookOpen size={25} aria-hidden="true" /><span>OPEN<br />EDITION</span></div>
          <div><p className={styles.eyebrow}>공개 예시 · AI 작성 · 2026.12.07</p><h2 id="sample-heading">마포와 성동, 거래의 숫자 뒤에 있는 차이</h2><p>실제 11월 계약과 공식 정비사업 자료로 작성한 보고서입니다. 같은 기준으로 비교하는 과정을 먼저 읽어보세요.</p></div>
          <Link href="/guide/sample">전체 가이드 읽기 <ArrowRight size={17} aria-hidden="true" /></Link>
        </section>

        <GuideBuilder regions={monthlyRegions} edition={latestMonthlyEdition.month} />

        <section className={styles.standards} aria-labelledby="standards-heading">
          <div><p className={styles.eyebrow}>THE RESEARCH STANDARD</p><h2 id="standards-heading">사실과 해석을<br />구분해서 읽습니다.</h2></div>
          <div className={styles.standardItems}>
            <article><span>FACT</span><h3>확인된 사실</h3><p>실거래의 계약일·면적·표본 수, 공식 정비사업 단계와 원문 확인일을 밝힙니다.</p></article>
            <article><span>INTERPRETATION</span><h3>AI의 해석</h3><p>데이터가 말해주는 범위와 말해주지 못하는 범위를 나누고, 근거에서 도출한 해석임을 표시합니다.</p></article>
            <article><span>SCENARIO</span><h3>조건별 시나리오</h3><p>입주 시점이나 비교 목적에 따라 다음 확인 사항을 제안합니다. 미래 가격이나 수익을 확정하지 않습니다.</p></article>
          </div>
        </section>

        <section className={styles.creditTerms} aria-labelledby="credit-heading">
          <FileCheck2 size={23} aria-hidden="true" />
          <div><h2 id="credit-heading">한 건의 완성된 가이드에 1크레딧</h2><p>Pro 결제 주기마다 1크레딧을 제공하는 구성입니다. 미사용분은 이월되지 않으며, 다음 결제 주기의 시작에 새 크레딧이 부여됩니다. 생성 실패 시 크레딧을 복구하고, 완성된 같은 버전의 재열람·다운로드에는 추가 차감이 없습니다.</p><p>유료 결제는 준비 중입니다. 이메일 인증을 마친 첫 30일 무료 체험의 가이드 1크레딧 제공 여부와 현재 생성 가능 상태는 위 이용권 안내에서 확인할 수 있습니다.</p></div>
          <Link href="/pro#access">1개월 무료 체험 <ArrowRight size={16} aria-hidden="true" /></Link>
        </section>
      </div>
    </main>
    <DeskFoot />
  </>;
}
