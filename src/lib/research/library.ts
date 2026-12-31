import "server-only";
import { cache } from "react";
import { readdir, readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import path from "node:path";
import { describe, median, type ResearchBook, type Series } from "./model";
import { catalogs } from "../weekly/catalog";
import { districts, kstDate } from "../market/seoul";
import { shift } from "../weekly/dates";
const dir = path.join(process.cwd(), "data/research");
const editions = cache(async () =>
  (await readdir(dir))
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json\.gz$/.test(f))
    .sort()
    .reverse(),
);
// Only the two immutable, public editions bundled with this deployment.
// Share in-flight reads on warm instances, never user selections or reports.
const loaded = new Map<string, Promise<ResearchBook>>();
async function readBook(f: string): Promise<ResearchBook> {
  return JSON.parse(gunzipSync(await readFile(path.join(dir, f))).toString());
}
const load = cache((f: string) => {
  if (process.env.NODE_ENV !== "production") return readBook(f);
  const hit = loaded.get(f);
  if (hit) return hit;
  const pending = readBook(f).catch((error) => {
    loaded.delete(f);
    throw error;
  });
  loaded.set(f, pending);
  return pending;
});

export async function latestBook() {
  const [current] = await editions();
  return load(current);
}

export async function library() {
  const files = await editions();
  const [book, prev] = await Promise.all([
    load(files[0]),
    files[1] ? load(files[1]) : undefined,
  ]);
  return { book, prev };
}
export function searchGroups(
  groups: Series[],
  district: string,
  query: string,
) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches: Series[] = [];
  for (const g of groups) {
    if (district && g.code !== district) continue;
    if (words.length) {
      const label = [districts[g.code], g.dong, g.name, g.band + "㎡"]
        .join(" ")
        .toLowerCase();
      if (!words.every((word) => label.includes(word))) continue;
    }
    matches.push(g);
    if (matches.length === 28) break;
  }
  return matches.map((g) => ({
    id: g.id,
    code: g.code,
    dong: g.dong,
    name: g.name,
    lot: g.lot,
    band: g.band,
    count: g.deals.length,
  }));
}
export async function briefing(ids: string[], noticeId: string | null) {
  const [{ book, prev }, [outlook]] = await Promise.all([
    library(),
    catalogs(),
  ]);
  const today = kstDate(new Date().toISOString());
  const selected = ids.flatMap(
    (id) => book.groups.find((g) => g.id === id) ?? [],
  );
  const areas = new Set(selected.map((g) => districts[g.code]));
  const notices = outlook.entries.filter(
    (e) =>
      e.id === noticeId ||
      (e.profile.sites.some((s) =>
        [...areas].some(
          (a) =>
            s.address.startsWith("서울") && s.address.split(/\s+/)[1] === a,
        ),
      ) &&
        e.stages.some((s) => s.end >= today)),
  );
  return {
    issue: book.issue,
    start: book.start,
    end: book.end,
    checked: book.checked,
    previous: prev?.issue ?? null,
    total: book.groups.length,
    totalDeals: book.groups.reduce((n, g) => n + g.deals.length, 0),
    missing: ids.filter((id) => !selected.some((g) => g.id === id)),
    groups: selected.map((g) => {
      const before = prev?.groups.find((x) => x.id === g.id);
      return {
        ...describe(g, book.start),
        prior: before ? median(before.deals.map((d) => d.amount)) : null,
        newWeek: g.deals.filter((d) => d.day >= shift(book.issue, -7)).length,
      };
    }),
    checkedCalendar: outlook.checked,
    notices: notices.map((e) => ({
      id: e.id,
      name: e.name,
      url: e.url,
      stages: e.stages.map((s) => ({
        start: s.start,
        end: s.end,
        type: s.type,
      })),
      rental: e.profile.rentTable?.low ?? null,
      sale:
        e.profile.sites.flatMap((s) => s.units).find((u) => u.maxPrice) || null,
    })),
    today,
  };
}
export type Brief = Awaited<ReturnType<typeof briefing>>;
