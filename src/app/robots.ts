import type { MetadataRoute } from "next";
import { absoluteUrl, isPreview } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    // Keep HTML crawlable so crawlers can read each page's noindex directive.
    // Private pages still require server authentication; robots is not access control.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/"] },
    ...(isPreview ? {} : { sitemap: absoluteUrl("/sitemap.xml") }),
  };
}
