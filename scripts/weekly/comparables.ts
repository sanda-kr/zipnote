import { load } from "cheerio";
import { fetchRawMonth } from "../../src/lib/market/fetch-month";
import { money, sourceUrl } from "../../src/lib/market/seoul";
import { shift } from "../../src/lib/weekly/dates";
import type { Entry, Contract, Site } from "../../src/lib/weekly/property";
import { matchRegion, type Benchmarks } from "../../src/lib/weekly/regional";

const rentSource =
  "https://data.seoul.go.kr/dataList/OA-21276/S/1/datasetView.do";
const national = {
  rent: "https://www.data.go.kr/data/15126474/openapi.do",
  sale: "https://www.data.go.kr/data/15126468/openapi.do",
};
type Raw = Contract & { district: string; dong: string };
type Provider = "sale" | "rent";
function formatted(deposit: number, rent: number) {
  return rent
    ? "보증금 " + money(deposit) + " / 월 " + money(rent)
    : money(deposit);
}
function iso(v: string) {
  return v.slice(0, 4) + "-" + v.slice(4, 6) + "-" + v.slice(6, 8);
}
async function seoul(ym: string, method: Provider): Promise<Raw[]> {
  const raw = await fetchRawMonth(
    ym,
    method === "rent" ? "OA-21276" : "OA-21275",
  );
  if (!Array.isArray(raw.document.DATA)) throw Error("서울시 계약표 변경");
  return raw.document.DATA.filter(
    (r: Record<string, unknown>) =>
      r.bldg_usg === "아파트" && !r.rght_se && !r.rtrcn_day,
  ).map((r: Record<string, string>) => ({
    district: r.cgg_cd,
    dong: r.stdg_nm,
    name: r.bldg_nm,
    area: Number(method === "rent" ? r.rent_area : r.arch_area),
    day: iso(String(r.ctrt_day)),
    floor: r.flr == null ? "층 미공개" : r.flr + "층",
    kind: method === "rent" ? r.rent_se : "매매",
    price:
      method === "rent"
        ? formatted(Number(r.grfe), Number(r.rtfe))
        : money(Number(r.thing_amt)),
  }));
}
export function parseNational(xml: string, method: Provider, code: string) {
  const $ = load(xml, { xml: true });
  if (!/^0+$/.test($("resultCode").text().trim()))
    throw Error("국토부 실거래 API 응답 확인 필요");
  const total = Number($("totalCount").text());
  if (!$("totalCount").length || !Number.isInteger(total) || total < 0)
    throw Error("국토부 실거래 집계 누락");
  const rows: Raw[] = [];
  $("item").each((_, el) => {
    const val = (key: string) => $(el).children(key).text().trim(),
      num = (key: string) => Number(val(key).replaceAll(",", ""));
    if (
      val("cdealDay") ||
      val("cdealType") ||
      !val("aptNm") ||
      !val("excluUseAr")
    )
      return;
    const price = num(method === "rent" ? "deposit" : "dealAmount"),
      rent = num("monthlyRent"),
      area = num("excluUseAr");
    if (
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(area) ||
      area <= 0 ||
      !Number.isFinite(rent)
    )
      return;
    rows.push({
      district: code,
      dong: val("umdNm"),
      name: val("aptNm"),
      area,
      day: [
        val("dealYear"),
        val("dealMonth").padStart(2, "0"),
        val("dealDay").padStart(2, "0"),
      ].join("-"),
      floor: val("floor") ? val("floor") + "층" : "층 미공개",
      kind: method === "sale" ? "매매" : rent ? "월세" : "전세",
      price: method === "rent" ? formatted(price, rent) : money(price),
    });
  });
  return { total, rows };
}
async function molit(ym: string, method: Provider, code: string, key: string) {
  const op =
    method === "rent" ? "RTMSDataSvcAptRent" : "RTMSDataSvcAptTradeDev";
  const result: Raw[] = [];
  for (let page = 1; page <= 100; page++) {
    const q = new URLSearchParams({
      serviceKey: key,
      LAWD_CD: code,
      DEAL_YMD: ym,
      numOfRows: "1000",
      pageNo: String(page),
    });
    const response = await fetch(
      "https://apis.data.go.kr/1613000/" + op + "/get" + op + "?" + q,
      { signal: AbortSignal.timeout(20000) },
    );
    if (!response.ok) throw Error("국토부 실거래 조회 실패 " + response.status);
    const { total, rows } = parseNational(await response.text(), method, code);
    result.push(...rows);
    if (page * 1000 >= total) return result;
  }
  throw Error("국토부 실거래 페이지 초과");
}
export function selectContracts(
  site: Site,
  rows: Raw[],
  district: string,
  start: string,
  end: string,
) {
  const tokens = site.address.split(/[\s(),]+/);
  const areas = site.units.map((u) => u.area);
  if (!areas.length) return [];
  return rows
    .filter(
      (r) =>
        r.district === district &&
        r.dong &&
        r.dong.split(/\s+/).every((w) => tokens.includes(w)) &&
        r.day >= start &&
        r.day <= end &&
        areas.some((a) => Math.abs(a - r.area) <= 3),
    )
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 4);
}
export async function enrichContracts(
  entries: Entry[],
  book: Benchmarks,
  checked: string,
) {
  const begin = shift(checked, -59),
    periods = [
      ...new Set(
        Array.from({ length: 60 }, (_, i) =>
          shift(begin, i).slice(0, 7).replace("-", ""),
        ),
      ),
    ];
  const cache = new Map<string, Promise<Raw[]>>(),
    key = process.env.MOLIT_SERVICE_KEY;
  for (const entry of entries) {
    const groups = entry.profile.compare ?? [];
    const method = entry.kind === "공공임대" ? "rent" : "sale";
    for (const site of entry.profile.sites) {
      const region = matchRegion(site.address, book.regions);
      if (!region || !region.city || !site.units.length) continue;
      if (
        !site.address
          .split(/[\s(),]+/)
          .some((w) => w.replace(/[시군구]$/, "") === region.city)
      )
        continue;
      const local = region.province === "서울";
      if (!local && !key) continue;
      const pending = periods.map((ym) => {
        const id = [local ? "서울" : region.code, method, ym].join("/");
        if (!cache.has(id))
          cache.set(
            id,
            local ? seoul(ym, method) : molit(ym, method, region.code, key!),
          );
        return cache.get(id)!;
      });
      const rows = selectContracts(
        site,
        (await Promise.all(pending)).flat(),
        region.code,
        begin,
        checked,
      );
      if (rows.length)
        groups.push({
          locality:
            site.name + " · " + rows[0].dong + " / 전용면적 차이 3㎡ 이내",
          checked,
          url: local
            ? method === "rent"
              ? rentSource
              : sourceUrl
            : national[method],
          contracts: rows.map((r) => ({
            name: r.name,
            area: r.area,
            day: r.day,
            floor: r.floor,
            kind: r.kind,
            price: r.price,
          })),
        });
    }
    entry.profile.compare = groups;
  }
}
