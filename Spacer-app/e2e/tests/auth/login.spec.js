import { test, expect, signIn, signedInAs } from "../../support/test.js"
import { ORG_NAME, PEOPLE } from "../../support/world.js"

test.describe("sign in", () => {
  test("a wrong password is refused with a clear message", async ({ page }) => {
    await signIn(page, { email: PEOPLE.member.email, password: "Wrong-Password-1!" })

    await expect(page.getByText("Your email doesn't exist in our system", { exact: false })).toBeVisible()
    await expect(page).toHaveURL(/\/login$/)
  })

  test("a member lands on My Space", async ({ page }) => {
    await signIn(page, PEOPLE.member)

    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByText("My Space").first()).toBeVisible()
  })

  test("the Owner lands on the organization overview", async ({ page }) => {
    await signIn(page, PEOPLE.owner)

    await expect(page.getByRole("heading", { level: 1, name: ORG_NAME })).toBeVisible()
  })

  test("pages inside the app send signed-out visitors to sign in", async ({ page }) => {
    await page.goto("/tasks")

    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole("heading", { name: "Welcome Back" })).toBeVisible()
  })
})

test.describe("sign out", () => {
  signedInAs("member")

  test("Log out returns to the sign-in page and ends the session", async ({ page }) => {
    await page.goto("/")
    await page.getByRole("button", { name: new RegExp(PEOPLE.member.name) }).click()
    await page.getByRole("button", { name: /Log out/ }).click()

    await expect(page).toHaveURL(/\/login$/)
    await page.goto("/tasks")
    await expect(page).toHaveURL(/\/login$/)
  })
})
