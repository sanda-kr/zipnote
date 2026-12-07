import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/research": ["./data/research/*.json.gz", "./data/calendar/*.json"],
    "/research": ["./data/research/*.json.gz", "./data/calendar/*.json"],
    "/api/pro/guide": ["./data/research/*.json.gz", "./data/calendar/*.json"],
    "/api/internal/monthly-email": ["./data/research/*.json.gz", "./data/calendar/*.json"],
  },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }
    ] }];
  }
};

export default nextConfig;
