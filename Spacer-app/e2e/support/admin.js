// Service-role access to the LOCAL test database, for arranging and checking
// test data. It bypasses row level security: use it to set things up, and
// drive the behaviour under test through the browser.

import { createClient } from "@supabase/supabase-js"
import { readStack } from "./stack.js"

let client = null

export function adminClient() {
  if (client) return client
  const { apiUrl, serviceRoleKey } = readStack()
  client = createClient(apiUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return client
}

// Throws with the table/RPC name so a failed arrange step says what broke
export function must(result, what) {
  if (result.error) throw new Error(`${what}: ${result.error.message}`)
  return result.data
}

// Creates a confirmed account; the on_auth_user_created trigger adds its profile row
export async function createConfirmedUser({ email, password, name }) {
  const data = must(await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  }), `create user ${email}`)
  return data.user
}

export async function findProfileByEmail(email) {
  return must(await adminClient()
    .from("users")
    .select("id, email, organization_id")
    .eq("email", email.toLowerCase())
    .maybeSingle(), `read profile ${email}`)
}

// A unique address per call, so tests that create accounts never collide
export function uniqueEmail(label) {
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  return `e2e-${label}-${stamp}@example.com`
}
