import type { MetadataRoute } from "next";
import { propertyIds } from "@/lib/weekly/catalog";
import { issues } from "@/lib/weekly/archive";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://zipnote-alpha.vercel.app";
  const [ids, editions] = await Promise.all([propertyIds(), issues()]);
  return [
    "/",
    "/research",
    "/pro",
    "/calendar",
    "/regions",
    "/market",
    "/weekly",
    ...editions.map((i) => "/weekly/" + i),
    ...ids.map((i) => "/calendar/" + i),
  ].map((p) => ({ url: base + (p === "/" ? "/" : p) }));
}
