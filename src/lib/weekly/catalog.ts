import "server-only";
import { cache } from "react";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type { Outlook } from "./property";
import type { Benchmarks } from "./regional";
async function collection<T>(folder: string): Promise<T[]> {
  const dir = path.join(process.cwd(), "data", folder);
  const files = (await readdir(dir))
    .filter((x) => /^\d{4}-\d{2}(-\d{2})?\.json$/.test(x))
    .sort()
    .reverse();
  return Promise.all(
    files.map(
      async (f) => JSON.parse(await readFile(path.join(dir, f), "utf8")) as T,
    ),
  );
}
export const catalogs = cache(() => collection<Outlook>("calendar"));
export const books = cache(() => collection<Benchmarks>("benchmarks"));
export async function bookAt(day: string) {
  return (await books()).find((b) => b.published <= day);
}
export async function propertyIds() {
  return [
    ...new Set((await catalogs()).flatMap((c) => c.entries.map((e) => e.id))),
  ];
}
export async function findProperty(id: string) {
  for (const c of await catalogs()) {
    const entry = c.entries.find((e) => e.id === id);
    if (entry) return { entry, checked: c.checked };
  }
}
