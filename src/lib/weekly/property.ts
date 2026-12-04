export type Stage = {
  name: string;
  url: string;
  type: string;
  published: string;
  start: string;
  end: string;
};
export type Unit = {
  name: string;
  area: number;
  count?: number;
  maxPrice?: number;
  minPrice?: number;
  deposit?: string;
  rent?: string;
};
export type Place = {
  name: string;
  category: string;
  sub: string;
  address: string;
  lat: number;
  lon: number;
  date: string;
  distance?: number;
};
export type Site = {
  point?: { lat: number; lon: number; source: string };
  places?: Place[];
  name: string;
  address: string;
  units: Unit[];
  homes?: string;
  move?: string;
};
export type Contract = {
  name: string;
  area: number;
  day: string;
  floor: string;
  kind: string;
  price: string;
};
export type Evidence = {
  locality: string;
  url: string;
  checked: string;
  contracts: Contract[];
};
export type RentTable = {
  pages: number[];
  verifiedPairs: number;
  low?: { deposit: number; rent: number; page: number };
  high?: { deposit: number; rent: number; page: number };
};
export type Profile = {
  rentTable?: RentTable;
  pdf?: string;
  sites: Site[];
  notes?: string[];
  extraDates?: { name: string; value: string }[];
  compare?: Evidence[];
};
export type Entry = {
  id: string;
  name: string;
  url: string;
  published: string;
  kind: string;
  region: string;
  stages: Stage[];
  profile: Profile;
};
export type Outlook = {
  checked: string;
  start: string;
  end: string;
  entries: Entry[];
};

const provinces: Record<string, string> = {
  서울특별시: "서울",
  부산광역시: "부산",
  대구광역시: "대구",
  인천광역시: "인천",
  광주광역시: "광주",
  대전광역시: "대전",
  울산광역시: "울산",
  세종특별자치시: "세종",
  경기도: "경기",
  강원특별자치도: "강원",
  충청북도: "충북",
  충청남도: "충남",
  전북특별자치도: "전북",
  전라남도: "전남",
  경상북도: "경북",
  경상남도: "경남",
  제주특별자치도: "제주",
  전남광주통합특별시: "전남광주",
};
export function province(address: string) {
  const first = address.trim().split(/\s+/)[0];
  return (
    provinces[first] ??
    (Object.values(provinces).includes(first) ? first : "지역 확인")
  );
}
export function shortName(name: string) {
  return name
    .replace(/^(?:\[정정공고\]\s*)+/, "")
    .replace(/^20\d\d[.]\d\d[.]\d\d[.]?\s*/, "")
    .replace(/\s*[([]['’]?(?:20)?\d\d[.]\d\d[.]\d\d[^)\]]*[)\]]/g, "")
    .replace(/\s*입주자모집공고$/, "")
    .trim();
}
export function datesInMonth(month: string) {
  const start = month + "-01",
    next = new Date(start + "T00:00:00Z");
  next.setUTCMonth(next.getUTCMonth() + 1);
  next.setUTCDate(0);
  return Array.from(
    { length: next.getUTCDate() },
    (_, i) => month + "-" + String(i + 1).padStart(2, "0"),
  );
}
export function monthRange(start: string, end: string) {
  const months = [];
  let date = start.slice(0, 7) + "-01";
  while (date.slice(0, 7) <= end.slice(0, 7)) {
    months.push(date.slice(0, 7));
    const d = new Date(date + "T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + 1);
    date = d.toISOString().slice(0, 10);
  }
  return months;
}
