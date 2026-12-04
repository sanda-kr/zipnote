/**
 * Schema contract for the initial Zipnote migration.
 * Replace with `supabase gen types typescript` output after linking a project.
 * These types describe database fields, not public view models.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Purpose = "move" | "invest" | "observe";
export type NotificationFrequency = "daily" | "weekly" | "off";
export type WatchlistKind = "owned" | "candidate";
export type EventCategory = "trade" | "policy" | "development" | "correction";
export type EventStatus = "draft" | "published" | "corrected";
export type ReportStatus = "draft" | "published";
export type ReportAudience = "public" | "private";
export type SubscriptionPlan = "free" | "pro" | "premium";
export type SubscriptionStatus = "free" | "active" | "canceled" | "past_due";

type Relation = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type Table<Row, Insert, Update = Partial<Insert>, Relationships extends Relation[] = []> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relationships;
};

export type ProfileRow = {
  id: string;
  display_name: string;
  purpose: Purpose;
  notification_frequency: NotificationFrequency;
  important_alerts: boolean;
  created_at: string;
  updated_at: string;
};

export type RegionRow = {
  code: string;
  name: string;
  created_at: string;
};

export type ComplexRow = {
  id: string;
  region_code: string;
  name: string;
  address: string;
  built_year: number | null;
  households: number | null;
  area_label: string;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
};

export type WatchlistItemRow = {
  id: string;
  user_id: string;
  complex_id: string;
  kind: WatchlistKind;
  note: string;
  created_at: string;
  updated_at: string;
};

export type SourceRow = {
  id: string;
  name: string;
  url: string;
  kind: "public_api" | "official_notice" | "licensed_news";
  license_note: string;
  is_active: boolean;
  created_at: string;
};

export type EventRow = {
  id: string;
  complex_id: string | null;
  region_code: string | null;
  source_id: string | null;
  category: EventCategory;
  title: string;
  summary: string;
  impact: string;
  verification_note: string;
  source_url: string | null;
  source_published_at: string | null;
  first_seen_at: string;
  contract_date: string | null;
  published_at: string | null;
  status: EventStatus;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
};

export type ReportRow = {
  id: string;
  user_id: string | null;
  title: string;
  slug: string;
  summary: string;
  body: Json;
  published_at: string | null;
  status: ReportStatus;
  audience: ReportAudience;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
};

export type ReportFeedbackRow = {
  id: string;
  user_id: string;
  report_id: string;
  helpful: boolean;
  comment: string;
  created_at: string;
  updated_at: string;
};

export type SubscriptionRow = {
  user_id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  current_period_end: string | null;
  created_at: string;
  updated_at: string;
};

export type IngestRunRow = {
  id: string;
  source_id: string | null;
  status: "running" | "succeeded" | "failed";
  started_at: string;
  finished_at: string | null;
  records_seen: number;
  records_changed: number;
  last_error: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        Pick<ProfileRow, "id"> & Partial<Omit<ProfileRow, "id">>,
        Partial<Pick<ProfileRow, "display_name" | "purpose" | "notification_frequency" | "important_alerts">>
      >;
      regions: Table<RegionRow, Pick<RegionRow, "code" | "name"> & Partial<Pick<RegionRow, "created_at">>>;
      complexes: Table<
        ComplexRow,
        Pick<ComplexRow, "region_code" | "name" | "address"> & Partial<Omit<ComplexRow, "region_code" | "name" | "address">>,
        Partial<ComplexRow>,
        [{ foreignKeyName: "complexes_region_code_fkey"; columns: ["region_code"]; isOneToOne: false; referencedRelation: "regions"; referencedColumns: ["code"] }]
      >;
      watchlist_items: Table<
        WatchlistItemRow,
        Pick<WatchlistItemRow, "user_id" | "complex_id"> & Partial<Omit<WatchlistItemRow, "user_id" | "complex_id">>,
        Partial<Pick<WatchlistItemRow, "kind" | "note">>,
        [{ foreignKeyName: "watchlist_items_complex_id_fkey"; columns: ["complex_id"]; isOneToOne: false; referencedRelation: "complexes"; referencedColumns: ["id"] }]
      >;
      sources: Table<SourceRow, Pick<SourceRow, "name" | "url" | "kind"> & Partial<Omit<SourceRow, "name" | "url" | "kind">>>;
      events: Table<
        EventRow,
        Pick<EventRow, "category" | "title" | "summary"> & Partial<Omit<EventRow, "category" | "title" | "summary">>,
        Partial<EventRow>,
        [
          { foreignKeyName: "events_complex_id_fkey"; columns: ["complex_id"]; isOneToOne: false; referencedRelation: "complexes"; referencedColumns: ["id"] },
          { foreignKeyName: "events_region_code_fkey"; columns: ["region_code"]; isOneToOne: false; referencedRelation: "regions"; referencedColumns: ["code"] },
          { foreignKeyName: "events_source_id_fkey"; columns: ["source_id"]; isOneToOne: false; referencedRelation: "sources"; referencedColumns: ["id"] }
        ]
      >;
      reports: Table<ReportRow, Pick<ReportRow, "title" | "slug" | "summary"> & Partial<Omit<ReportRow, "title" | "slug" | "summary">>>;
      report_feedback: Table<
        ReportFeedbackRow,
        Pick<ReportFeedbackRow, "user_id" | "report_id" | "helpful"> & Partial<Omit<ReportFeedbackRow, "user_id" | "report_id" | "helpful">>,
        Partial<Pick<ReportFeedbackRow, "helpful" | "comment">>,
        [{ foreignKeyName: "report_feedback_report_id_fkey"; columns: ["report_id"]; isOneToOne: false; referencedRelation: "reports"; referencedColumns: ["id"] }]
      >;
      subscriptions: Table<SubscriptionRow, Pick<SubscriptionRow, "user_id"> & Partial<Omit<SubscriptionRow, "user_id">>>;
      ingest_runs: Table<IngestRunRow, Partial<IngestRunRow>>;
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
