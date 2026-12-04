import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "집노트 — 관심 있는 집과 동네의 변화를 읽다",
    template: "%s | 집노트",
  },
  description:
    "관심 단지의 공개 거래와 관련 정책·공고를 모아, 변화와 확인할 근거를 전하는 부동산 리서치 서비스입니다.",
  applicationName: "집노트",
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#244c3b",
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
