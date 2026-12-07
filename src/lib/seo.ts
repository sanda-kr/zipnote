import type { Metadata } from "next";

const productionOrigin = "https://zipnote-alpha.vercel.app";

function siteOrigin(): string {
  try {
    const value = new URL(process.env.APP_URL || productionOrigin);
    if (
      value.protocol === "https:" &&
      !value.username &&
      !value.password &&
      value.pathname === "/" &&
      !value.search &&
      !value.hash &&
      !["localhost", "127.0.0.1", "[::1]"].includes(value.hostname)
    ) {
      return value.origin;
    }
  } catch {
    // Local Auth configuration must not become a public canonical URL.
  }
  return productionOrigin;
}

export const siteUrl = siteOrigin();
export const isPreview =
  process.env.VERCEL_ENV === "preview" ||
  process.env.VERCEL_ENV === "development";
export const siteDescription =
  "관심 지역의 실거래, 가격대, 거래량과 청약 일정을 한 권에 담는 월간 부동산 리포트. 서울 25개 구를 살펴보고 이메일과 관심 지역을 등록해 1개월 무료 체험을 시작하세요.";

export function absoluteUrl(path: string): string {
  const url = new URL(path, siteUrl);
  return url.pathname === "/" && !url.search && !url.hash ? url.origin : url.href;
}

export function pageMetadata({
  title,
  description,
  path,
  index = true,
  article,
}: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
  article?: { publishedTime: string };
}): Metadata {
  const shareTitle = `${title} | 집노트`;
  return {
    // A root page does not apply the title template from its own segment.
    title: { absolute: shareTitle },
    description,
    alternates: { canonical: absoluteUrl(path) },
    robots: { index: index && !isPreview, follow: true },
    openGraph: {
      title: shareTitle,
      description,
      url: absoluteUrl(path),
      siteName: "집노트",
      locale: "ko_KR",
      ...(article
        ? { type: "article" as const, publishedTime: article.publishedTime }
        : { type: "website" as const }),
      images: [
        {
          url: absoluteUrl("/opengraph-image"),
          width: 1200,
          height: 630,
          alt: "ZIPNOTE — 청약 캘린더, 지역 시세와 주택시장 리포트",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description,
      images: [absoluteUrl("/opengraph-image")],
    },
  };
}

export function breadcrumbData(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}
