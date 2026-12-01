// Where the end-to-end test stack lives. Shared by the stack scripts and Playwright.

import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

export const APP_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "..")
export const E2E_DIR = join(APP_DIR, "e2e")

// Supabase CLI workdir of the test stack (passed as --workdir)
export const STACK_WORKDIR = join(E2E_DIR, "stack")
export const STACK_SUPABASE_DIR = join(STACK_WORKDIR, "supabase")

// Committed: the live schema the test database starts from
export const BASELINE_DIR = join(STACK_SUPABASE_DIR, "baseline")
export const BASELINE_SCHEMA_FILE = join(BASELINE_DIR, "live_schema.sql")
export const BASELINE_EXTRAS_FILE = join(BASELINE_DIR, "live_extras.sql")
export const BASELINE_VERSIONS_FILE = join(BASELINE_DIR, "applied_versions.txt")

// Generated on every `npm run e2e:up` (gitignored)
export const STACK_MIGRATIONS_DIR = join(STACK_SUPABASE_DIR, "migrations")
export const STACK_FUNCTIONS_DIR = join(STACK_SUPABASE_DIR, "functions")
export const STACK_INFO_FILE = join(E2E_DIR, ".stack.json")

// The app's own Supabase folder (linked to the live project)
export const APP_SUPABASE_DIR = join(APP_DIR, "supabase")
export const APP_MIGRATIONS_DIR = join(APP_SUPABASE_DIR, "migrations")
export const APP_FUNCTIONS_DIR = join(APP_SUPABASE_DIR, "functions")
