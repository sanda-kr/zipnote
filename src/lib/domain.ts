export type Purpose = "move" | "invest" | "observe";
export type NotificationFrequency = "daily" | "weekly" | "off";
export type EventCategory = "trade" | "policy" | "development" | "correction";
export type WatchKind = "owned" | "candidate";

export interface Complex {
  id: string;
  name: string;
  district: string;
  regionCode: string;
  address: string;
  areaLabel: string;
  builtYear: number | null;
  households: number | null;
  isSample: boolean;
  watchlistId?: string;
  kind?: WatchKind;
  note?: string;
  samplePrice?: string;
}

export interface Briefing {
  id: string;
  title: string;
  summary: string;
  impact: string;
  verificationNote: string;
  category: EventCategory;
  sourceName: string;
  sourceUrl: string | null;
  publishedAt: string | null;
  firstSeenAt: string;
  contractDate: string | null;
  complexId: string | null;
  district: string;
  isSample: boolean;
  status: string;
}

export interface ReportSection {
  heading: string;
  content: string;
  sourceUrl?: string;
}
export interface Report {
  id: string;
  slug: string;
  title: string;
  summary: string;
  periodLabel: string;
  publishedAt: string | null;
  readingMinutes: number;
  sections: ReportSection[];
  isSample: boolean;
}

export interface WorkspaceData {
  mode: "demo" | "live";
  user: { email: string; displayName: string } | null;
  profile: {
    purpose: Purpose;
    notificationFrequency: NotificationFrequency;
    importantAlerts: boolean;
  };
  watchlist: Complex[];
  catalog: Complex[];
  briefings: Briefing[];
  reports: Report[];
  subscription: {
    plan: "free" | "pro" | "premium";
    status: string;
    renewalDate: string | null;
  };
  dataStatus: {
    lastChecked: string | null;
    status: "sample" | "ready" | "pending" | "error";
    message: string;
  };
  error?: string;
}

export interface ActionResult {
  success: boolean;
  message: string;
}
