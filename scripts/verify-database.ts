import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

// This uses real PostgreSQL via PGlite with a minimal Supabase Auth bootstrap.
// It verifies SQL/RLS locally; it does not claim a hosted Auth/REST integration.
async function main() {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;
      create role service_role nologin bypassrls;
      create schema auth;
      create table auth.users (
        id uuid primary key, email text, role text, aud text,
        raw_app_meta_data jsonb not null default '{}',
        raw_user_meta_data jsonb not null default '{}',
        created_at timestamptz default now(), updated_at timestamptz default now()
      );
      create function auth.uid() returns uuid language sql stable as $$
        select coalesce(
          nullif(current_setting('request.jwt.claim.sub', true), ''),
          nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
        )::uuid
      $$;
      grant usage on schema auth to anon, authenticated, service_role;
      grant execute on function auth.uid() to anon, authenticated, service_role;
    `);

    const folder = join(process.cwd(), "supabase", "migrations");
    const migrations = (await readdir(folder)).filter((name) => name.endsWith(".sql")).sort();
    assert.ok(migrations.length > 0, "At least one migration is required");
    for (const name of migrations) {
      await db.exec(await readFile(join(folder, name), "utf8"));
      console.log(`PASS migration ${name}`);
    }

    const tables = await db.query<{ tablename: string; rowsecurity: boolean }>(
      "select tablename, rowsecurity from pg_tables where schemaname='public' order by tablename",
    );
    assert.equal(tables.rows.length, 10);
    assert.ok(tables.rows.every((table) => table.rowsecurity), "All public tables must enable RLS");
    console.log("PASS explicit RLS on all 10 application tables");

    await db.exec(await readFile(join(process.cwd(), "supabase", "tests", "rls.sql"), "utf8"));
    const remaining = await db.query<{ count: number }>("select count(*)::int as count from auth.users");
    assert.equal(remaining.rows[0].count, 0, "RLS fixtures must roll back");
    console.log("PASS anonymous/private report isolation, cross-user access, free entitlement, watchlist cap, feedback authorization and rollback");

    const seeded = await readFile(join(process.cwd(), "supabase", "seed.sql"), "utf8");
    await db.exec(seeded);
    await db.exec(seeded);
    for (const table of ["complexes", "events", "reports"] as const) {
      const result = await db.query<{ count: number }>(`select count(*)::int as count from public.${table} where not is_sample`);
      assert.equal(result.rows[0].count, 0, `Local ${table} seed must contain no real-looking fixtures`);
    }
    console.log("PASS idempotent local seed with explicitly fictional data only");
  } finally {
    await db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Database verification failed");
  process.exitCode = 1;
});
