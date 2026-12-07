import { TRIAL_DAYS } from "@/lib/research/trial-policy";

/**
 * Public product and pricing copy. Planned values are proposals, never access
 * control. Current candidate access is enforced by the research API; region
 * preferences collected at enrollment do not create a paid subscription.
 */
export const PRICING_POLICY = {
  currency: "KRW",
  priceStatus: "planned",
  paidBilling: "not-open",
  vatIncludedInPlannedPrice: true,
  trialDays: TRIAL_DAYS,
  cardRequired: false,
  automaticCharge: false,
  monthlyEmailDelivery: "planned",
  regionEntitlements: "planned-not-enforced",
} as const;

export type PlanId = "free" | "pro";

export const PLANNED_PRICES = {
  free: { monthly: 0 },
  pro: { monthly: 19_800 },
} as const;

/** Product policy only: issuance and consumption must be checked by the server. */
export const AI_GUIDE_POLICY = {
  availability: "planned",
  creditsPerBillingCycle: 1,
  trialCredits: 1,
  trialRequiresVerifiedEmail: true,
  minimumRegions: 2,
  maximumRegions: 3,
  rollover: false,
  resetAt: "billing-cycle-boundary",
  consumeOn: "completed-report",
  failedJobReturnsCredit: true,
  sameVersionReadAndDownloadCost: 0,
} as const;

type Plan = {
  id: PlanId;
  name: string;
  eyebrow: string;
  description: string;
  currentFeatures: readonly string[];
  plannedFeatures: readonly string[];
  plannedRegionLimit: number;
  href: string;
  action: string;
};

export const PLANS: readonly Plan[] = [
  {
    id: "free",
    name: "Free",
    eyebrow: "먼저 읽어보는 집노트",
    description: "공개 리포트로 관심 지역의 흐름을 살펴보세요.",
    currentFeatures: [
      "공개 월간 보고서와 서울 실거래 열람",
      "청약 캘린더와 지역 시세 확인",
      "단지 한 곳의 실거래·자금 비교",
    ],
    plannedFeatures: [
      "관심 지역 1곳의 월간 핵심 요약",
      "신청한 이메일로 월 1회 요약 전달",
    ],
    plannedRegionLimit: 1,
    href: "/monthly",
    action: "무료 리포트 읽기",
  },
  {
    id: "pro",
    name: "Pro",
    eyebrow: "내 관심 지역을 꾸준히 읽는 구독",
    description: "월간 지역 보고서와 나의 이사·매수 비교 가이드.",
    currentFeatures: [
      "Free의 공개 자료 모두 열람",
      `최대 세 후보 비교 · ${TRIAL_DAYS}일 체험`,
      "지난 확인 기록과 내 비교표 인쇄·PDF 저장",
    ],
    plannedFeatures: [
      "관심 지역 최대 3곳의 월간 전체 보고서",
      "AI 이사·매수 리서치 가이드 월 1크레딧",
      "선택한 2~3개 지역·정비사업·최근 뉴스 비교",
      "월 1회 이메일 전달 · 수신 신청 시",
    ],
    plannedRegionLimit: 3,
    href: "/pro#access",
    action: "1개월 무료 체험",
  },
] as const;

export const PLAN_COMPARISON = [
  {
    feature: "공개 월간 보고서 · 청약 캘린더",
    status: "available",
    free: "공개 자료 열람",
    pro: "공개 자료 열람",
  },
  {
    feature: "단지별 실거래 · 자금 비교",
    status: "available",
    free: "한 곳 분석",
    pro: "최대 세 곳 비교",
  },
  {
    feature: "내 비교 기록 · 비교표 인쇄",
    status: "available",
    free: "—",
    pro: `${TRIAL_DAYS}일 체험에서 제공`,
  },
  {
    feature: "월간 보고서의 관심 지역",
    status: "planned",
    free: "1곳",
    pro: "최대 3곳",
  },
  {
    feature: "매달 받는 보고서",
    status: "planned",
    free: "핵심 요약",
    pro: "전체 보고서 · 지역 비교",
  },
  {
    feature: "AI 이사·매수 리서치 가이드",
    status: "planned",
    free: "구성 안내",
    pro: "결제 주기마다 1크레딧",
  },
  {
    feature: "이메일 전달",
    status: "planned",
    free: "월 1회 · 수신 신청 시",
    pro: "월 1회 · 수신 신청 시",
  },
] as const;
