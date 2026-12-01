// What the header's Create menu offers each role (src/partials/CreateMenu.jsx).
// The database enforces access; this checks the app only offers what's allowed.

import { test, expect, signedInAs } from "../../support/test.js"

const ALL_ITEMS = ["Create a Task", "Create Department", "Create a Project", "Schedule meeting", "Invite Member"]

const EXPECTED = {
  owner:     ALL_ITEMS,
  orgAdmin:  ALL_ITEMS,
  deptAdmin: ["Create a Task", "Create a Project", "Schedule meeting"],
  teamLead:  ["Create a Task", "Create a Project", "Schedule meeting"],
  member:    ["Create a Task", "Schedule meeting"],
  viewer:    ["Create a Task", "Schedule meeting"],
}

for (const [person, expected] of Object.entries(EXPECTED)) {
  test.describe(`${person}`, () => {
    signedInAs(person)

    test(`Create menu offers: ${expected.join(", ")}`, async ({ page }) => {
      await page.goto("/")
      await page.getByRole("button", { name: "Create", exact: true }).click()

      const items = page.getByRole("menu").getByRole("menuitem")
      // Each item's name starts with its icon's ligature text; compare the labels
      await expect(items).toHaveCount(expected.length)
      for (const label of expected) {
        await expect(items.filter({ hasText: label })).toHaveCount(1)
      }
    })
  })
}
