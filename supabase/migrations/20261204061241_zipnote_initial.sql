-- Zipnote initial schema. No market data or test users are inserted here.
-- Apply to the dedicated Zipnote project, never to another service's database.
-- Fictional local fixtures live only in supabase/seed.sql.

create schema if not exists zipnote_private;
revoke all on schema zipnote_private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 50),
  purpose text not null default 'move' check (purpose in ('move', 'invest', 'observe')),
  notification_frequency text not null default 'weekly' check (notification_frequency in ('daily', 'weekly', 'off')),
  important_alerts boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.regions (
  code text primary key check (code ~ '^[0-9]{5}$'),
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table public.complexes (
  id uuid primary key default gen_random_uuid(),
  region_code text not null references public.regions (code),
  name text not null check (char_length(name) between 1 and 150),
  address text not null check (char_length(address) <= 300),
  built_year integer check (built_year between 1800 and 2200),
  households integer check (households > 0),
  area_label text not null default '' check (char_length(area_label) <= 80),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index complexes_region_code_idx on public.complexes (region_code);

create table public.watchlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  complex_id uuid not null references public.complexes (id) on delete cascade,
  kind text not null default 'candidate' check (kind in ('owned', 'candidate')),
  note text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint watchlist_items_user_complex_key unique (user_id, complex_id)
);
create index watchlist_items_complex_id_idx on public.watchlist_items (complex_id);

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 150),
  url text not null check (url ~ '^https://'),
  kind text not null check (kind in ('public_api', 'official_notice', 'licensed_news')),
  license_note text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  complex_id uuid references public.complexes (id) on delete set null,
  region_code text references public.regions (code),
  source_id uuid references public.sources (id),
  category text not null check (category in ('trade', 'policy', 'development', 'correction')),
  title text not null check (char_length(title) between 1 and 200),
  summary text not null check (char_length(summary) <= 3000),
  impact text not null default '' check (char_length(impact) <= 3000),
  verification_note text not null default '' check (char_length(verification_note) <= 3000),
  source_url text check (source_url is null or source_url ~ '^https://'),
  source_published_at timestamptz,
  first_seen_at timestamptz not null default now(),
  contract_date date,
  published_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published', 'corrected')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_have_target check (complex_id is not null or region_code is not null),
  constraint events_have_publication_time check (status = 'draft' or published_at is not null),
  constraint real_published_events_have_source check (is_sample or status = 'draft' or source_url is not null)
);
create index events_complex_published_idx on public.events (complex_id, published_at desc);
create index events_region_published_idx on public.events (region_code, published_at desc);
create index events_source_id_idx on public.events (source_id);
create index events_published_idx on public.events (published_at desc) where status in ('published', 'corrected');

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 160),
  summary text not null check (char_length(summary) <= 3000),
  body jsonb not null default '{}'::jsonb check (jsonb_typeof(body) in ('object', 'array')),
  published_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'published')),
  audience text not null default 'private' check (audience in ('public', 'private')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reports_audience_owner check (
    (audience = 'public' and user_id is null) or
    (audience = 'private' and user_id is not null)
  ),
  constraint reports_have_publication_time check (status = 'draft' or published_at is not null)
);
create index reports_owner_published_idx on public.reports (user_id, published_at desc);
create index reports_public_published_idx on public.reports (published_at desc) where audience = 'public' and status = 'published';

create table public.report_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  report_id uuid not null references public.reports (id) on delete cascade,
  helpful boolean not null,
  comment text not null default '' check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint report_feedback_user_report_key unique (user_id, report_id)
);
create index report_feedback_report_id_idx on public.report_feedback (report_id);

create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro', 'premium')),
  status text not null default 'free' check (status in ('free', 'active', 'canceled', 'past_due')),
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subscriptions_valid_state check (
    (plan = 'free' and status = 'free' and current_period_end is null) or
    (plan in ('pro', 'premium') and status in ('active', 'canceled', 'past_due') and current_period_end is not null)
  )
);

create table public.ingest_runs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.sources (id),
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  records_seen integer not null default 0 check (records_seen >= 0),
  records_changed integer not null default 0 check (records_changed >= 0),
  last_error text not null default '',
  constraint ingest_runs_finish_state check (
    (status = 'running' and finished_at is null) or
    (status in ('succeeded', 'failed') and finished_at is not null)
  )
);
create index ingest_runs_source_id_idx on public.ingest_runs (source_id);

-- Every exposed table has RLS, including service-only operational records.
alter table public.profiles enable row level security;
alter table public.regions enable row level security;
alter table public.complexes enable row level security;
alter table public.watchlist_items enable row level security;
alter table public.sources enable row level security;
alter table public.events enable row level security;
alter table public.reports enable row level security;
alter table public.report_feedback enable row level security;
alter table public.subscriptions enable row level security;
alter table public.ingest_runs enable row level security;

-- Revoke project defaults, then opt each role into the exact API operations.
revoke all on table public.profiles, public.regions, public.complexes,
  public.watchlist_items, public.sources, public.events, public.reports,
  public.report_feedback, public.subscriptions, public.ingest_runs
from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant select on public.regions, public.complexes, public.sources, public.events, public.reports to anon, authenticated;
grant select on public.profiles, public.watchlist_items, public.report_feedback, public.subscriptions to authenticated;
grant update (display_name, purpose, notification_frequency, important_alerts) on public.profiles to authenticated;
grant insert (user_id, complex_id, kind, note) on public.watchlist_items to authenticated;
grant update (kind, note) on public.watchlist_items to authenticated;
grant delete on public.watchlist_items to authenticated;
grant insert (user_id, report_id, helpful, comment) on public.report_feedback to authenticated;
grant update (helpful, comment) on public.report_feedback to authenticated;
grant delete on public.report_feedback to authenticated;
grant all on table public.profiles, public.regions, public.complexes,
  public.watchlist_items, public.sources, public.events, public.reports,
  public.report_feedback, public.subscriptions, public.ingest_runs to service_role;

create policy profiles_read_own on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy regions_read_catalog on public.regions for select to anon, authenticated using (true);
create policy complexes_read_catalog on public.complexes for select to anon, authenticated using (true);
create policy sources_read_active on public.sources for select to anon, authenticated using (is_active);

create policy watchlist_read_own on public.watchlist_items for select to authenticated
  using ((select auth.uid()) = user_id);
create policy watchlist_insert_own on public.watchlist_items for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy watchlist_update_own on public.watchlist_items for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy watchlist_delete_own on public.watchlist_items for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy events_read_published on public.events for select to anon, authenticated
  using (status in ('published', 'corrected') and published_at <= now());
create policy reports_read_public on public.reports for select to anon, authenticated
  using (audience = 'public' and status = 'published' and published_at <= now());
create policy reports_read_own on public.reports for select to authenticated
  using (user_id = (select auth.uid()) and audience = 'private' and status = 'published' and published_at <= now());

create policy feedback_read_own on public.report_feedback for select to authenticated
  using ((select auth.uid()) = user_id);
create policy feedback_insert_own on public.report_feedback for insert to authenticated
  with check (
    (select auth.uid()) = user_id and
    exists (select 1 from public.reports r where r.id = report_id)
  );
create policy feedback_update_own on public.report_feedback for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id and
    exists (select 1 from public.reports r where r.id = report_id)
  );
create policy feedback_delete_own on public.report_feedback for delete to authenticated
  using ((select auth.uid()) = user_id);
create policy subscriptions_read_own on public.subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);
-- No customer policy exists for ingest_runs or writes to subscriptions/content.

create function zipnote_private.touch_updated_at()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;
revoke all on function zipnote_private.touch_updated_at() from public, anon, authenticated;

create trigger profiles_touch_updated before update on public.profiles
  for each row execute function zipnote_private.touch_updated_at();
create trigger complexes_touch_updated before update on public.complexes
  for each row execute function zipnote_private.touch_updated_at();
create trigger watchlist_touch_updated before update on public.watchlist_items
  for each row execute function zipnote_private.touch_updated_at();
create trigger events_touch_updated before update on public.events
  for each row execute function zipnote_private.touch_updated_at();
create trigger reports_touch_updated before update on public.reports
  for each row execute function zipnote_private.touch_updated_at();
create trigger feedback_touch_updated before update on public.report_feedback
  for each row execute function zipnote_private.touch_updated_at();
create trigger subscriptions_touch_updated before update on public.subscriptions
  for each row execute function zipnote_private.touch_updated_at();

-- Serialize inserts for one owner so concurrent requests cannot exceed the cap.
-- This is an invoker function: customer reads still pass through their RLS.
create function zipnote_private.check_watchlist_capacity()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  item_limit integer := 10;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('zipnote-watchlist:' || new.user_id::text, 0));
  if exists (select 1 from public.watchlist_items w where w.user_id = new.user_id and w.complex_id = new.complex_id) then
    return new;
  end if;
  if exists (
    select 1 from public.subscriptions s
    where s.user_id = new.user_id and s.plan = 'premium'
      and s.status in ('active', 'canceled') and s.current_period_end > pg_catalog.now()
  ) then
    item_limit := 50;
  end if;
  if (select count(*) from public.watchlist_items w where w.user_id = new.user_id) >= item_limit then
    raise exception 'watchlist_limit_reached' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function zipnote_private.check_watchlist_capacity() from public, anon, authenticated;
create trigger watchlist_capacity before insert on public.watchlist_items
  for each row execute function zipnote_private.check_watchlist_capacity();

-- Auth executes this trigger before a signed-in session exists, so auth.uid()
-- is not used here. Only the auth.users INSERT context is accepted; user-editable
-- metadata never controls roles, subscription plan, status, or other privileges.
create function zipnote_private.bootstrap_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_schema <> 'auth' or tg_table_name <> 'users' or tg_op <> 'INSERT' then
    raise exception 'invalid_auth_trigger_context';
  end if;
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.subscriptions (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function zipnote_private.bootstrap_auth_user() from public, anon, authenticated;
create trigger zipnote_auth_user_created after insert on auth.users
  for each row execute function zipnote_private.bootstrap_auth_user();

-- Backfill an existing account without changing any current profile or plan.
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;
insert into public.subscriptions (user_id) select id from auth.users on conflict (user_id) do nothing;

comment on schema zipnote_private is 'Zipnote internal trigger functions. Never expose through the Data API.';
comment on column public.complexes.is_sample is 'True only for explicitly fictional demonstration data.';
comment on column public.events.first_seen_at is 'First observed by Zipnote, not the source reporting or contract date.';
comment on column public.reports.user_id is 'Required for private reports; always NULL for intentionally public reports.';
comment on table public.subscriptions is 'Entitlements are server-owned. Billing and paid checkout are not enabled by this migration.';
comment on table public.ingest_runs is 'Operational diagnostics. Accessible only to trusted server/database roles.';
