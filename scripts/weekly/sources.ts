import { lhProfile, townProfile } from "./property";
import { load } from "cheerio";
import { execFileSync } from "node:child_process";
import { shift } from "../../src/lib/weekly/dates";
const compact = (v: string) => v.replace(/\s+/g, " ").trim();
const date = (s: string) =>
  s.match(/20\d\d[.-]\d\d[.-]\d\d/)?.[0].replaceAll(".", "-") ?? "";
export const rateUrl =
  "https://www.bok.or.kr/portal/singl/baseRate/list.do?dataSecd=00001&menuNo=200643";
export const calendarUrl =
  "https://apply.lh.or.kr/lhapply/apply/sc/list.do?mi=1312";
export async function doc(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok)
    throw Error(
      "기관 자료 조회 실패 " + new URL(url).hostname + " " + res.status,
    );
  return load(await res.text());
}
export async function rate(monday: string) {
  const $ = await doc(rateUrl);
  const changes = $("tr")
    .toArray()
    .flatMap((el) => {
      const cols = $(el)
        .find("td")
        .toArray()
        .map((v) => compact($(v).text()));
      const match = cols[1]?.match(/^(\d+)월\s*(\d+)일$/);
      if (
        !match ||
        !/^\d{4}$/.test(cols[0]) ||
        !/^\d+(\.\d+)?$/.test(cols[2] ?? "")
      )
        return [];
      return [
        {
          day:
            cols[0] +
            "-" +
            match[1].padStart(2, "0") +
            "-" +
            match[2].padStart(2, "0"),
          value: Number(cols[2]),
        },
      ];
    })
    .filter((x) => x.day < monday)
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 5);
  if (changes.length < 2) throw Error("한국은행 금리 표 확인 필요");
  return { sourceUrl: rateUrl, changes };
}
export async function calendar(
  monday: string,
  end = shift(monday, 6),
  asOf = monday,
  limit = 10,
) {
  const found = new Map<
    string,
    { url: string; name: string; days: string[] }
  >();
  for (const ym of new Set([monday.slice(0, 7), end.slice(0, 7)])) {
    const $ = await doc(
      calendarUrl +
        "&selectYear=" +
        ym.slice(0, 4) +
        "&selectMonth=" +
        ym.slice(5) +
        "&selectDay=01",
    );
    if (!$("td[id='" + ym.replace("-", "") + "01']").length)
      throw Error("LH 달력 응답 월 불일치");
    for (let day = monday; day <= end; day = shift(day, 1)) {
      if (day.slice(0, 7) !== ym) continue;
      const cell = $("td[id='" + day.replaceAll("-", "") + "']");
      if (!cell.length) throw Error("LH 달력 날짜 누락");
      cell.find("a.ing").each((_, e) => {
        const a = $(e);
        if (a.find("span").text().trim() !== "접수") return;
        const url = new URL(a.attr("href")!, calendarUrl);
        if (url.hostname !== "apply.lh.or.kr" || !url.searchParams.get("panId"))
          return;
        const name = compact(a.clone().find("span").remove().end().text());
        if (
          !/주택|임대|신혼|행복|입주자|아파트/.test(name) ||
          /상가|상업용지|산업용지|취소공고/.test(name)
        )
          return;
        const key = url.searchParams.get("panId")!;
        const item = found.get(key) ?? { name, url: url.href, days: [] };
        item.days.push(day);
        found.set(key, item);
      });
    }
  }
  const out = [];
  for (const item of [...found.values()]
    .sort(
      (a, b) =>
        a.days[0].localeCompare(b.days[0]) ||
        a.name.localeCompare(b.name, "ko"),
    )
    .slice(0, Math.max(24, limit * 2))) {
    const $ = await doc(item.url);
    const published = date(
      $("li")
        .filter(
          (_, e) => $(e).children("strong").first().text().trim() === "공고일",
        )
        .first()
        .text(),
    );
    if (
      !published ||
      published > asOf ||
      !$("h2,h3,h4")
        .toArray()
        .some((e) => compact($(e).text()).includes(item.name.slice(0, 12)))
    )
      continue;
    const dates = (
      $("#sta_acpDt")
        .first()
        .text()
        .match(/20\d\d[.-]\d\d[.-]\d\d/g) ?? []
    ).map((v) => v.replaceAll(".", "-"));
    if (dates.length !== 2 || dates[1] < monday || dates[0] > end) continue;
    out.push({
      name: item.name,
      url: item.url,
      published,
      start: dates[0],
      end: dates[1],
      type: "LH 주거 모집",
      profile: lhProfile($),
    });
    if (out.length === limit) break;
  }
  if (found.size && !out.length)
    throw Error("LH 공고 상세의 접수기간 검증 실패");
  return out;
}
export async function policies(monday: string) {
  const start = shift(monday, -7),
    end = shift(monday, -1),
    root = "https://www.korea.kr";
  const $ = await doc(
    root +
      "/briefing/pressReleaseList.do?" +
      new URLSearchParams({ startDate: start, endDate: end, srchWord: "주택" }),
  );
  if (
    !$('a[href*="pressReleaseView.do"] .source').length &&
    !/검색 결과가 없습니다|검색된 결과가 없습니다|총\s*0\s*건/.test(
      compact($("main,#container").text()),
    )
  )
    throw Error("정책브리핑 검색 결과 구조 확인 필요");
  const entries = $('a[href*="pressReleaseView.do"]')
    .toArray()
    .flatMap((e) => {
      const a = $(e),
        title = compact(a.find("strong").text()),
        s = a.find(".source span"),
        day = date(s.first().text()),
        agency = s.last().text().trim(),
        id = a.attr("href")?.match(/newsId=(\d+)/)?.[1];
      if (
        !id ||
        day < start ||
        day > end ||
        !/(주택|전세|청약|주거|부동산|임대차|재건축|정비사업)/.test(title)
      )
        return [];
      return [
        {
          title,
          day,
          agency,
          url: root + "/briefing/pressReleaseView.do?newsId=" + id,
        },
      ];
    });
  const out = [];
  for (const e of entries.slice(0, 8)) {
    const page = await doc(e.url);
    const heading = compact(
      page('meta[property="og:title"]').attr("content") ?? "",
    );
    if (heading !== e.title) continue;
    let extract = compact(page(".article_body .view_cont").text())
      .replace(/“이 자료는.*?알려드립니다.”/g, "")
      .trim();
    const pdfs = page("a[href^='/common/download.do']")
      .toArray()
      .filter((a) => /\.pdf\s*$/i.test(page(a).text()));
    const pdf =
      pdfs.find((a) => /보도자료/.test(page(a).text())) ??
      pdfs.find((a) => !/별첨|참고|붙임/.test(page(a).text())) ??
      pdfs[0];
    if (extract.length < 120 && pdf) {
      const r = await fetch(new URL(page(pdf).attr("href")!, root), {
        signal: AbortSignal.timeout(25000),
      });
      if (r.ok) {
        const bytes = Buffer.from(await r.arrayBuffer());
        if (
          bytes.subarray(0, 5).toString() === "%PDF-" &&
          bytes.length < 18e6
        ) {
          extract = compact(
            execFileSync(
              process.env.ZIPNOTE_PDFTOTEXT ?? "pdftotext",
              ["-f", "1", "-l", "2", "-layout", "-", "-"],
              { input: bytes, maxBuffer: 2e6, timeout: 12000 },
            ).toString(),
          );
        }
      }
    }
    out.push({ ...e, evidence: extract.slice(0, 2200) });
    if (out.length === 5) break;
  }
  return out;
}
export const newTownUrl =
  "https://www.xn--3-3u6ey6lv7rsa.kr/kor/CMS/Board/Board.do?mCode=MN023";
export async function newTowns(
  monday: string,
  end = shift(monday, 6),
  asOf = monday,
) {
  const $ = await doc(newTownUrl);
  const notices = $('a[href*="board_seq="]')
    .toArray()
    .filter(
      (e) => /모집공고/.test($(e).text()) && !/취소공고/.test($(e).text()),
    );
  if (!notices.length && !$("table").length)
    throw Error("3기 신도시 공고 목록 확인 필요");
  const result = [];
  for (const entry of notices.slice(0, 10)) {
    const url = new URL($(entry).attr("href")!, newTownUrl).href;
    const name = compact($(entry).text()).replace(/^\[[^\]]+\]\s*/, "");
    const p = await doc(url);
    const rows = p("tr")
      .toArray()
      .map((e) =>
        p(e)
          .children("td,th")
          .toArray()
          .map((v) => compact(p(v).text())),
      );
    const pub = rows.find((c) => c[0] === "모집공고일");
    if (!pub) continue;
    const published = date(pub.join(" "));
    if (!published || published > asOf) continue;
    const header = rows
      .find((c) => c.includes("해당지역"))
      ?.filter((v) => !["구분", "접수장소", "청약접수"].includes(v));
    for (const cells of rows) {
      const stage = cells.findIndex((v) => /^(특별공급|1순위|2순위)$/.test(v));
      if (stage < 0) continue;
      const dates = cells
        .slice(stage + 1)
        .map((v) => date(v))
        .filter(Boolean);
      for (const d of new Set(dates.filter((d) => d >= monday && d <= end))) {
        const region = dates.every((v) => v === d)
          ? ""
          : header?.filter((_, i) => dates[i] === d).join("·");
        result.push({
          name,
          url,
          published,
          start: d,
          end: d,
          type: cells[stage] + (region ? " · " + region : ""),
          profile: townProfile(p),
        });
      }
    }
  }
  return result;
}
