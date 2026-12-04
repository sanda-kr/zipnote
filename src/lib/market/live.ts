import "server-only";
import { unstable_cache } from "next/cache";
import { fetchMonth } from "./fetch-month";
import { periods, reportFor } from "./seoul";

// Cache the small aggregate once per month, shared by all 25 district pages.
const cachedMonth = unstable_cache(fetchMonth, ["zipnote-seoul-apt-month-v1"], {
  revalidate: 21600,
});
export async function latestReport(code: string) {
  return reportFor(
    code,
    await Promise.all(periods().map((month) => cachedMonth(month))),
  );
}
