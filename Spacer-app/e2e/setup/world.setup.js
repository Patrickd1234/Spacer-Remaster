// Runs before every other project: makes sure the test world exists, then
// signs each seeded person in once and saves the browser state, so specs
// start signed in without going through the login page again.

import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import { test, expect, signIn } from "../support/test.js"
import { ensureWorld, PEOPLE, ROLES, authFile } from "../support/world.js"

test("test world exists", async () => {
  const world = await ensureWorld()
  expect(world.organizationId).toBeTruthy()
  expect(Object.values(world.departmentIds).every(Boolean)).toBe(true)
})

for (const person of ROLES) {
  test(`sign in as ${person}`, async ({ page }) => {
    await signIn(page, PEOPLE[person])
    await expect(page.getByRole("button", { name: /Notifications/ })).toBeVisible()
    // Set by the login page for the next visit only; saved state shouldn't replay it
    await page.evaluate(() => localStorage.removeItem("autoOpenNotificationsAfterLogin"))
    mkdirSync(dirname(authFile(person)), { recursive: true })
    await page.context().storageState({ path: authFile(person) })
  })
}
