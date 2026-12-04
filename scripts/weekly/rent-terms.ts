import { spawnSync } from "node:child_process";
import type { Profile, Entry, RentTable } from "../../src/lib/weekly/property";

type Row = { prefix: string; deposit: number; rent: number; page: number };
const compact = (s: string) => s.replace(/[^가-힣a-z0-9]/gi, "").toUpperCase();
export function rentTerms(
  text: string,
  profile: Profile,
): RentTable | undefined {
  const pages: number[] = [],
    rows: Row[] = [];
  for (const [i, pg] of text.split("\f").entries()) {
    const page = i + 1;
    const lines = pg.split("\n");
    const header = lines.findIndex((s, idx) => {
      if (!/월\s*임대료|임대\s*보증금\s*[(]천원[)]/.test(s)) return false;
      const heading = lines.slice(Math.max(0, idx - 5), idx + 6).join(" ");
      return (
        /임대\s*보증금/.test(heading) &&
        /계약금/.test(heading) &&
        /잔\s*금/.test(heading)
      );
    });
    if (header < 0) continue;
    const zone = lines.slice(Math.max(0, header - 5), header + 11).join(" ");
    if (
      !lines.slice(header).some((l) => /\d{1,3},\d{3}\s+\d{1,3},\d{3}/.test(l))
    )
      continue;
    pages.push(page);
    // Some forms publish deposit columns in thousands and monthly rent in won.
    const thousand = /임대\s*보증금\s*[(]천\s*원[)]/.test(zone);
    if (/천\s*원/.test(zone) && !thousand) continue;
    if (thousand && !/월\s*임대료|임대료/.test(zone)) continue;
    for (const l of lines.slice(header + 1)) {
      if (/^\s*[•▪]\s*임대조건/.test(l)) break;
      const m =
        /(?<![\d,])(\d{1,3}(?:,\d{3})+)\s+(\d{1,3}(?:,\d{3})+)\s+(\d{1,3}(?:,\d{3})+)\s+(\d{1,3}(?:,\d{3})+)(?![\d,])/.exec(
          l,
        );
      if (!m) continue;
      const [rawDeposit, down, balance, rent] = m
        .slice(1)
        .map((n) => Number(n.replaceAll(",", "")));
      const deposit = rawDeposit * (thousand ? 1000 : 1);
      if (
        rawDeposit !== down + balance ||
        deposit < 1000000 ||
        rent < 1000 ||
        rent > 3000000
      )
        continue;
      rows.push({ prefix: l.slice(0, m.index).trim(), deposit, rent, page });
    }
  }
  if (!pages.length) return;
  for (const site of profile.sites)
    for (const unit of site.units) {
      if (unit.deposit || unit.rent) continue;
      const matches = rows.filter((r) => {
        const type = r.prefix.match(
          /(?:^|\s)(\d+(?:\.\d+)?[A-Za-z]?(?:형)?)\s*$/,
        )?.[1];
        if (
          !type ||
          compact(type.replace(/형$/, "")) !==
            compact(unit.name.replace(/형$/, ""))
        )
          return false;
        const before = r.prefix.slice(0, r.prefix.lastIndexOf(type)).trim();
        return profile.sites.length === 1
          ? !before || compact(site.name).includes(compact(before))
          : before.length >= 3 &&
              compact(site.name).includes(compact(before)) &&
              profile.sites.filter((s) =>
                compact(s.name).includes(compact(before)),
              ).length === 1;
      });
      const unique = new Set(matches.map((r) => r.deposit + "/" + r.rent));
      if (unique.size !== 1) continue;
      unit.deposit = matches[0].deposit.toLocaleString("en-US");
      unit.rent = matches[0].rent.toLocaleString("en-US");
    }
  const pairs = [
    ...new Map(rows.map((r) => [r.deposit + "/" + r.rent, r])).values(),
  ].sort((a, b) => a.deposit - b.deposit || a.rent - b.rent);
  const pair = (r: Row) => ({ deposit: r.deposit, rent: r.rent, page: r.page });
  return {
    pages,
    verifiedPairs: pairs.length,
    low: pairs.length ? pair(pairs[0]) : undefined,
    high: pairs.length > 1 ? pair(pairs[pairs.length - 1]) : undefined,
  };
}
export async function enrichRents(entries: Entry[]) {
  for (const e of entries) {
    const pdf = e.profile.pdf;
    if (!pdf || e.kind !== "공공임대") continue;
    const r = await fetch(pdf, { signal: AbortSignal.timeout(35000) });
    if (!r.ok) throw Error("LH 임대조건 첨부 조회 실패 " + r.status);
    const bytes = Buffer.from(await r.arrayBuffer());
    if (bytes.toString("ascii", 0, 5) !== "%PDF-")
      throw Error("LH 공고문 PDF 형식 확인 필요");
    const result = spawnSync(
      process.env.ZIPNOTE_PDFTOTEXT ?? "pdftotext",
      ["-f", "1", "-l", "18", "-layout", "-", "-"],
      { input: bytes, maxBuffer: 10 * 1024 * 1024, timeout: 20000 },
    );
    if (result.status !== 0) throw Error("공고문 표 추출 도구 확인 필요");
    e.profile.rentTable = rentTerms(result.stdout.toString("utf8"), e.profile);
  }
}
