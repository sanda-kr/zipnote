/** 서울 열린데이터광장 OA-21275. 금액 단위는 만원, 면적은 ㎡다. */
export const sourceUrl =
  "https://data.seoul.go.kr/dataList/OA-21275/S/1/datasetView.do";
export const districts: Record<string, string> = {
  "11680": "강남구",
  "11740": "강동구",
  "11305": "강북구",
  "11500": "강서구",
  "11620": "관악구",
  "11215": "광진구",
  "11530": "구로구",
  "11545": "금천구",
  "11350": "노원구",
  "11320": "도봉구",
  "11230": "동대문구",
  "11590": "동작구",
  "11440": "마포구",
  "11410": "서대문구",
  "11650": "서초구",
  "11200": "성동구",
  "11290": "성북구",
  "11710": "송파구",
  "11470": "양천구",
  "11560": "영등포구",
  "11170": "용산구",
  "11380": "은평구",
  "11110": "종로구",
  "11140": "중구",
  "11260": "중랑구",
};
export const defaultDistrict = "11440";
export type Trade = {
  day: string;
  name: string;
  dong: string;
  area: number;
  floor: number | null;
  amount: number;
};
type Counts = {
  total: number;
  canceled: number;
  rights: number;
  count: number;
  bandCount: number;
  bandMedian: number | null;
  latest: Trade[];
};
export type Month = {
  period: string;
  checkedAt: string;
  sha256: string;
  districts: Record<string, Counts>;
};
export type Report = {
  code: string;
  name: string;
  months: {
    period: string;
    checkedAt: string;
    sha256: string;
    stats: Counts;
  }[];
};

export function periods(now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 3600_000);
  return [1, 2].map((back) =>
    new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth() - back, 1))
      .toISOString()
      .slice(0, 7)
      .replace("-", ""),
  );
}
export function monthLabel(month: string) {
  return month.slice(0, 4) + "년 " + Number(month.slice(4)) + "월";
}
export function money(amount: number) {
  const eok = Math.floor(amount / 10000),
    rest = amount % 10000;
  return (
    [
      eok ? eok.toLocaleString("ko-KR") + "억" : "",
      rest ? rest.toLocaleString("ko-KR") + "만" : "",
    ]
      .filter(Boolean)
      .join(" ") + " 원"
  );
}
export function kstDate(iso: string) {
  return new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 10);
}
const required = [
  "ctrt_day",
  "cgg_cd",
  "bldg_usg",
  "rght_se",
  "rtrcn_day",
  "thing_amt",
  "arch_area",
  "flr",
  "stdg_nm",
  "bldg_nm",
];
function numeric(value: unknown) {
  if (
    typeof value !== "number" &&
    !(typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim()))
  )
    throw Error("서울시 숫자 필드 오류");
  const n = Number(value);
  if (!Number.isFinite(n)) throw Error("서울시 숫자 필드 오류");
  return n;
}
function median(values: number[]) {
  if (!values.length) return null;
  const sorted = values.toSorted((a, b) => a - b),
    middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}
export function aggregate(
  document: unknown,
  period: string,
  checkedAt: string,
  sha256: string,
): Month {
  const raw = document as {
    DESCRIPTION?: Record<string, string>;
    DATA?: Record<string, unknown>[];
  } | null;
  if (
    !raw?.DESCRIPTION ||
    !required.every((k) => k.toUpperCase() in raw.DESCRIPTION!) ||
    !Array.isArray(raw.DATA) ||
    !raw.DATA.length
  )
    throw Error("서울시 월별 원본이 비어 있거나 형식이 바뀌었습니다.");
  const groups = Object.fromEntries(
    Object.keys(districts).map((code) => [
      code,
      { total: 0, canceled: 0, rights: 0, trades: [] as Trade[] },
    ]),
  );
  for (const row of raw.DATA) {
    if (!row || !required.every((k) => Object.hasOwn(row, k)))
      throw Error("서울시 원본 필드 누락");
    const day = String(row.ctrt_day),
      code = String(row.cgg_cd);
    if (
      !/^\d{8}$/.test(day) ||
      !day.startsWith(period) ||
      !Object.hasOwn(districts, code)
    )
      throw Error("서울시 원본 기간 또는 지역 불일치");
    if (row.bldg_usg !== "아파트") continue;
    const group = groups[code];
    group.total++;
    if (String(row.rtrcn_day ?? "").trim()) {
      group.canceled++;
      continue;
    }
    if (String(row.rght_se ?? "").trim()) {
      group.rights++;
      continue;
    }
    const amount = numeric(row.thing_amt),
      area = numeric(row.arch_area);
    if (!Number.isSafeInteger(amount) || amount <= 0 || area <= 0)
      throw Error("서울시 거래 금액 또는 면적 오류");
    group.trades.push({
      day,
      name: String(row.bldg_nm ?? "").trim() || "건물명 미공개",
      dong: String(row.stdg_nm ?? "").trim() || "동 미공개",
      area,
      floor: row.flr == null || row.flr === "" ? null : numeric(row.flr),
      amount,
    });
  }
  const result: Month = { period, checkedAt, sha256, districts: {} };
  for (const [code, group] of Object.entries(groups)) {
    const band = group.trades.filter((t) => t.area >= 84 && t.area < 85);
    const latest = group.trades
      .toSorted(
        (a, b) =>
          b.day.localeCompare(a.day) ||
          a.name.localeCompare(b.name, "ko") ||
          a.area - b.area ||
          a.amount - b.amount ||
          (a.floor ?? 0) - (b.floor ?? 0),
      )
      .slice(0, 3);
    result.districts[code] = {
      total: group.total,
      canceled: group.canceled,
      rights: group.rights,
      count: group.trades.length,
      bandCount: band.length,
      bandMedian: median(band.map((t) => t.amount)),
      latest,
    };
  }
  return result;
}
export function reportFor(code: string, months: Month[]): Report {
  if (!Object.hasOwn(districts, code)) throw Error("지원하지 않는 자치구");
  return {
    code,
    name: districts[code],
    months: months.map((m) => ({
      period: m.period,
      checkedAt: m.checkedAt,
      sha256: m.sha256,
      stats: m.districts[code],
    })),
  };
}
