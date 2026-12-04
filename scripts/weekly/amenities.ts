import {
  province,
  type Entry,
  type Site,
  type Place,
} from "../../src/lib/weekly/property";
const sets = [
  { pk: "15021148", name: "SCHOOL_NM", category: "학교", sub: "SCHOOL_SE" },
  { pk: "15012890", name: "PARK_NM", category: "공원", sub: "PARK_SE" },
  { pk: "15013205", name: "STATN_NM", category: "전철역", sub: "ROUTE_NM" },
];
type Raw = Record<string, string | number>;
async function json(url: URL) {
  const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw Error("생활권 공공데이터 조회 실패 " + r.status);
  return r.json();
}
async function download(set: (typeof sets)[number]): Promise<Place[]> {
  const root = "https://www.data.go.kr/download/";
  const h = await json(new URL(root + "columList.json?ext=JSON&pk=" + set.pk));
  const total = Number(h.totalCount);
  if (!Number.isInteger(total) || total <= 0 || total > 100000)
    throw Error("시설 표준데이터 건수 확인 필요");
  const places: Place[] = [];
  let seen = 0;
  for (let page = 1; (page - 1) * 10000 < total; page++) {
    const u = new URL(root + "standard.json");
    for (const [k, v] of Object.entries({
      publicDataPk: set.pk,
      svcTableNm: h.tableVO.svcTableNm,
      totalCount: total,
      perPage: 10000,
      page,
    }))
      u.searchParams.set(k, String(v));
    for (const k of h.tableVO.colNmList) u.searchParams.append("colNmList", k);
    const rows: Raw[] = await json(u);
    if (!Array.isArray(rows)) throw Error("시설 표 형식 오류");
    seen += rows.length;
    for (const r of rows) {
      if (set.category === "학교" && r.OPER_STTUS !== "운영") continue;
      const lat = Number(r.LATITUDE),
        lon = Number(r.LONGITUDE);
      if (!(lat >= 33 && lat <= 39 && lon >= 124 && lon <= 132 && r[set.name]))
        continue;
      places.push({
        name: String(r[set.name]),
        category: set.category,
        sub: String(r[set.sub] || ""),
        address: String(r.LNMADR || r.RDNMADR || ""),
        lat,
        lon,
        date: String(r.REFERENCE_DATE || ""),
      });
    }
  }
  if (seen !== total) throw Error("시설 표준데이터 페이지 누락");
  return places;
}
function words(s: string) {
  return s.split(/[\s(),]+/).filter(Boolean);
}
function range(a: number, b: number, x: number, y: number) {
  const deg = Math.PI / 180;
  const h =
    Math.sin(((x - a) * deg) / 2) ** 2 +
    Math.cos(a * deg) * Math.cos(x * deg) * Math.sin(((y - b) * deg) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}
export function nearbyPlaces(site: Site, places: Place[]) {
  const tokens = words(site.address),
    city = tokens.slice(1, 3).filter((w) => /[시군구]$/.test(w));
  const local = tokens.filter(
    (w) => /[읍면동리]$/.test(w) && !/^\d+동$/.test(w),
  );
  const list: Place[] = [];
  for (const p of places) {
    const pt = words(p.address);
    let distance: number | undefined;
    if (site.point) {
      distance = Math.round(
        range(site.point.lat, site.point.lon, p.lat, p.lon),
      );
      if (distance > 2000) continue;
    } else {
      if (
        !city.length ||
        !local.length ||
        province(p.address) !== province(site.address) ||
        !city.every((c) => pt.includes(c)) ||
        !local.every((c) => pt.includes(c))
      )
        continue;
    }
    list.push({ ...p, distance });
  }
  list.sort(
    (a, b) =>
      (a.distance ?? 0) - (b.distance ?? 0) ||
      a.name.localeCompare(b.name, "ko"),
  );
  return sets.flatMap((set) =>
    list.filter((p) => p.category === set.category).slice(0, 3),
  );
}
export async function enrichPlaces(entries: Entry[]) {
  const all = (await Promise.all(sets.map(download))).flat();
  for (const e of entries)
    for (const site of e.profile.sites) site.places = nearbyPlaces(site, all);
}
