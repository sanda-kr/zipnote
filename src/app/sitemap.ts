import type { MetadataRoute } from "next";
import { propertyIds } from "@/lib/weekly/catalog";
import { issues } from "@/lib/weekly/archive";
import { absoluteUrl, isPreview } from "@/lib/seo";
import { monthlyEditions } from "@/lib/monthly/archive";
import { monthlyRegions } from "@/lib/monthly/regions";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (isPreview) return [];
  const [ids, editions] = await Promise.all([propertyIds(), issues()]);
  return [
    "/",
    "/research",
    "/pro",
    "/pricing",
    "/privacy",
    "/monthly",
    "/guide",
    "/guide/sample",
    ...monthlyEditions.flatMap((edition) => monthlyRegions.map((region) => `/monthly/${edition.month}/${region.code}`)),
    "/calendar",
    "/regions",
    "/market",
    "/market/sample",
    "/weekly",
    ...editions.map((i) => "/weekly/" + i),
    ...ids.map((i) => "/calendar/" + i),
  ].map((p) => ({ url: absoluteUrl(p) }));
}
