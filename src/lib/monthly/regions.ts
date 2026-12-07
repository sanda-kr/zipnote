import { districts } from "../market/seoul";

/** The monthly pilot covers Seoul districts with source-backed contract data. */
export const monthlyRegions: { code: string; label: string }[] = Object.entries(districts)
  .sort((a, b) => a[1].localeCompare(b[1], "ko"))
  .map(([code, name]) => ({ code, label: `서울 ${name}` }));
