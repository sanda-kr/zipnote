import type { CheerioAPI } from "cheerio";
import { createHash } from "node:crypto";
import {
  province,
  shortName,
  type Stage,
  type Site,
  type Profile,
  type Entry,
  type Unit,
} from "../../src/lib/weekly/property";
import overrides from "./property-notes.json";

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
function count(s: string) {
  return /^\d[\d,]*$/.test(s) ? Number(s.replaceAll(",", "")) : undefined;
}
function realCost(v: string) {
  return /^[\d,]+$/.test(v) && count(v)! > 0 ? v : undefined;
}
export function lhProfile($: CheerioAPI): Profile {
  const sites: Site[] = [];
  $('[id^="wrtancSbdTab"]').each((_, el) => {
    const panel = $(el);
    const facts = panel
      .find("li")
      .map((_, li) => clean($(li).text()))
      .get();
    const field = (key: string) =>
      facts
        .find((v) => v.startsWith(key + " :"))
        ?.split(" : ")
        .slice(1)
        .join(" : ");
    const address = field("소재지");
    if (!address) return;
    const units: Unit[] = [];
    panel.find("table").each((_, table) => {
      const heads = $(table)
        .find("thead th")
        .map((_, c) => clean($(c).text()))
        .get();
      const idx = (s: string) => heads.findIndex((h) => h.startsWith(s));
      if (idx("전용면적") < 0 || idx("주택형") < 0) return;
      $(table)
        .find("tbody tr")
        .each((_, tr) => {
          const vals = $(tr)
            .children("td,th")
            .map((_, td) => clean($(td).text()))
            .get();
          const area = Number(vals[idx("전용면적")]);
          if (!Number.isFinite(area) || area <= 0) return;
          units.push({
            name: vals[idx("주택형")],
            area,
            count: count(vals[idx("금회공급")] ?? ""),
            deposit: realCost(vals[idx("임대보증금")] ?? ""),
            rent: realCost(vals[idx("월임대료")] ?? ""),
          });
        });
    });
    sites.push({
      name: clean(panel.find("h4").first().text()),
      address,
      homes: field("총 세대수"),
      move: field("입주예정월"),
      units,
    });
  });
  const pdfLinks = $("a")
    .toArray()
    .filter(
      (a) =>
        /모집|공고/.test($(a).text()) &&
        /[.]pdf\s*$/i.test($(a).text()) &&
        !/평면|신청서|안내책자|계약서|개인정보|제출양식/.test($(a).text()) &&
        /fileDownLoad\('\d+'\)/.test($(a).attr("href") ?? ""),
    );
  const pdfLink =
    pdfLinks.find((a) => !/요약|축약|공급안내/.test($(a).text())) ??
    pdfLinks[0];
  const fileId = pdfLink
    ? $(pdfLink)
        .attr("href")
        ?.match(/'(\d+)'/)?.[1]
    : null;
  return {
    sites,
    pdf: fileId
      ? "https://apply.lh.or.kr/lhapply/lhFile.do?fileid=" + fileId
      : undefined,
  };
}
export function townProfile($: CheerioAPI): Profile {
  const rows = $("tr")
    .toArray()
    .map((r) =>
      $(r)
        .children("td,th")
        .map((_, e) => clean($(e).text()))
        .get(),
    );
  const value = (key: string) => rows.find((r) => r[0] === key)?.[1];
  const address = value("공급위치");
  if (!address) return { sites: [] };
  const units: Unit[] = [];
  const priceTable = $("table").filter((_, t) =>
    $(t)
      .find("th")
      .toArray()
      .some((h) => clean($(h).text()).includes("최고가 기준")),
  );
  for (const tr of priceTable.find("tbody tr").toArray()) {
    const v = $(tr)
      .children("td,th")
      .map((_, c) => clean($(c).text()))
      .get();
    const m = v[0]?.match(/^(\d+\.\d+)([A-Z]*)$/);
    if (m && count(v[1]) !== undefined)
      units.push({
        name: Math.floor(Number(m[1])) + m[2],
        area: Number(m[1]),
        maxPrice: count(v[1]),
      });
  }
  const move = clean($("body").text()).match(
    /입주예정월\s*:\s*(20\d\d[.]\d\d)/,
  )?.[1];
  const extraDates = rows
    .filter((r) =>
      ["당첨자 발표일", "당첨자발표일", "계약일", "계약기간"].includes(r[0]),
    )
    .map((r) => ({
      name: r[0],
      value: (r[1] || "").match(/20\d\d[-.]\d\d[-.]\d\d/g)?.join(" ~ ") ?? "",
    }))
    .filter((r) => r.value);
  return {
    sites: [
      { name: "공급 단지", address, homes: value("공급규모"), move, units },
    ],
    extraDates,
  };
}
export type DetailedStage = Stage & { profile?: Profile };
export function entries(stages: DetailedStage[]): Entry[] {
  const map = new Map<string, Entry>();
  for (const s of stages) {
    const { profile: raw, ...stage } = s;
    const note = (overrides as Record<string, Profile>)[s.url];
    const sites = raw?.sites?.length
      ? raw.sites.map((site) => {
          const earlier = note?.sites.find((v) => v.address === site.address);
          if (!earlier) return site;
          return {
            ...site,
            name: site.name === "공급 단지" ? earlier.name : site.name,
            point: earlier.point,
            units: site.units.map((unit) => {
              const known = earlier.units.find(
                (u) => u.name === unit.name && u.area === unit.area,
              );
              if (!known || unit.maxPrice !== known.maxPrice) return unit;
              return {
                ...unit,
                minPrice: known.minPrice,
                count: unit.count ?? known.count,
              };
            }),
          };
        })
      : structuredClone(note?.sites ?? []);
    const profile: Profile = {
      ...note,
      ...raw,
      sites,
      compare: note?.compare ? structuredClone(note.compare) : undefined,
    };
    let e = map.get(s.url);
    if (!e) {
      const id = createHash("sha256").update(s.url).digest("hex").slice(0, 16);
      const kind = s.url.includes("apply.lh.or.kr")
        ? /임대|전세|행복주택/.test(s.name)
          ? "공공임대"
          : "LH 모집"
        : s.url.includes("xn--3-") || s.name.includes("공공분양")
          ? "공공분양"
          : s.url.includes("applyhome.co.kr")
            ? "청약홈 분양"
            : "민간분양";
      e = {
        id,
        name: shortName(s.name),
        url: s.url,
        kind,
        region: province(profile.sites[0]?.address ?? ""),
        published: s.published,
        profile,
        stages: [],
      };
      map.set(s.url, e);
    }
    if (
      !e.stages.some(
        (x) => x.type === s.type && x.start === s.start && x.end === s.end,
      )
    )
      e.stages.push(stage);
  }
  return [...map.values()]
    .map((e) => ({
      ...e,
      stages: e.stages.sort(
        (a, b) =>
          a.start.localeCompare(b.start) || a.type.localeCompare(b.type, "ko"),
      ),
    }))
    .sort(
      (a, b) =>
        a.stages[0].start.localeCompare(b.stages[0].start) ||
        a.name.localeCompare(b.name, "ko"),
    );
}
