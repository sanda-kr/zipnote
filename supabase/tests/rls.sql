-- Integration checks for a disposable local Supabase database.
-- Run with psql -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql <local-db-url>.
-- No pgTAP extension is required. Every fixture is rolled back.
begin;

insert into auth.users (id, email, role, aud, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('10000000-0000-4000-8000-000000000001', 'rls-a@example.invalid', 'authenticated', 'authenticated', '{}', '{"plan":"premium","role":"admin"}', now(), now()),
  ('10000000-0000-4000-8000-000000000002', 'rls-b@example.invalid', 'authenticated', 'authenticated', '{}', '{}', now(), now());

insert into public.regions (code, name) values ('99999', '테스트 전용 지역');
insert into public.complexes (id, region_code, name, address, is_sample)
select ('20000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  '99999', '가상 테스트 단지 ' || n, '실재하지 않는 주소', true
from generate_series(1, 11) n;

insert into public.reports (id, user_id, title, slug, summary, body, published_at, status, audience, is_sample)
values
  ('30000000-0000-4000-8000-000000000001', null, '공개 테스트', 'rls-public-fixture', '테스트', '{}', now() - interval '1 minute', 'published', 'public', true),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'A 전용', 'rls-private-a-fixture', '테스트', '{}', now() - interval '1 minute', 'published', 'private', true),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'B 전용', 'rls-private-b-fixture', '테스트', '{}', now() - interval '1 minute', 'published', 'private', true),
  ('30000000-0000-4000-8000-000000000004', null, '발행 전', 'rls-draft-fixture', '테스트', '{}', null, 'draft', 'public', true),
  ('30000000-0000-4000-8000-000000000005', null, '예약 발행', 'rls-future-fixture', '테스트', '{}', now() + interval '1 day', 'published', 'public', true);

set local role anon;
do $$
begin
  if (select count(*) from public.reports where slug like 'rls-%-fixture') <> 1 then
    raise exception 'Anonymous report policy leaked a private, draft, or future report';
  end if;
  begin
    perform 1 from public.profiles;
    raise exception 'Anonymous users unexpectedly have profile table access';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

do $$
begin
  if (select count(*) from public.profiles) <> 1 then
    raise exception 'A cannot read exactly its own profile';
  end if;
  if not exists (select 1 from public.subscriptions where plan = 'free' and status = 'free') then
    raise exception 'Untrusted user metadata changed the initial subscription';
  end if;
  if (select count(*) from public.reports where slug like 'rls-%-fixture') <> 2 then
    raise exception 'A report visibility must be public plus own published private';
  end if;
  begin
    update public.subscriptions set plan = 'premium';
    raise exception 'A can self-upgrade its subscription';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set id = '10000000-0000-4000-8000-000000000002';
    raise exception 'A can change profile ownership';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.watchlist_items (user_id, complex_id)
    values ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001');
    raise exception 'A can insert a watchlist row owned by B';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.report_feedback (user_id, report_id, helpful)
    values ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', true);
    raise exception 'A can give feedback on a private report belonging to B';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.ingest_runs;
    raise exception 'An authenticated customer can read ingestion diagnostics';
  exception when insufficient_privilege then null;
  end;
end $$;

insert into public.watchlist_items (user_id, complex_id)
select '10000000-0000-4000-8000-000000000001',
  ('20000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
from generate_series(1, 10) n;

update public.watchlist_items set kind = 'owned', note = '내가 저장한 메모'
where complex_id = '20000000-0000-4000-8000-000000000001';

do $$
begin
  if (select count(*) from public.watchlist_items) <> 10 then
    raise exception 'Watchlist CRUD did not retain 10 own records';
  end if;
  begin
    insert into public.watchlist_items (user_id, complex_id)
    values ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000011');
    raise exception 'The database did not enforce the free beta watchlist cap';
  exception when check_violation then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);

do $$
begin
  if (select count(*) from public.watchlist_items) <> 0 then
    raise exception 'B can read A watchlist records';
  end if;
  if (select count(*) from public.reports where slug like 'rls-%-fixture') <> 2 then
    raise exception 'B report visibility must be public plus own published private';
  end if;
  delete from public.watchlist_items where user_id = '10000000-0000-4000-8000-000000000001';
end $$;

reset role;
do $$
begin
  if (select count(*) from public.watchlist_items where user_id = '10000000-0000-4000-8000-000000000001') <> 10 then
    raise exception 'B was able to delete A watchlist';
  end if;
end $$;

rollback;
