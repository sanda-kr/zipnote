/** Only reviewed, published snapshots belong here. Email release needs a separate runtime gate. */
export const monthlyEditions = [
  { month: "2026-12", sourceIssue: "2026-12-07", published: "2026-12-07", status: "published" },
] as const;
export const latestMonthlyEdition = monthlyEditions[0];
export type MonthlyEdition = { month: string; sourceIssue: string; published: string; status: "published" | "draft" };
