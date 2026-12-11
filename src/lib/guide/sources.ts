/** Editorially verified sources for the fixed public guide, not a live feed. */
export const GUIDE_SAMPLE_DATE = "2026-12-07";
export const GUIDE_SAMPLE_EDITION = "2026-12";

export const GUIDE_SOURCES = [
  {
    id: "transactions",
    number: 1,
    publisher: "서울 열린데이터광장",
    title: "서울시 부동산 실거래가 정보 · OA-21275",
    url: "https://data.seoul.go.kr/dataList/OA-21275/S/1/datasetView.do",
    dateLabel: "계약기간 2026-10-01~11-30 · 원본 확인 2026-12-07 KST",
    note: "집노트 2026-12-07 고정 스냅샷. 일반 아파트 매매, 취소·권리 거래 제외. 최근 월은 신고가 추가될 수 있습니다.",
  },
  {
    id: "seongsan",
    number: 2,
    publisher: "서울시 정비사업 정보몽땅",
    title: "성산시영아파트 재건축정비사업조합 · 사업 진행단계",
    url: "https://cleanup.seoul.go.kr/assc/scrin-bbs/execute.do?cafeId=440900001230R53",
    dateLabel: "포털에 표시된 조합설립인가일 2025-12-22 · 열람 2026-12-07",
    note: "열람 당시 현재단계가 조합설립인가로 표시됩니다. 포털의 등록 상태이며 다음 인가·착공·입주가 확정되었다는 의미가 아닙니다.",
  },
  {
    id: "seongsu-one",
    number: 3,
    publisher: "서울시 정비사업 정보몽땅",
    title: "성수전략정비구역 제1 주택정비형 재개발정비사업조합 · 사업 진행단계",
    url: "https://cleanup.seoul.go.kr/assc/scrin-bbs/execute.do?cafeId=200100002009a28",
    dateLabel: "포털에 표시된 조합설립인가일 2017-07-18 · 열람 2026-12-07",
    note: "열람 당시 현재단계가 조합설립인가로 표시됩니다. 성수1 주택재건축이나 성수전략 제4구역과 별개 사업입니다.",
  },
  {
    id: "november-four",
    number: 4,
    publisher: "서울특별시 도시계획상임기획과",
    title: "도시계획 관련 주요 열람공고 및 결정고시 · 11월 4주",
    url: "https://news.seoul.go.kr/citybuild/archives/544477?listPage=1",
    dateLabel: "페이지 수정일 2026-12-01 · 열람 2026-12-07",
    note: "마포구 공고 제2026-1911호, 신촌지역(마포)2-7지구 사업시행계획 변경인가를 위한 공람을 확인했습니다. 수정일과 원 공고일을 같은 날짜로 취급하지 않습니다.",
  },
  {
    id: "november-two",
    number: 5,
    publisher: "서울특별시 도시계획상임기획과",
    title: "도시계획 관련 주요 열람공고 및 결정고시 · 11월 2주",
    url: "https://news.seoul.go.kr/citybuild/archives/544111?listPage=1",
    dateLabel: "페이지 수정일 2026-11-17 · 열람 2026-12-07",
    note: "성동구 고시 제2026-147호, 성수전략 제4구역 정비계획·지구단위계획의 경미한 변경 고시를 확인했습니다. 제1구역의 진행 단계에 합치지 않습니다.",
  },
] as const;

export type GuideSourceId = (typeof GUIDE_SOURCES)[number]["id"];
