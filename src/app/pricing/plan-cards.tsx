import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import {
  PLANS,
  PLANNED_PRICES,
  PRICING_POLICY,
} from "@/lib/plans";
import styles from "./pricing.module.css";

const won = (value: number) => Math.round(value).toLocaleString("ko-KR");

export function PlanCards() {
  return (
    <section aria-labelledby="plans-heading" className={styles.planSection}>
      <div className={styles.planHeading}>
        <div>
          <p className={styles.kicker}>MEMBERSHIP</p>
          <h2 id="plans-heading">읽는 깊이에 맞게 선택하세요.</h2>
        </div>
        <p className={styles.planHeadingNote}>월간 보고서 + AI 리서치 가이드 1크레딧</p>
      </div>

      <p className={styles.launchNote}>
        <strong>유료 구독 출시 준비 중</strong>
        아래 Pro 금액은 부가세를 포함한 예정 가격입니다. 지금은 결제 없이
        {" "}{PRICING_POLICY.trialDays}일 체험할 수 있습니다.
      </p>

      <div className={styles.cards}>
        {PLANS.map((plan) => (
          <article
            key={plan.id}
            className={`${styles.card} ${plan.id === "pro" ? styles.proCard : ""}`}
            aria-labelledby={`plan-${plan.id}`}
          >
            <div className={styles.cardTop}>
              <p className={styles.planEyebrow}>{plan.eyebrow}</p>
              <div className={styles.planName}>
                <h3 id={`plan-${plan.id}`}>{plan.name}</h3>
                <span>{plan.id === "pro" ? "정식 출시 예정" : "지금 무료"}</span>
              </div>
              <p className={styles.planDescription}>{plan.description}</p>
              <div className={styles.priceArea}>
                <p className={styles.price}>
                  <strong>{won(PLANNED_PRICES[plan.id].monthly)}</strong>
                  <span>원{plan.id === "pro" ? " / 월" : ""}</span>
                </p>
                <p className={styles.priceDetail}>
                  {plan.id === "free"
                    ? "공개 자료는 언제든 무료로 읽을 수 있습니다."
                    : "부가세 포함 예정 가격 · AI 가이드 1크레딧 포함"}
                </p>
              </div>
              <Link
                className={`${styles.button} ${plan.id === "pro" ? styles.buttonLight : styles.buttonOutline}`}
                href={plan.href}
              >
                {plan.action}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <p className={styles.actionNote}>
                {plan.id === "pro"
                  ? "카드 등록 없음 · 체험 종료 후 자동 청구 없음"
                  : "발행된 월간 보고서부터 확인해 보세요."}
              </p>
            </div>
            <div className={styles.cardFeatures}>
              <h4>지금 이용할 수 있어요</h4>
              <ul>
                {plan.currentFeatures.map((feature) => (
                  <li key={feature}>
                    <Check size={16} aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <div className={styles.plannedFeatures}>
                <h4>월간 구독 출시 후 <span>예정</span></h4>
                <ul>
                  {plan.plannedFeatures.map((feature) => (
                    <li key={feature}>
                      <span className={styles.featureDot} aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        ))}
      </div>
      <p className={styles.underCards}>
        정식 출시 전까지 월간 보고서는 공개됩니다. 관심 지역 수에 따른 구독 구분과
        AI 가이드 크레딧·월간 이메일 발송은 준비 중입니다.
      </p>
    </section>
  );
}
