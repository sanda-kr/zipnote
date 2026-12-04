import { calendar, newTowns } from "./sources";
import { applyHome } from "./applyhome";
import { entries } from "./property";
import verified from "./verified-notices.json";
import { shift } from "../../src/lib/weekly/dates";
import type { Outlook } from "../../src/lib/weekly/property";
export async function outlook(start: string, asOf: string): Promise<Outlook> {
  const end = shift(start, 27);
  const [lh, towns, apt] = await Promise.all([
    calendar(start, end, asOf, 75),
    newTowns(start, end, asOf),
    applyHome(start, end, asOf),
  ]);
  const reviewed = verified.filter(
    (s) =>
      s.published <= asOf &&
      s.start <= end &&
      s.end >= start &&
      !apt.some((a) => s.name.includes(a.name) && a.start === s.start),
  );
  return {
    checked: asOf,
    start,
    end,
    entries: entries([...lh, ...towns, ...apt, ...reviewed]),
  };
}
