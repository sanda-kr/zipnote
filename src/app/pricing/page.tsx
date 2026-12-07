import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, Mail } from "lucide-react";
import { DeskFoot, DeskHeader } from "@/components/property-desk";
import { AI_GUIDE_POLICY, PLAN_COMPARISON, PRICING_POLICY } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";
import { PlanCards } from "./plan-cards";
import styles from "./pricing.module.css";

export const metadata = pageMetadata({
  title: "요금제 · 관심 지역 월간 리서치 구독",
  description:
    "집노트 Pro는 월 19,800원에 관심 지역 월간 보고서와 AI 이사·매수 리서치 가이드 1크레딧을 제공하는 구성으로 준비 중입니다. 1개월 무료 체험의 제공 범위와 크레딧 기준을 확인하세요.",
  path: "/pricing",
});

const chapters = [
  ["01", "이번 달 핵심 변화", "관심 지역에서 무엇이 달라졌는지, 먼저 읽을 내용을 짧게 정리합니다."],
  ["02", "실거래의 흐름", "거래량과 가격, 면적대별 차이를 같은 기간과 기준으로 살펴봅니다."],
  ["03", "관심 지역 비교", "선택한 지역을 함께 놓고 차이와 다음 달 확인할 지점을 읽습니다."],
  ["04", "청약과 자료의 근거", "확인할 공급 일정과 원문, 집계 기준일을 보고서 안에 함께 담습니다."],
] as const;

const questions = [
  {
    title: "무료 체험이 끝나면 결제되나요?",
    answer: `아니요. 카드 정보를 받지 않으며, 신청이 완료된 시점부터 ${PRICING_POLICY.trialDays}일이 지나면 Pro 체험이 종료됩니다. 체험 종료일은 이용권 화면에서 확인할 수 있습니다. 공개 월간 보고서와 무료 기능은 계속 이용할 수 있습니다.`,
  },
  {
    title: "지금 이메일로 보고서를 받을 수 있나요?",
    answer: "현재는 관심 지역과 월간 보고서 수신 신청을 저장하고 있습니다. 정기 이메일 발송은 준비 중입니다. 그동안 발행된 월간 보고서는 웹에서 읽거나 인쇄해 PDF로 보관할 수 있습니다. 정식 발송 시작 일정은 추후 안내합니다.",
  },
  {
    title: "어떤 지역을 살펴볼 수 있나요?",
    answer: "월간 실거래 보고서는 서울 25개 자치구에서 시작합니다. 체험 신청 때 목록에 있는 관심 지역을 최대 3곳 선택할 수 있습니다. 지역별 원천 자료가 충분한 범위부터 확장하며, 자료가 없는 지역의 수치를 임의로 채우지 않습니다.",
  },
  {
    title: "보고서는 얼마나 자주 발행하나요?",
    answer: "관심 지역 구독은 월 1회 보고서를 받는 구성으로 준비하고 있습니다. 거래 신고와 원자료 공표 시차를 반영해 보고서마다 계약 기간·집계 기준일·확인일을 표시합니다. 월간 이메일 발행일은 정식 구독 시작 전에 안내합니다.",
  },
  {
    title: "내 집이나 보유 자산을 등록해야 하나요?",
    answer: "아니요. 보고서를 읽고 싶은 지역을 직접 선택하면 됩니다. 관심 지역은 거주지나 보유 자산으로 간주하지 않습니다. 단지 비교에 입력하는 자금 조건도 사용자가 정한 계산 가정으로 다룹니다.",
  },
  {
    title: "AI 가이드 크레딧은 어떻게 사용하나요?",
    answer: "정식 Pro는 결제 주기마다 1크레딧을 제공하는 구성입니다. 선택한 2~3개 지역의 가이드 한 건이 정상 완성되면 1크레딧을 사용합니다. 생성에 실패한 건은 크레딧을 돌려주고, 완성된 같은 버전의 재열람과 다운로드에는 추가 크레딧을 쓰지 않습니다. 크레딧 기능은 현재 준비 중입니다.",
  },
  {
    title: "남은 크레딧은 다음 달로 넘어가나요?",
    answer: "미사용 크레딧은 이월되지 않습니다. 달력의 매월 1일이 아니라 각 구독의 다음 결제 주기가 시작될 때 이전 크레딧이 종료되고 새 1크레딧이 제공되는 구성입니다. 월간 보고서를 읽는 데는 크레딧이 필요하지 않습니다. 실제 결제 시작 전 정확한 주기 시작·종료일을 안내합니다.",
  },
  {
    title: "무료 체험에도 AI 가이드가 포함되나요?",
    answer: "AI 가이드가 열리면 이메일 인증을 완료한 첫 30일 체험에 1크레딧을 제공하는 구성으로 준비하고 있습니다. 반복 신청으로 체험 크레딧을 다시 발급하지 않습니다. 현재 체험에서는 공개 보고서와 최대 세 후보 비교·기록·인쇄를 이용할 수 있습니다.",
  },
  {
    title: "월간 요금을 지금 결제할 수 있나요?",
    answer: "현재 유료 결제는 열려 있지 않습니다. Pro 월 19,800원은 부가세를 포함한 정식 출시 예정 가격입니다. 실제 판매 전 제공 범위, 결제 주기, 취소·환불 조건을 안내하고 별도 동의를 받습니다. 연간 요금제는 판매하지 않습니다.",
  },
] as const;

export default function PricingPage() {
  return (
    <>
      <DeskHeader active="/pricing" />
      <main id="main-content" className={styles.page}>
        <div className={styles.shell}>
          <header className={styles.intro}>
            <div>
              <p className={styles.kicker}>ZIPNOTE RESEARCH MEMBERSHIP</p>
              <h1>내가 관심 있는 지역을,<br />한 달에 한 번 깊이 읽다.</h1>
              <p className={styles.lead}>
                이사·매수를 앞두고 비교할 동네가 있다면.<br />
                실거래와 청약, 관심 지역의 변화를 한 권으로 살펴보세요.
              </p>
            </div>
            <aside className={styles.introNote} aria-label="구독 안내">
              <span>MONTHLY RESEARCH</span>
              <strong>월 1회</strong>
              <p>선택한 관심 지역을 중심으로<br />차곡차곡 쌓이는 주택시장 기록</p>
              <Link href="/monthly">공개 보고서 먼저 읽기 <ArrowRight size={16} aria-hidden="true" /></Link>
            </aside>
          </header>

          <PlanCards />

          <section className={styles.guideSection} aria-labelledby="guide-heading">
            <div className={styles.guideIntro}>
              <p className={styles.kicker}>ONE CREDIT, YOUR NEXT MOVE</p>
              <h2 id="guide-heading">관심 지역을 읽은 다음,<br />내 선택을 정리하는 한 권.</h2>
              <p>이사·매수를 고민하는 2~3개 지역을 골라보세요. 실거래와 청약, 정비사업의 공식 진행 단계와 최근 뉴스의 근거를 모아 AI 리서치 가이드로 정리하는 구성입니다.</p>
              <Link href="/guide">AI 가이드 구성 보기 <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
            <div className={styles.creditCard}>
              <div><span>Pro에 포함 · 준비 중</span><strong>{AI_GUIDE_POLICY.creditsPerBillingCycle}<small>크레딧 / 결제 주기</small></strong></div>
              <ul>
                <li><strong>확인된 사실</strong><span>공식 자료·계약 기간·정비사업 상태</span></li>
                <li><strong>AI의 해석</strong><span>지역 간 차이와 추가로 확인할 질문</span></li>
                <li><strong>조건별 시나리오</strong><span>선택 지역·검토 목적·기간에 따른 비교</span></li>
              </ul>
              <p>완성된 가이드 1건 = 1크레딧<br />미사용분 이월 없음 · 실패 시 복구 · 같은 버전 재열람 무료</p>
            </div>
          </section>

          <section className={styles.reportSection} aria-labelledby="report-heading">
            <div className={styles.sectionHeading}>
              <div>
                <p className={styles.kicker}>INSIDE YOUR REPORT</p>
                <h2 id="report-heading">매달, 한 권에 담을 내용</h2>
              </div>
              <p>숫자의 변화와 그 근거를 함께 읽는 보고서.<br />관심 지역 월간 구독의 구성안입니다.</p>
            </div>
            <div className={styles.chapters}>
              {chapters.map(([number, title, description]) => (
                <article key={number}>
                  <span className={styles.chapterNumber} aria-hidden="true">{number}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
            <div className={styles.sampleCallout}>
              <BookOpen size={22} aria-hidden="true" />
              <p><strong>현재 발행된 보고서를 먼저 확인하세요.</strong><span>서울 자치구별 월간 실거래 보고서를 웹에서 읽고 PDF로 보관할 수 있습니다.</span></p>
              <Link href="/monthly">월간 보고서 보기 <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          </section>

          <section className={styles.comparisonSection} aria-labelledby="comparison-heading">
            <div className={styles.sectionHeading}>
              <div>
                <p className={styles.kicker}>PLAN DETAILS</p>
                <h2 id="comparison-heading">제공 범위를 한눈에</h2>
              </div>
              <p>현재 이용 범위와 월간 구독 출시 구성을 확인하세요.</p>
            </div>
            <div className={styles.tableScroll} role="region" aria-label="요금제별 제공 범위 표" tabIndex={0}>
              <table className={styles.comparison}>
                <caption className={styles.visuallyHidden}>집노트 Free와 Pro의 현재 기능 및 출시 예정 기능 비교</caption>
                <thead>
                  <tr><th scope="col">제공 내용</th><th scope="col">상태</th><th scope="col">Free</th><th scope="col">Pro</th></tr>
                </thead>
                <tbody>
                  {PLAN_COMPARISON.map((row) => (
                    <tr key={row.feature}>
                      <th scope="row">{row.feature}</th>
                      <td><span className={row.status === "planned" ? styles.statusPlanned : styles.statusAvailable}>{row.status === "planned" ? "출시 예정" : "현재 제공"}</span></td>
                      <td>{row.free}</td>
                      <td>{row.pro}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={styles.tableNote}>현재 Pro 기능은 30일 무료 체험으로 이용합니다. 지역 수 구분과 AI 가이드 크레딧은 정식 구독 출시 구성안이며, 월간 보고서 열람에는 크레딧을 쓰지 않습니다.</p>
          </section>

          <section className={styles.stepsSection} aria-labelledby="steps-heading">
            <div>
              <p className={styles.kicker}>A MONTH WITH ZIPNOTE</p>
              <h2 id="steps-heading">관심을 정하고,<br />기록을 쌓아보세요.</h2>
            </div>
            <ol className={styles.steps}>
              <li><span><Mail size={18} aria-hidden="true" />01</span><div><h3>이메일과 관심 지역 등록</h3><p>읽고 싶은 지역을 선택하고 1개월 무료 체험을 시작하세요. 월간 보고서 수신 여부도 직접 정합니다.</p></div></li>
              <li><span><BookOpen size={18} aria-hidden="true" />02</span><div><h3>발행된 보고서 먼저 읽기</h3><p>지역별 실거래를 살펴보고 후보 단지를 비교해 보세요. 공개 보고서는 지금 바로 열 수 있습니다.</p></div></li>
              <li><span><CalendarDays size={18} aria-hidden="true" />03</span><div><h3>월간 구독 시작 전 안내 확인</h3><p>보고서 제공 범위와 발송 일정, 가격을 확인한 뒤 구독 여부를 정합니다. 체험만으로 결제되지 않습니다.</p></div></li>
            </ol>
          </section>

          <section className={styles.faqSection} aria-labelledby="faq-heading">
            <div><p className={styles.kicker}>QUESTIONS & ANSWERS</p><h2 id="faq-heading">궁금한 점을 모았어요.</h2></div>
            <div className={styles.questions}>
              {questions.map((question) => (
                <details key={question.title}>
                  <summary>{question.title}<span aria-hidden="true">+</span></summary>
                  <p>{question.answer}</p>
                </details>
              ))}
            </div>
          </section>

          <section className={styles.finalCta} aria-labelledby="start-heading">
            <div><p>YOUR NEXT HOME, BETTER INFORMED</p><h2 id="start-heading">다음 달의 변화도,<br />내 관심 지역에서 시작하세요.</h2></div>
            <div><Link href="/pro#access" className={`${styles.button} ${styles.buttonLight}`}>1개월 무료 체험 <ArrowRight size={17} aria-hidden="true" /></Link><span>현재는 Pro 비교 기능 30일 · 카드 등록·자동 청구 없음</span></div>
          </section>
        </div>
      </main>
      <DeskFoot />
    </>
  );
}
