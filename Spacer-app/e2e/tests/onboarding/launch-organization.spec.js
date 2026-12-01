import { test, expect, signIn, signedInAs } from "../../support/test.js"
import { createConfirmedUser, findProfileByEmail, must, uniqueEmail } from "../../support/admin.js"
import { PASSWORD } from "../../support/world.js"

test("a new account launches its organization from Welcome", async ({ page, admin }) => {
  const email = uniqueEmail("founder")
  const orgName = `Launch Co ${Date.now()}`
  await createConfirmedUser({ email, password: PASSWORD, name: "Fay Founder" })

  await signIn(page, { email })
  await expect(page.getByRole("heading", { name: "Welcome to Spacer" })).toBeVisible()

  await page.getByRole("button", { name: /Create an organization/ }).click()
  await expect(page.getByRole("heading", { name: "Create Your Organization" })).toBeVisible()
  await page.getByLabel(/Organization \/ Company Name/).fill(orgName)
  await page.getByLabel(/First Team Space Name/).fill("Operations")
  await page.getByRole("button", { name: "Launch Organization" }).click()

  await expect(page).toHaveURL(/\/onboarding$/)

  const profile = await findProfileByEmail(email)
  expect(profile.organization_id).toBeTruthy()
  const org = must(await admin.from("organizations").select("name").eq("id", profile.organization_id).single(), "read organization")
  expect(org.name).toBe(orgName)
  const departments = must(await admin.from("team_spaces").select("name").eq("organization_id", profile.organization_id), "read departments")
  expect(departments.map((d) => d.name)).toEqual(["Operations"])
})

test.describe("already in an organization", () => {
  signedInAs("member")

  test("Welcome and Launch send them back home", async ({ page }) => {
    await page.goto("/launch")
    await expect(page).toHaveURL(/\/$/)
    await page.goto("/welcome")
    await expect(page).toHaveURL(/\/$/)
  })
})
