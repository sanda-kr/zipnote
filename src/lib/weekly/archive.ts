import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { buildWeekly } from "../../../scripts/weekly/build";
export type Weekly = Awaited<ReturnType<typeof buildWeekly>>;
const directory = path.join(process.cwd(), "data", "weekly");
export async function issues() {
  return (await readdir(directory))
    .filter((v) => /^\d{4}-\d{2}-\d{2}\.json$/.test(v))
    .map((v) => v.slice(0, -5))
    .sort()
    .reverse();
}
export async function readIssue(id: string): Promise<Weekly> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(id)) throw Error("호수 형식 오류");
  return JSON.parse(await readFile(path.join(directory, id + ".json"), "utf8"));
}
