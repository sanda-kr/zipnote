import type { WorkspaceData, Complex, Briefing, Report } from "@/lib/domain";

// Fictional fixtures for the explicit /demo experience only. Never fall back to
// these objects when a live Supabase query fails or returns no data.
const catalog: Complex[] = [
  { id: "11111111-1111-4111-8111-111111111111", name: "연남 숲길마을", district: "서울 마포구", regionCode: "11440", address: "가상 예시 주소 · 마포구 연남동", areaLabel: "전용 84㎡", builtYear: 2016, households: 480, isSample: true, samplePrice: "12억 4,000", sampleChange: "+2.5%", sampleSeries: [36, 32, 39, 37, 46, 43, 51, 58, 54, 65, 68, 75] },
  { id: "22222222-2222-4222-8222-222222222222", name: "성수 리버가든", district: "서울 성동구", regionCode: "11200", address: "가상 예시 주소 · 성동구 성수동", areaLabel: "전용 59㎡", builtYear: 2019, households: 720, isSample: true, samplePrice: "15억 2,000", sampleChange: "+1.3%", sampleSeries: [44, 41, 48, 46, 43, 53, 51, 57, 63, 61, 67, 71] },
  { id: "33333333-3333-4333-8333-333333333333", name: "분당 느티마을", district: "성남 분당구", regionCode: "41135", address: "가상 예시 주소 · 분당구 정자동", areaLabel: "전용 84㎡", builtYear: 2004, households: 960, isSample: true, samplePrice: "10억 8,000", sampleChange: "-0.9%", sampleSeries: [70, 68, 72, 64, 67, 61, 63, 57, 60, 55, 54, 51] },
  { id: "44444444-4444-4444-8444-444444444444", name: "망원 한강테라스", district: "서울 마포구", regionCode: "11440", address: "가상 예시 주소 · 마포구 망원동", areaLabel: "전용 74㎡", builtYear: 2017, households: 360, isSample: true, samplePrice: "11억 6,000", sampleChange: "+0.7%", sampleSeries: [40, 43, 41, 44, 48, 45, 49, 50, 48, 52, 55, 56] },
  { id: "55555555-5555-4555-8555-555555555555", name: "왕십리 햇살정원", district: "서울 성동구", regionCode: "11200", address: "가상 예시 주소 · 성동구 행당동", areaLabel: "전용 84㎡", builtYear: 2018, households: 640, isSample: true, samplePrice: "13억 1,000", sampleChange: "+1.1%", sampleSeries: [41, 42, 45, 43, 48, 51, 49, 54, 56, 58, 57, 61] },
];

const briefings: Briefing[] = [
  { id: "demo-event-1", title: "관심 평형에 새 거래가 확인됐어요", summary: "연남 숲길마을 전용 84㎡ 거래가 새로 공개된 상황을 보여주는 예시예요. 계약일과 공개 시점을 함께 살펴보세요.", impact: "관심 목록의 보유 단지와 같은 평형이에요. 기존 비교 거래와 층·계약 조건을 맞춰 확인할 수 있어요.", verificationNote: "가상의 거래입니다. 한 건의 거래로 가격 추세를 판단하지 않아요.", category: "trade", sourceName: "보고서 형식 예시", sourceUrl: null, publishedAt: "2026-12-04T00:00:00+09:00", firstSeenAt: "2026-12-04T07:10:00+09:00", contractDate: "2026-11-20", complexId: catalog[0].id, district: "서울 마포구", isSample: true, status: "published" },
  { id: "demo-event-2", title: "정비계획, 지금 어느 단계일까요?", summary: "관심 지역에 주민공람 공고가 게시된 상황을 예로 들었어요. 공람과 최종 결정은 서로 다른 단계예요.", impact: "성동구를 관심 지역으로 보고 있어 연결했어요. 관심 단지의 사업 구역 포함 여부는 별도 확인이 필요해요.", verificationNote: "실제 공고가 아닙니다. 실제 서비스에서는 공고 번호·대상 구역·원문을 연결해요.", category: "development", sourceName: "공고 해설 예시", sourceUrl: null, publishedAt: "2026-12-03T10:00:00+09:00", firstSeenAt: "2026-12-03T12:00:00+09:00", contractDate: null, complexId: null, district: "서울 성동구", isSample: true, status: "published" },
  { id: "demo-event-3", title: "정책은 발표일과 적용일을 함께 읽어요", summary: "주택 관련 제도가 바뀔 때 적용 지역, 대상, 시행일을 구분해 정리하는 보고서 예시예요.", impact: "갈아타기를 준비한다면 기존 주택과 매수 후보에 각각 어떤 조건이 적용되는지 확인해야 해요.", verificationNote: "현행 정책에 대한 안내가 아닙니다. 개인별 적용 여부는 공식 기관에서 확인하세요.", category: "policy", sourceName: "정책 읽기 예시", sourceUrl: null, publishedAt: "2026-12-03T09:00:00+09:00", firstSeenAt: "2026-12-03T09:30:00+09:00", contractDate: null, complexId: null, district: "공통", isSample: true, status: "published" },
  { id: "demo-event-4", title: "이전 거래의 정정도 놓치지 않도록", summary: "분당 느티마을의 이전 거래에 정정이 생겼을 때, 지난 보고서와 연결해 알려주는 예시예요.", impact: "저장한 비교 자료에 반영할 내용이 있는지 확인할 수 있어요. 이전 보고서에도 정정 이력을 남겨요.", verificationNote: "가상의 정정 사례입니다. 수집 실패와 실제 거래 취소는 구분해요.", category: "correction", sourceName: "정정 알림 예시", sourceUrl: null, publishedAt: "2026-12-02T15:00:00+09:00", firstSeenAt: "2026-12-02T16:00:00+09:00", contractDate: "2026-11-12", complexId: catalog[2].id, district: "성남 분당구", isSample: true, status: "corrected" },
];

const reports: Report[] = [
  { id: "demo-report-1", slug: "weekly-sample", title: "나의 관심 단지, 이번 주의 변화", summary: "연남·성수·분당의 변화와 다음에 확인할 질문을 한 장으로 정리했어요.", periodLabel: "12월 첫째 주", publishedAt: "2026-12-04T08:00:00+09:00", readingMinutes: 4, isSample: true, sections: [
    { heading: "이번 주, 세 가지를 함께 봐요", content: "이 보고서는 집노트의 읽기 경험을 보여주는 예시입니다. 모든 단지명·거래 금액·변화는 가상이며 실제 매수·매도 판단에 사용할 수 없습니다. 새로 공개된 거래, 관련 공고의 단계, 이전 정보의 정정을 함께 정리하는 형식입니다." },
    { heading: "새 거래와 비교할 때", content: "연남 숲길마을의 전용 84㎡ 거래가 추가된 상황을 가정했어요. 같은 단지여도 층과 계약일, 거래 조건이 다르면 비교 결과가 달라질 수 있어요. 새로 확인된 날짜와 실제 계약일을 구분하고, 한 건의 거래만으로 추세를 확정하지 않아요." },
    { heading: "사업 진행은 단계별로", content: "성동구에서 주민공람 공고가 올라왔다고 가정해 볼게요. 주민공람은 최종 사업 확정이나 착공을 뜻하지 않아요. 공고 원문에서 대상 구역과 공람 기간을 확인하고 관심 단지가 구역 안에 있는지 대조하는 순서가 필요해요." },
    { heading: "다음 주에 확인할 질문", content: "① 비교한 거래의 전용면적과 층이 비슷한가요? ② 공식 공고의 적용 대상과 시행 시점은 무엇인가요? ③ 지난 보고서에 정정된 정보가 있나요? 실제 보고서에서는 각 항목에 원문과 기준일을 연결합니다." },
  ] },
  { id: "demo-report-2", slug: "reading-transactions", title: "실거래가를 읽기 전에 확인할 4가지", summary: "계약일, 면적, 층, 정정 여부. 숫자를 비교하기 전에 조건부터 맞춰요.", periodLabel: "집노트 가이드", publishedAt: "2026-12-01T08:00:00+09:00", readingMinutes: 3, isSample: true, sections: [
    { heading: "가격과 함께 남기는 조건", content: "이 화면은 보고서 형식 예시예요. 실제 분석에서는 계약일, 전용면적, 층, 거래 유형을 함께 기록하고, 다른 조건의 거래를 같은 대상으로 설명하지 않아요." },
    { heading: "공개 시점과 계약 시점", content: "오늘 새로 확인한 자료가 오늘 체결된 계약이라는 뜻은 아니에요. 집노트는 계약일과 최초 확인일을 나눠 보여주도록 설계했어요." },
    { heading: "한 번 더 확인하는 습관", content: "과거에 확인한 거래도 정정되거나 취소될 수 있어요. 자료를 언제 확인했는지 남기고, 비교에 사용한 근거를 다시 확인할 수 있도록 연결해요." },
  ] },
];

export const demoWorkspace: WorkspaceData = {
  mode: "demo",
  user: { email: "", displayName: "방문자" },
  profile: { purpose: "move", notificationFrequency: "weekly", importantAlerts: true },
  watchlist: catalog.slice(0, 3).map((item, index) => ({ ...item, watchlistId: `demo-watch-${index + 1}`, kind: index === 0 ? "owned" : "candidate", note: index === 0 ? "현재 보유한 집" : "다음 집 후보" })),
  catalog,
  briefings,
  reports,
  subscription: { plan: "free", status: "sample", renewalDate: null },
  dataStatus: { lastChecked: "2026-12-04T08:00:00+09:00", status: "sample", message: "예시 데이터 · 단지명, 거래, 공고와 가격은 가상입니다." },
};
