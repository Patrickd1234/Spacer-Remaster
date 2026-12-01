// Every spec imports `test` and `expect` from here instead of @playwright/test.
// Adds a safety net (requests to any hosted Supabase project fail) and helpers.

import { test as base, expect } from "@playwright/test"
import { adminClient } from "./admin.js"
import { PASSWORD, PEOPLE, authFile } from "./world.js"

const HOSTED_SUPABASE = /^https?:\/\/[^/]*\.supabase\.(co|in)\//

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(HOSTED_SUPABASE, (route) => route.abort("blockedbyclient"))
    await use(context)
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures take their dependencies as the first argument
  admin: async ({}, use) => {
    await use(adminClient())
  },
})

export { expect }

// Sign in through the login page, the way a person does
export async function signIn(page, { email, password = PASSWORD }) {
  await page.goto("/login")
  await page.getByPlaceholder("Email address").fill(email)
  await page.getByPlaceholder("Password").fill(password)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
}

// Use inside a describe: run its tests signed in as one of the seeded people
export function signedInAs(person) {
  if (!PEOPLE[person]) throw new Error(`Unknown person "${person}". Pick one of: ${Object.keys(PEOPLE).join(", ")}`)
  test.use({ storageState: authFile(person) })
}
