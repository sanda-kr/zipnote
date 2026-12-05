import { createHash } from "node:crypto";
import { writeFile, rename } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { fetchRawMonth } from "../../src/lib/market/fetch-month";
import { aggregate } from "../../src/lib/market/seoul";
import { assertMonday, shift } from "../../src/lib/weekly/dates";
import { monthRange } from "../../src/lib/weekly/property";
import type { ResearchBook, Series } from "../../src/lib/research/model";
async function researchMonth(period: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetchRawMonth(period, "OA-21275", 75000);
    } catch (error) {
      const retryable =
        error instanceof TypeError ||
        (error instanceof Error &&
          (error.name === "TimeoutError" ||
            error.name === "AbortError" ||
            /서울시 자료 응답 (408|429|5\d\d)$/.test(error.message)));
      if (!retryable || attempt === 2)
        throw new Error(period + " 서울시 월 자료 조회 실패", { cause: error });
      console.warn(period + " 서울시 응답 지연, 재조회합니다.");
      await new Promise((resolve) => setTimeout(resolve, 1800));
    }
  }
}
async function run() {
  const [issue, target] = process.argv.slice(2);
  assertMonday(issue);
  const start = shift(issue, -84),
    end = shift(issue, -1);
  const groups = new Map<string, Series>();
  const sources: ResearchBook["sources"] = [];
  for (const ym of monthRange(start, end)) {
    const period = ym.replace("-", "");
    const r = await researchMonth(period);
    aggregate(r.document, period, r.checkedAt, r.hash);
    sources.push({ period, checkedAt: r.checkedAt, sha256: r.hash });
    for (const a of r.document.DATA) {
      const day = String(a.ctrt_day).replace(
        /^(\d{4})(\d{2})(\d{2})$/,
        "$1-$2-$3",
      );
      const name = String(a.bldg_nm ?? "").trim(),
        dong = String(a.stdg_nm ?? "").trim();
      if (
        day < start ||
        day > end ||
        a.bldg_usg !== "아파트" ||
        String(a.rtrcn_day ?? "").trim() ||
        String(a.rght_se ?? "").trim() ||
        !name ||
        !dong
      )
        continue;
      const code = String(a.cgg_cd),
        area = Number(a.arch_area),
        band = Math.floor(area);
      const lot = [a.mno, a.sno]
        .map((v) =>
          String(v ?? "")
            .trim()
            .replace(/^0+(?=\d)/, ""),
        )
        .filter((v) => v && v !== "0")
        .join("-");
      const id = createHash("sha256")
        .update(
          JSON.stringify([code, a.stdg_cd, a.lotno_se, dong, lot, name, band]),
        )
        .digest("hex")
        .slice(0, 20);
      const g: Series = groups.get(id) ?? {
        id,
        code,
        dong,
        name,
        lot,
        band,
        deals: [],
      };
      g.deals.push({
        day,
        area,
        amount: Number(a.thing_amt),
        floor: a.flr == null || a.flr === "" ? null : Number(a.flr),
      });
      groups.set(id, g);
    }
  }
  if (!groups.size) throw Error("서울 단지 원자료 없음");
  const book: ResearchBook = {
    issue,
    start,
    end,
    checked: new Date().toISOString(),
    sources,
    groups: Array.from(groups.values()).sort(
      (a, b) => b.deals.length - a.deals.length || a.id.localeCompare(b.id),
    ),
  };
  const tmp = target + ".tmp";
  await writeFile(tmp, gzipSync(JSON.stringify(book)));
  await rename(tmp, target);
  console.log(
    issue,
    book.groups.length,
    "단지·면적 조합",
    book.groups.reduce((v, g) => v + g.deals.length, 0),
    "건",
  );
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
