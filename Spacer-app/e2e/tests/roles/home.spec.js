// Organization roles see the organization overview at home; department roles see My Space

import { test, expect, signedInAs } from "../../support/test.js"
import { ORG_NAME } from "../../support/world.js"

for (const person of ["owner", "orgAdmin"]) {
  test.describe(person, () => {
    signedInAs(person)

    test("home is the organization overview", async ({ page }) => {
      await page.goto("/")
      await expect(page.getByRole("heading", { level: 1, name: ORG_NAME })).toBeVisible()
      await expect(page.getByText("Organization's overview and activity.")).toBeVisible()
    })
  })
}

for (const person of ["deptAdmin", "teamLead", "member", "viewer"]) {
  test.describe(person, () => {
    signedInAs(person)

    test("home is My Space, without the organization overview", async ({ page }) => {
      await page.goto("/")
      await expect(page.getByText("My Space").first()).toBeVisible()
      await expect(page.getByText("Organization's overview and activity.")).toHaveCount(0)
    })
  })
}
