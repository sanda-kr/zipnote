import { province } from "./property";
export type Region = {
  code: string;
  province: string;
  city: string;
  ward: string;
  sale: (number | null)[];
  lease: (number | null)[];
};
export type Benchmarks = {
  period: string;
  published: string;
  source: string;
  index: string;
  months: string[];
  regions: Region[];
};
export function matchRegion(address: string, regions: Region[]) {
  let prov = province(address);
  if (prov === "전남광주") prov = "광주";
  const local = regions.filter((r) => r.province === prov);
  const words = address
    .split(/\s+/)
    .slice(1, 4)
    .map((v) => v.replace(/[시군구]$/, ""));
  return (
    local.find(
      (r) => r.city && r.ward && r.city === words[0] && r.ward === words[1],
    ) ??
    local.find((r) => r.city && !r.ward && r.city === words[0]) ??
    local.find((r) => !r.city && !r.ward)
  );
}
export const regionLabel = (r: Region) =>
  [r.province, r.city, r.ward].filter(Boolean).join(" ");
