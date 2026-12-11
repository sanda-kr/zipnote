import "server-only";
import { cache } from "react";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import type { ResearchBook } from "../research/model";
import { buildMonthlyReport, type MonthlyCalendar } from "./model";
import { monthlyEditions } from "./editions";

/** Fixed publication manifests prevent later weekly snapshots from silently rewriting an issue. */
export { monthlyEditions, latestMonthlyEdition } from "./editions";
const sourceFor = cache(async (sourceIssue: string) => {
  const [research, calendar] = await Promise.all([
    readFile(path.join(process.cwd(), "data/research", sourceIssue + ".json.gz")),
    readFile(path.join(process.cwd(), "data/calendar", sourceIssue + ".json"), "utf8"),
  ]);
  return { book: JSON.parse(gunzipSync(research).toString()) as ResearchBook, calendar: JSON.parse(calendar) as MonthlyCalendar };
});
export const monthlyReport = cache(async (month: string, region: string) => {
  const edition = monthlyEditions.find((entry) => entry.month === month);
  if (!edition) return null;
  const { book, calendar } = await sourceFor(edition.sourceIssue);
  return { ...buildMonthlyReport(book, calendar, month, region), published: edition.published };
});
