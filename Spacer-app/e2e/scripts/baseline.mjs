// Refreshes the schema the end-to-end test database starts from.
//
// The repo's migrations can't build a database from nothing: the first five
// (the original MVP schema) were never committed, and some later ones check
// live-only data. So the test stack starts from a copy of the LIVE schema and
// then applies only the repo migrations live doesn't have yet.
//
// Everything here READS the live project; nothing is written to it.
//   1. live_schema.sql      `supabase db dump --remote` (schema only, no data; needs Docker)
//   2. live_extras.sql      what that dump leaves out: triggers on auth.users,
//                           storage buckets and policies, realtime tables, and the
//                           RBAC role/permission rows (reference data, no people)
//   3. applied_versions.txt the migration versions live has applied
//
// Usage: npm run e2e:baseline            all three
//        npm run e2e:baseline -- --extras-only   2 and 3 (no Docker needed)

import { spawnSync } from "node:child_process"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  APP_DIR, BASELINE_DIR, BASELINE_SCHEMA_FILE, BASELINE_EXTRAS_FILE, BASELINE_VERSIONS_FILE,
} from "./paths.mjs"

const PROJECT_REF = JSON.parse(readFileSync(join(APP_DIR, "supabase", ".temp", "linked-project.json"), "utf8")).ref

// Reference tables whose rows the app needs to work (no personal data), parents first
const REFERENCE_TABLES = ["rbac_roles", "rbac_permissions", "rbac_role_permissions"]

const EXTRA_SECTIONS = [
  ["Triggers on auth and storage tables that call public functions", `
    select regexp_replace(pg_get_triggerdef(t.oid), '^CREATE TRIGGER', 'CREATE OR REPLACE TRIGGER') || ';' as ddl
    from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_proc p on p.oid = t.tgfoid
    join pg_namespace pn on pn.oid = p.pronamespace
    where n.nspname in ('auth', 'storage') and not t.tgisinternal and pn.nspname = 'public'
    order by n.nspname, c.relname, t.tgname`],

  ["Storage buckets", `
    select format('insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values (%L, %L, %s, %s, %L) on conflict (id) do nothing;',
      id, name, public, coalesce(file_size_limit::text, 'null'), allowed_mime_types) as ddl
    from storage.buckets order by id`],

  ["Storage policies", `
    select format(E'drop policy if exists %I on storage.%I;\\ncreate policy %I on storage.%I as %s for %s to %s%s%s;',
      policyname, tablename, policyname, tablename, lower(permissive), lower(cmd), array_to_string(roles, ', '),
      coalesce(E'\\n  using (' || qual || ')', ''),
      coalesce(E'\\n  with check (' || with_check || ')', '')) as ddl
    from pg_policies
    where schemaname = 'storage'
    order by tablename, policyname`],

  ["Realtime publication (in case the dump left a table out)", `
    select format(E'do $$ begin alter publication supabase_realtime add table %I.%I; exception when duplicate_object then null; end $$;',
      schemaname, tablename) as ddl
    from pg_publication_tables where pubname = 'supabase_realtime'
    order by schemaname, tablename`],

  ["Reference data", REFERENCE_TABLES.map((table) => `
    select format('insert into public.%I select * from json_populate_recordset(null::public.%I, %L) on conflict do nothing;',
      '${table}', '${table}', coalesce((select json_agg(t) from public.${table} t), '[]'::json)) as ddl`).join(" union all ")],
]

const VERSIONS_SQL = "select version as ddl from supabase_migrations.schema_migrations order by version"

const MAX_ATTEMPTS = 3
const RETRY_DELAY_MS = 3000

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function run(command) {
  // One command string: npx needs a shell on Windows
  return spawnSync(command, { cwd: APP_DIR, encoding: "utf8", shell: true, maxBuffer: 64 * 1024 * 1024 })
}

// Runs one read-only query on live; every row has a single `ddl` text column
function liveQuery(sql, workDir) {
  const file = join(workDir, "query.sql")
  writeFileSync(file, sql)
  for (let attempt = 1; ; attempt++) {
    const result = run(`npx supabase db query --remote=${PROJECT_REF} --read-only -f "${file}"`)
    const jsonStart = result.stdout.indexOf("{")
    if (result.status === 0 && jsonStart >= 0) {
      return JSON.parse(result.stdout.slice(jsonStart)).rows.map((row) => row.ddl)
    }
    if (attempt >= MAX_ATTEMPTS) {
      throw new Error(`supabase db query failed (exit ${result.status}):\n${result.stdout}\n${result.stderr}`)
    }
    sleepSync(RETRY_DELAY_MS * attempt)
  }
}

function dumpSchema() {
  console.log("  Live schema (supabase db dump --remote)...")
  const result = run(`npx supabase db dump --remote=${PROJECT_REF} -f "${BASELINE_SCHEMA_FILE}"`)
  if (result.status !== 0 || !existsSync(BASELINE_SCHEMA_FILE)) {
    const hint = /docker/i.test(result.stderr + result.stdout)
      ? "\nIs Docker Desktop running? `supabase db dump` runs pg_dump in a container."
      : ""
    throw new Error(`supabase db dump failed (exit ${result.status}):\n${result.stderr}${hint}`)
  }
  console.log(`  Wrote ${BASELINE_SCHEMA_FILE}`)
}

function writeExtras(workDir) {
  const parts = [
    "-- What `supabase db dump` leaves out of live_schema.sql, read from the live project",
    "-- by e2e/scripts/baseline.mjs. Applied to the local TEST database only.",
  ]
  for (const [title, sql] of EXTRA_SECTIONS) {
    process.stdout.write(`  ${title}... `)
    const rows = liveQuery(sql, workDir)
    console.log(rows.length)
    parts.push("", `-- ${"=".repeat(70)}`, `-- ${title}`, `-- ${"=".repeat(70)}`, "", rows.join("\n\n"))
  }
  writeFileSync(BASELINE_EXTRAS_FILE, parts.join("\n") + "\n")
  console.log(`  Wrote ${BASELINE_EXTRAS_FILE}`)
}

function writeVersions(workDir) {
  process.stdout.write("  Applied migration versions... ")
  const versions = liveQuery(VERSIONS_SQL, workDir)
  console.log(versions.length)
  writeFileSync(BASELINE_VERSIONS_FILE, versions.join("\n") + "\n")
}

function main() {
  const extrasOnly = process.argv.includes("--extras-only")
  mkdirSync(BASELINE_DIR, { recursive: true })
  const workDir = mkdtempSync(join(tmpdir(), "spacer-e2e-baseline-"))
  try {
    console.log(`Reading the live project ${PROJECT_REF} (read-only)`)
    if (!extrasOnly) dumpSchema()
    writeExtras(workDir)
    writeVersions(workDir)
    console.log("Done. Run `npm run e2e:reset` to rebuild the test database from it.")
  } finally {
    rmSync(workDir, { recursive: true, force: true })
  }
}

main()
