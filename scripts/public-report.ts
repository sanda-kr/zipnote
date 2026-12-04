import { writeFile, rename, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { fetchMonth } from "../src/lib/market/fetch-month";
import {
  defaultDistrict,
  districts,
  periods,
  reportFor,
} from "../src/lib/market/seoul";

async function main() {
  const [output, code = defaultDistrict, month] = process.argv.slice(2);
  if (
    !output ||
    !Object.hasOwn(districts, code) ||
    (month && !/^20\d{2}(0[1-9]|1[0-2])$/.test(month))
  )
    throw Error(
      "사용법: npm run report:public -- <결과.json> [자치구코드] [계약년월 YYYYMM]",
    );
  const when = month
    ? new Date(Date.UTC(+month.slice(0, 4), +month.slice(4), 2))
    : new Date();
  const months = await Promise.all(periods(when).map(fetchMonth));
  const data = reportFor(code, months);
  const target = resolve(output),
    temp = target + "." + randomUUID() + ".tmp";
  try {
    await writeFile(temp, JSON.stringify(data, null, 2) + "\n");
    await rename(temp, target);
  } finally {
    await rm(temp, { force: true });
  }
  console.log(
    data.name,
    ...data.months.map((m) => m.period + " " + m.stats.count + "건"),
  );
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
