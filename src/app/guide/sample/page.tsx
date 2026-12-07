import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Download } from "lucide-react";
import { DeskHeader, DeskFoot } from "@/components/property-desk";
import { PrintWeekly } from "@/components/print-weekly";
import { GuideDocument } from "@/components/guide-document";
import { monthlyReport } from "@/lib/monthly/archive";
import { money } from "@/lib/market/seoul";
import { buildGuideMetrics } from "@/lib/guide/presentation";
import { guideDocumentSchema, validateGuideGrounding, type GuideEvidence } from "@/lib/guide/schema";
import { GUIDE_SAMPLE_DATE, GUIDE_SAMPLE_EDITION, GUIDE_SOURCES } from "@/lib/guide/sources";
import { pageMetadata } from "@/lib/seo";
import styles from "../guide.module.css";

export const metadata = pageMetadata({
  title: "마포·성동 AI 이사·매수 가이드 · 공개 예시",
  description: "2026년 11월 실제 계약과 12월 7일 확인한 공식 정비사업 자료로 마포·성동을 비교합니다. 세 가지 결론, 수치 근거, 판단을 바꿀 신호와 다음 행동을 담은 집노트 공개 가이드입니다.",
  path: "/guide/sample",
});
const price = (value: number | null) => value === null ? "확인 자료 없음" : money(value);

export default async function GuideSamplePage() {
  const [mapo, seongdong] = await Promise.all([
    monthlyReport(GUIDE_SAMPLE_EDITION, "11440"), monthlyReport(GUIDE_SAMPLE_EDITION, "11200"),
  ]);
  if (!mapo || !seongdong) notFound();
  const reports = [mapo, seongdong];
  const snapshots = reports.map((report) => {
    const period = (value: typeof report.current) => ({ month: value.month, count: value.count, bandCount: value.bandCount, bandMedian: value.bandMedian, coverage: value.coverage, source: value.source, complexes: value.complexes });
    return { code: report.region, name: report.name, month: report.month, checked: report.checked, current: period(report.current), previous: period(report.previous) };
  });
  const metrics = buildGuideMetrics(snapshots);
  const concentration = seongdong.current.complexes.find((complex) => complex.name === "THE청아진" && complex.dong === "홍익동" && complex.lot === "150");
  const share = concentration && seongdong.current.count > 0 ? (concentration.count / seongdong.current.count * 100).toFixed(1) : null;
  const gap = mapo.current.bandMedian !== null && seongdong.current.bandMedian !== null ? Math.abs(seongdong.current.bandMedian - mapo.current.bandMedian) : null;
  const evidence: GuideEvidence[] = [
    ...snapshots.map((report, index) => ({
      id: `D${index + 1}`, kind: "data" as const, region: report.code,
      title: GUIDE_SOURCES[0].title, url: GUIDE_SOURCES[0].url,
      excerpt: JSON.stringify({ code: report.code, name: report.name, month: report.month, checked: report.checked, current: report.current, previous: report.previous }),
      published: null, checked: GUIDE_SAMPLE_DATE, publisher: GUIDE_SOURCES[0].publisher,
      dateLabel: GUIDE_SOURCES[0].dateLabel, dateType: "unknown" as const, retrieval: "published-dataset" as const,
    })),
    ...GUIDE_SOURCES.slice(1).map((source, index) => ({
      id: `S${source.number}`, kind: "official" as const, region: index === 0 || index === 2 ? "11440" : "11200",
      title: source.title, url: source.url, excerpt: source.note, publisher: source.publisher,
      dateLabel: source.dateLabel, published: index === 2 ? "2026-12-01" : index === 3 ? "2026-11-17" : null,
      checked: GUIDE_SAMPLE_DATE, dateType: index >= 2 ? "updated" as const : "unknown" as const, retrieval: "verified-source" as const,
    })),
  ];
  const document = guideDocumentSchema.parse({
    title: "마포와 성동, 내 후보에 맞는 차이는 무엇일까",
    summary: "성동의 큰 거래량을 그대로 선호도 순위로 읽기 어렵습니다. 같은 면적의 실제 계약, 정비사업의 공식 단계, 입주에 필요한 조건을 나누면 다음에 확인할 후보가 선명해집니다.",
    keyFindings: [
      {
        title: "가격의 간격보다, 비교할 집을 먼저 맞추세요",
        text: "84㎡대 중앙값은 지역별 거래 구성이 다른 표본의 비교입니다.",
        evidence: `11월 84㎡대 마포 ${mapo.current.bandCount}건의 중앙값은 ${price(mapo.current.bandMedian)}, 성동 ${seongdong.current.bandCount}건은 ${price(seongdong.current.bandMedian)}입니다.${gap === null ? "" : ` 간격은 ${money(gap)}입니다.`}`,
        interpretation: "같은 단지·연식·층을 맞춘 차이가 아닙니다. 이 숫자만으로 한 지역이 비싸거나 저평가됐다고 판단할 수 없습니다.",
        action: "두 지역에서 동일 면적의 후보 단지를 한 곳씩 골라 계약 조건을 비교하세요.", sourceIds: ["D1", "D2"],
      },
      {
        title: "성동의 거래량은 한 단지 집중을 나눠 읽으세요",
        text: "성동의 전체 건수에는 소형 단지의 거래 집중이 포함됩니다.",
        evidence: concentration ? `성동 ${seongdong.current.count}건 중 홍익동 THE청아진이 ${concentration.count}건(${share}%)입니다. 해당 계약 면적은 18.22~36.42㎡입니다.` : "현재 발행본에서 THE청아진의 거래 집중을 확인할 수 없습니다.",
        interpretation: "84㎡ 안팎을 찾는 독자에게는 소형 계약 증가가 직접적인 수요 근거가 되기 어렵습니다.",
        action: "전체 건수와 내가 찾는 면적대·후보 단지의 계약 흐름을 나눠 보세요.", sourceIds: ["D2"],
      },
      {
        title: "정비사업의 현재 단계는 입주 일정이 아닙니다",
        text: "성산시영과 성수전략 제1구역의 포털 표시를 후속 일정과 구분합니다.",
        evidence: "성산시영과 성수전략 제1구역은 확인한 공식 포털에서 모두 조합설립인가로 표시됩니다.",
        interpretation: "같은 단계 이름이라도 사업 조건은 다릅니다. 착공일·입주일·추가 분담금을 확정할 근거는 부족합니다.",
        action: "관심 필지의 정확한 구역과 최신 승인·고시, 미확정 비용을 따로 기록하세요.", sourceIds: ["S2", "S3"],
      },
    ],
    regions: [
      {
        code: "11440", name: "마포구", overview: "성산시영의 공식 단계와 신촌 2-7지구의 공람은 서로 다른 사업의 자료입니다. 소식을 하나의 진행 속도로 합치지 않습니다.",
        developments: [{ name: "성산시영아파트 재건축", stage: "조합설립인가", fact: "서울시 정비사업 정보몽땅의 현재단계 표시입니다. 포털에 기재된 조합설립인가일은 2025-12-22입니다.", asOf: "포털 인가일 2025-12-22 · 열람 2026-12-07", change: "이번 확인은 현재 포털 표시입니다. 이전 확인본과 단계가 달라졌는지는 비교 자료가 없습니다.", unconfirmed: ["사업시행계획 관련 후속 승인·조건", "공사비·추가 분담금", "이주·착공·입주 확정 일정"], evidenceQuote: "현재단계가 조합설립인가로 표시됩니다.", sourceIds: ["S2"], nextCheck: "조합·관할 구청의 최신 사업시행 관련 고시와 사업비 산정 근거를 확인하고, 포털 상태와 대조하세요." }],
        news: [{ title: "신촌(마포)2-7지구, 변경인가를 위한 공람", fact: "서울시 11월 4주 공식 목록은 마포구 공고 제2026-1911호의 사업시행계획 변경인가를 위한 공람을 안내합니다. 페이지 수정일은 2026-12-01이며 원 공고일과 같다고 볼 수 없습니다.", interpretation: "의견을 받는 공람 안내입니다. 목록만으로 변경인가가 끝났다고 판단하지 말고, 원 공고의 변경 항목과 후속 인가 고시를 확인해야 합니다.", sourceIds: ["S4"] }],
        strengths: ["같은 면적대 실거래를 기준으로 구체적인 후보 단지를 좁힐 수 있습니다.", "정비사업 단계와 공람을 서로 다른 문서로 추적할 수 있습니다."],
        limitations: ["성산시영 한 사업이 마포 전체를 대표하지 않습니다.", "개별 매물의 입주 가능일·수리 상태·권리관계는 조사 범위 밖입니다."],
      },
      {
        code: "11200", name: "성동구", overview: "거래 집중을 먼저 분리하고, 성수전략 제1구역의 단계와 제4구역의 변경 고시를 별도로 읽어야 합니다.",
        developments: [{ name: "성수전략정비구역 제1구역 재개발", stage: "조합설립인가", fact: "서울시 정비사업 정보몽땅의 현재단계 표시입니다. 포털에 기재된 조합설립인가일은 2017-07-18입니다. 성수1 주택재건축·성수전략 제4구역과 다른 사업입니다.", asOf: "포털 인가일 2017-07-18 · 열람 2026-12-07", change: "이번 확인은 현재 포털 표시입니다. 인가일의 차이를 마포와의 사업 속도·사업성 점수로 바꾸지 않았습니다.", unconfirmed: ["최신 통합심의·사업시행계획의 조건", "공사비·개별 부담금", "후속 사업 일정과 포털 반영 시차"], evidenceQuote: "현재단계가 조합설립인가로 표시됩니다.", sourceIds: ["S3"], nextCheck: "정확한 구역 번호로 최신 심의·사업시행 고시를 찾고, 조합 공지와 포털 단계가 같은 시점을 가리키는지 대조하세요." }],
        news: [{ title: "성수전략 제4구역, 정비계획의 경미한 변경", fact: "서울시 11월 2주 공식 목록은 성동구 고시 제2026-147호의 정비계획·지구단위계획 경미한 변경을 안내합니다. 페이지 수정일은 2026-11-17입니다.", interpretation: "제4구역의 계획 변경을 제1구역의 단계 변경에 합칠 수 없습니다. 착공 확정 소식으로 읽지 말고 해당 필지와 변경 도면부터 대조하세요.", sourceIds: ["S5"] }],
        strengths: ["거래 집중을 분리하면 전체 거래량과 실제 84㎡ 후보의 차이가 보입니다.", "제1·제4구역을 나누면 관심 사업의 다음 문서를 특정할 수 있습니다."],
        limitations: [concentration ? `THE청아진 ${concentration.count}건은 18.22~36.42㎡이며, 같은 고정 원본의 10월에는 이 단지 계약이 확인되지 않았습니다.` : "단지 집중을 확인할 자료가 부족합니다.", "반복된 가격·층만으로 중복 신고라고 단정하지 않습니다."],
      },
    ],
    comparison: [
      { topic: "내가 찾는 면적대인가", kind: "fact", notes: [{ code: "11440", text: `84㎡대 ${mapo.current.bandCount}건 · 중앙값 ${price(mapo.current.bandMedian)}` }, { code: "11200", text: `84㎡대 ${seongdong.current.bandCount}건 · 중앙값 ${price(seongdong.current.bandMedian)}` }], sourceIds: ["D1", "D2"], meaning: "표본의 단지·연식·층이 다릅니다. 구별 중앙값은 후보 가격의 출발점입니다.", nextCheck: "같은 면적의 후보 단지를 한 곳씩 골라 최근 계약 조건을 맞춰보세요." },
      { topic: "단계 이름 뒤에 남은 조건은 무엇인가", kind: "fact", notes: [{ code: "11440", text: "성산시영 · 조합설립인가 표시, 기재 인가일 2025-12-22" }, { code: "11200", text: "성수전략 제1구역 · 조합설립인가 표시, 기재 인가일 2017-07-18" }], sourceIds: ["S2", "S3"], meaning: "날짜 간격은 추진 속도·사업성 순위가 아닙니다. 후속 조건을 따로 확인해야 합니다.", nextCheck: "같은 종류의 최신 고시와 비용 근거를 대조하세요." },
      { topic: "이번 소식이 뜻하는 절차는 무엇인가", kind: "fact", notes: [{ code: "11440", text: "신촌 2-7지구 · 변경인가를 위한 공람 안내" }, { code: "11200", text: "성수전략 제4구역 · 정비계획의 경미한 변경 고시" }], sourceIds: ["S4", "S5"], meaning: "공람과 변경 고시는 다른 절차이고, 앞의 정비사업 두 곳과도 별개입니다.", nextCheck: "원 공고의 대상 구역·변경 내용·후속 문서 유무를 기록하세요." },
    ],
    scenarios: [
      { name: "기준", conditions: ["6개월 안 이사를 원하고, 정비사업의 확정 입주 일정을 확보하지 못한 경우"], interpretation: "준공된 후보의 실제 매물·입주 가능일을 먼저 맞춥니다. 정비사업의 새 주택은 확정 일정이 있어야 가까운 입주 후보로 비교할 수 있습니다.", uncertainty: "실제 입주 가능일·임대차 만료·생활 동선은 별도 확인이 필요합니다.", signals: [{ signal: "후보의 입주 가능일과 같은 면적·동·층의 최근 계약이 확인된다면", response: "두 지역의 우선순위를 후보별 계약·입주 조건으로 다시 비교합니다.", sourceIds: ["D1", "D2"] }] },
      { name: "개선", conditions: ["관심 사업의 후속 고시나 비교 가능한 후보 계약이 추가된 경우"], interpretation: "새 근거는 후보의 불확실성을 줄일 수 있습니다. 고시 하나로 미래 가격이나 사업 일정 전체를 확정하지 않습니다.", uncertainty: "후속 고시의 조건과 실제 비용·일정은 별도 확인이 필요합니다.", signals: [{ signal: "정확한 구역의 사업시행 관련 후속 고시와 조건이 공개된다면", response: "현재 단계와 달라진 항목을 기록하고 비용·입주 조건을 다시 묻습니다.", sourceIds: ["S2", "S3"] }] },
      { name: "악화", conditions: ["입주일이 내 일정과 맞지 않거나 새 문서에서 비용·일정의 불확실성이 커진 경우"], interpretation: "입주·비용 조건이 더 명확한 후보를 함께 비교합니다. 확인이 필요한 후보의 우선순위를 낮추고 기대만으로 기한을 고정하지 않습니다.", uncertainty: "개별 분담금·권리관계·대출 가능액은 이 보고서에서 확인하지 않았습니다.", signals: [{ signal: "공고의 대상 구역이 내 필지와 다르거나 후속 고시에도 미확정 조건이 남아 있다면", response: "해당 사업 문서가 확보될 때까지 진척 판단을 보류합니다.", sourceIds: ["S4", "S5"] }] },
    ],
    nextSteps: ["두 지역의 동일 면적 후보 단지를 한 곳씩 고릅니다.", "최근 계약의 면적·층·시점과 현재 매물 조건을 비교합니다.", "실제 입주 가능일과 출퇴근 시간대의 생활 동선을 확인합니다.", "관심 사업의 정확한 구역명·최신 고시·확인일과 미확정 항목을 기록합니다."],
    nextActions: [
      { priority: "first", title: "같은 면적의 후보 두 곳을 정하세요", reason: "지역 전체 건수와 중앙값만으로는 내 집의 조건을 비교할 수 없습니다.", check: "마포·성동에서 한 단지씩 골라 최근 계약의 면적·층·연식·시점과 현재 매물 조건을 한 표에 기록하세요.", sourceIds: ["D1", "D2"] },
      { priority: "next", title: "입주 시점과 생활 동선을 맞춰보세요", reason: "6개월 안 이사라면 정비사업의 기대보다 실제 입주 가능일이 먼저입니다.", check: "현재 거주·임대차 만료·입주 가능일을 확인하고 출퇴근 시간대에 두 후보의 이동과 주변 환경을 비교하세요.", sourceIds: ["S2", "S3"] },
      { priority: "monitor", title: "다음 달, 달라진 문서만 다시 확인하세요", reason: "공람·계획 변경과 후속 인가를 구별해야 실제 변화가 보입니다.", check: "구역명·공고번호·원문 날짜·확인일을 남기고 다음 월간판에서 승인·조건·비용 중 바뀐 항목만 대조하세요.", sourceIds: ["S2", "S3", "S4", "S5"] },
    ],
    limitations: ["최근 계약은 이후 신고·취소·정정으로 달라질 수 있습니다. 구별 집계는 가격지수나 동일 주택의 상승률이 아닙니다.", "일부 공식 사업·소식을 고른 고정 예시입니다. 모든 정비사업·뉴스를 망라하거나 실시간 생성한 결과가 아닙니다.", "출퇴근 시간·학교 배정·개별 권리관계·실제 대출 가능액은 조사하지 않았습니다. 후보 주소와 개인 조건을 정한 뒤 추가 확인해야 합니다."],
  });
  validateGuideGrounding(document, evidence, reports.map((report) => report.region), { requireEditorial: true });

  return <div className={styles.sampleFrame}>
    <DeskHeader active="/guide" />
    <main id="main-content" className={styles.sampleDocumentPage}>
      <GuideDocument document={document} evidence={evidence} metrics={metrics} checked={GUIDE_SAMPLE_DATE} sample
        tools={<><Link href="/guide">← AI 리서치 가이드</Link><div className="guide-doc-tool-actions"><a href="/reports/guide-mapo-seongdong-2026-12.pdf" download><Download size={15} aria-hidden /> PDF 내려받기</a><PrintWeekly /></div></>} />
      <aside className={styles.reportCta}><div><p>월간 지역 보고서 + AI 리서치 가이드 1크레딧</p><strong>Pro 월 19,800원 · 출시 예정</strong></div><Link href="/pricing">이용 범위와 크레딧 확인 <ArrowRight size={16} aria-hidden="true" /></Link></aside>
    </main>
    <DeskFoot />
  </div>;
}
