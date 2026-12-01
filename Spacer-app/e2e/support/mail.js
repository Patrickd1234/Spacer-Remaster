// Reads the auth emails the local stack caught (Mailpit), so tests can follow
// confirmation and password-reset links like a person would.

import { readStack } from "./stack.js"

const POLL_INTERVAL_MS = 500
const DEFAULT_TIMEOUT_MS = 15_000

async function mailApi(path) {
  const { mailUrl } = readStack()
  const response = await fetch(`${mailUrl.replace(/\/$/, "")}/api/v1/${path}`)
  if (!response.ok) throw new Error(`Mailpit ${path}: HTTP ${response.status}`)
  return response.json()
}

/**
 * Waits for the newest email to `to` whose subject matches, and returns it.
 * @param {string} to
 * @param {{ subject?: RegExp, timeoutMs?: number }} [options]
 */
export async function waitForEmail(to, { subject = /./, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const { messages = [] } = await mailApi(`search?query=${encodeURIComponent(`to:"${to}"`)}`)
    const match = messages.find((message) => subject.test(message.Subject ?? ""))
    if (match) return mailApi(`message/${match.ID}`)
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
  }
  throw new Error(`No email to ${to} matching ${subject} within ${timeoutMs} ms`)
}

// The first link in the email that goes through Supabase's verify endpoint
export function verifyLink(message) {
  const body = message.HTML || message.Text || ""
  const links = [...body.matchAll(/https?:\/\/[^\s"'<>]+/g)].map((m) => m[0].replaceAll("&amp;", "&"))
  const link = links.find((href) => href.includes("/auth/v1/verify"))
  if (!link) throw new Error(`No verify link in email "${message.Subject}"`)
  return link
}
