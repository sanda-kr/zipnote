import { writeFile, rename, rm, mkdir } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  calendar,
  calendarUrl,
  newTowns,
  newTownUrl,
  policies,
  rate,
} from "./sources";
import verified from "./verified-notices.json";
import { applyHome } from "./applyhome";
import { trades } from "./trades";
import { editPolicies } from "./editor";
import { assertMonday, mondayFor, shift } from "../../src/lib/weekly/dates";

export async function buildWeekly(monday: string) {
  assertMonday(monday);
  if (monday > mondayFor()) throw Error("아직 발행할 수 없는 주입니다.");
  const [market, interest, lh, towns, apt, news] = await Promise.all([
    trades(monday),
    rate(monday),
    calendar(monday),
    newTowns(monday),
    applyHome(monday),
    policies(monday),
  ]);
  const editor = await editPolicies(news);
  return {
    issue: monday,
    start: shift(monday, -7),
    end: shift(monday, -1),
    publishedAt: new Date().toISOString(),
    market,
    interest,
    policy: editor.articles,
    editor: { provider: editor.provider, model: editor.model },
    calendar: [
      ...towns,
      ...apt,
      ...lh,
      ...verified.filter(
        (x) =>
          x.published <= monday &&
          x.start <= shift(monday, 6) &&
          x.end >= monday &&
          !apt.some((a) => x.name.includes(a.name) && a.start === x.start),
      ),
    ].sort(
      (a, b) =>
        a.start.localeCompare(b.start) || a.name.localeCompare(b.name, "ko"),
    ),
    calendarSources: [calendarUrl, newTownUrl],
    hasApplyHome: Boolean(process.env.APPLYHOME_SERVICE_KEY),
  };
}
async function main() {
  const monday = process.argv[2] ?? mondayFor(),
    target = path.resolve(process.argv[3] ?? "data/weekly/" + monday + ".json");
  const edition = await buildWeekly(monday);
  await mkdir(path.dirname(target), { recursive: true });
  const tmp = target + "." + randomUUID() + ".tmp";
  try {
    await writeFile(tmp, JSON.stringify(edition, null, 2) + "\n");
    await rename(tmp, target);
  } finally {
    await rm(tmp, { force: true });
  }
  console.log(
    monday,
    edition.editor.model,
    edition.calendar.length + "개 접수 일정",
    edition.policy.length + "개 정부 발표",
  );
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
