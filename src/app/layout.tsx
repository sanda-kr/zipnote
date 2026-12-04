import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "집노트 — 청약 캘린더·지역 시세·주택시장 리포트",
    template: "%s | 집노트",
  },
  description:
    "공식 청약 공고, 단지 주변 실거래·생활시설, 전국 지역별 매매·전세와 월요일 주택시장 리포트를 확인하세요.",
  applicationName: "집노트",
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#161616",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#main-content">
          본문으로 건너뛰기
        </a>
        {children}
      </body>
    </html>
  );
}
