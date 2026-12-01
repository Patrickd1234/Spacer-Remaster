// Starts, resets and stops the local Supabase stack the end-to-end tests run against.
// Always LOCAL: it never passes --remote, and refuses to run if the test
// workdir has been linked to a hosted project.
//
//   npm run e2e:up      build migrations/functions, start the stack (first run downloads images)
//   npm run e2e:reset   rebuild the test database from scratch (wipes test data)
//   npm run e2e:down    stop the stack
//
// Needs Docker Desktop running, and the baseline from `npm run e2e:baseline`.

import { spawnSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from "node:fs"
import { join } from "node:path"
import {
  APP_DIR, STACK_WORKDIR, STACK_SUPABASE_DIR, STACK_MIGRATIONS_DIR, STACK_FUNCTIONS_DIR, STACK_INFO_FILE,
  BASELINE_SCHEMA_FILE, BASELINE_EXTRAS_FILE, BASELINE_VERSIONS_FILE, APP_MIGRATIONS_DIR, APP_FUNCTIONS_DIR,
} from "./paths.mjs"

const MIGRATION_FILE = /^(\d{14})_.+\.sql$/

function supabase(args, { capture = false } = {}) {
  const command = `npx supabase ${args} --workdir "${STACK_WORKDIR}"`
  const result = spawnSync(command, {
    cwd: APP_DIR,
    encoding: "utf8",
    shell: true,
    stdio: capture ? "pipe" : "inherit",
  })
  if (result.status !== 0) {
    const output = capture ? `\n${result.stdout}\n${result.stderr}` : ""
    throw new Error(`\`supabase ${args}\` failed (exit ${result.status})${output}`)
  }
  return result.stdout
}

function assertLocalOnly() {
  if (existsSync(join(STACK_SUPABASE_DIR, ".temp", "project-ref"))) {
    throw new Error("e2e/stack is linked to a hosted project. Delete e2e/stack/supabase/.temp: the test stack must stay local.")
  }
}

function assertBaseline() {
  const missing = [BASELINE_SCHEMA_FILE, BASELINE_EXTRAS_FILE, BASELINE_VERSIONS_FILE].filter((f) => !existsSync(f))
  if (missing.length > 0) {
    throw new Error(`Missing ${missing.join(", ")}.\nRun \`npm run e2e:baseline\` first (reads the live schema; needs Docker).`)
  }
}

// migrations/ = live schema + extras + the repo migrations live hasn't applied yet
function syncMigrations() {
  const applied = new Set(readFileSync(BASELINE_VERSIONS_FILE, "utf8").split(/\r?\n/).map((v) => v.trim()).filter(Boolean))
  rmSync(STACK_MIGRATIONS_DIR, { recursive: true, force: true })
  mkdirSync(STACK_MIGRATIONS_DIR, { recursive: true })
  copyFileSync(BASELINE_SCHEMA_FILE, join(STACK_MIGRATIONS_DIR, "00000000000000_live_schema.sql"))
  copyFileSync(BASELINE_EXTRAS_FILE, join(STACK_MIGRATIONS_DIR, "00000000000001_live_extras.sql"))

  const pending = readdirSync(APP_MIGRATIONS_DIR)
    .filter((name) => MIGRATION_FILE.test(name) && !applied.has(name.match(MIGRATION_FILE)[1]))
    .sort()
  for (const name of pending) copyFileSync(join(APP_MIGRATIONS_DIR, name), join(STACK_MIGRATIONS_DIR, name))
  console.log(pending.length > 0
    ? `Migrations not on live yet, applied on top of the live schema:\n  ${pending.join("\n  ")}`
    : "No repo migrations beyond what live has.")
}

// functions/ = a copy of supabase/functions, without any local secrets file.
// Copied over in place, not deleted first: the running edge runtime has the
// folder mounted, and a deleted mount source on Windows leaves it empty.
function syncFunctions() {
  cpSync(APP_FUNCTIONS_DIR, STACK_FUNCTIONS_DIR, {
    recursive: true,
    force: true,
    filter: (source) => !/[\\/]\.env[^\\/]*$/.test(source),
  })
}

function parseEnvOutput(text) {
  const values = {}
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Z_]+)="?([^"]*)"?$/)
    if (match) values[match[1]] = match[2]
  }
  return values
}

// What Playwright needs to reach the stack, read from `supabase status`
function writeStackInfo() {
  const env = parseEnvOutput(supabase("status -o env", { capture: true }))
  const info = {
    apiUrl: env.API_URL,
    anonKey: env.ANON_KEY || env.PUBLISHABLE_KEY,
    serviceRoleKey: env.SERVICE_ROLE_KEY || env.SECRET_KEY,
    mailUrl: env.MAILPIT_URL || env.INBUCKET_URL,
  }
  const missing = Object.entries(info).filter(([, value]) => !value).map(([key]) => key)
  if (missing.length > 0) throw new Error(`\`supabase status\` didn't report ${missing.join(", ")}`)
  writeFileSync(STACK_INFO_FILE, JSON.stringify(info, null, 2) + "\n")
  console.log(`Test stack: ${info.apiUrl} (mail: ${info.mailUrl})`)
}

const COMMANDS = {
  up() {
    assertBaseline()
    syncMigrations()
    syncFunctions()
    supabase("start")
    writeStackInfo()
  },
  reset() {
    assertBaseline()
    syncMigrations()
    syncFunctions()
    supabase("db reset --no-seed")
    writeStackInfo()
  },
  down() {
    supabase("stop")
    rmSync(STACK_INFO_FILE, { force: true })
  },
  status() {
    writeStackInfo()
  },
}

function main() {
  const name = process.argv[2]
  const command = COMMANDS[name]
  if (!command) {
    console.error(`Usage: node e2e/scripts/stack.mjs <${Object.keys(COMMANDS).join("|")}>`)
    process.exit(1)
  }
  assertLocalOnly()
  try {
    command()
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}

main()
