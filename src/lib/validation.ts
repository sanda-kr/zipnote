import { z } from "zod";

export const emailSchema = z.string().trim().max(254).email();
export const uuidSchema = z.string().uuid();
export const watchlistInputSchema = z.object({
  complexId: uuidSchema,
  kind: z.enum(["owned", "candidate"]),
}).strict();
export const preferencesSchema = z.object({
  purpose: z.enum(["move", "invest", "observe"]),
  notificationFrequency: z.enum(["daily", "weekly", "off"]),
  importantAlerts: z.boolean(),
}).strict();
export const feedbackSchema = z.object({ reportId: uuidSchema, helpful: z.boolean() }).strict();

/** Only allow application paths: never trust next, forwarded-host, or Origin. */
export function safeRedirectPath(value: string | null | undefined): string {
  if (!value || /[\\\u0000-\u0020]/.test(value) || /%(?:2f|5c|00|0a|0d)/i.test(value)) return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  const parsed = new URL(value, "https://zipnote.invalid");
  const allowed = /^\/(?:dashboard|watchlist|settings|reports(?:\/[a-zA-Z0-9_-]+)?)$/.test(parsed.pathname);
  return allowed && parsed.origin === "https://zipnote.invalid" ? `${parsed.pathname}${parsed.search}` : "/dashboard";
}

export function applicationOrigin(value: string | undefined, production: boolean): string {
  const url = new URL(value || (production ? "" : "http://localhost:3000"));
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      (url.protocol !== "https:" && !(url.protocol === "http:" && local && !production))) {
    throw new Error("APP_URL must be a canonical HTTPS origin (HTTP localhost is development-only).");
  }
  return url.origin;
}

/** Links in authored/imported reports are also untrusted input. */
export function safeSourceUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
