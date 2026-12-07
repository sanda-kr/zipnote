import { evidenceSchema, type GuideEvidence } from "./schema";

/** A query does not prove a search hit belongs to the requested district. */
export function normalizeResearchEvidence(row: unknown, code: string, label: string, kind: "official" | "news", checked: string): GuideEvidence | null {
  if (!row || typeof row !== "object") return null;
  const value = row as Record<string, unknown>;
  const title = typeof value.title === "string" ? value.title : "";
  const excerpt = typeof value.snippet === "string" ? value.snippet.slice(0, 9000) : "";
  const stem = label.replace(/구$/, "");
  const district = new RegExp(`(^|[\\s/()\\[\\]·.,])${stem}(구|(?=$|[\\s/()\\[\\]·.,]))`);
  // A single-character stem such as 중(구) also occurs as an ordinary word.
  if (!(title + " " + excerpt).includes(label) && !(stem.length >= 2 && district.test(title + " " + excerpt))) return null;
  const parsed = evidenceSchema.safeParse({
    id: "pending", region: code, kind, title, url: value.url, excerpt,
    published: value.date ?? value.lastUpdated ?? null, checked,
    dateType: value.date ? "published" : value.lastUpdated ? "updated" : "unknown",
    retrieval: "search-excerpt",
  });
  if (!parsed.success) return null;
  const hostname = new URL(parsed.data.url).hostname;
  if (kind === "official" && hostname !== "seoul.go.kr" && !hostname.endsWith(".seoul.go.kr")) return null;
  return { ...parsed.data, publisher: hostname };
}
