import { test, expect, signIn } from "../../support/test.js"
import { uniqueEmail } from "../../support/admin.js"
import { waitForEmail, verifyLink } from "../../support/mail.js"
import { PASSWORD } from "../../support/world.js"

async function fillSignup(page, { name, email, password }) {
  await page.goto("/signup")
  await page.getByPlaceholder("Full Name").fill(name)
  await page.getByPlaceholder("Email address").fill(email)
  await page.getByPlaceholder("Password").fill(password)
  await page.locator("#terms").check()
  await page.getByRole("button", { name: "Create Account" }).click()
}

test.describe("sign up", () => {
  test("a new account confirms its email, then lands on Welcome", async ({ page }) => {
    const email = uniqueEmail("signup")
    await fillSignup(page, { name: "Sam Signup", email, password: PASSWORD })

    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible()
    await expect(page.getByText(email)).toBeVisible()

    const message = await waitForEmail(email, { subject: /confirm/i })
    await page.goto(verifyLink(message))

    await expect(page.getByRole("heading", { name: "Welcome to Spacer" })).toBeVisible()
  })

  test("signing in before confirming asks to confirm first", async ({ page }) => {
    const email = uniqueEmail("unconfirmed")
    await fillSignup(page, { name: "Una Confirmed", email, password: PASSWORD })
    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible()

    await signIn(page, { email })

    await expect(page.getByText("Please confirm your email before signing in.", { exact: false })).toBeVisible()
    await expect(page.getByRole("button", { name: "Resend confirmation email" })).toBeVisible()
  })

  test("a weak password is refused before anything is sent", async ({ page }) => {
    await fillSignup(page, { name: "Wes Weak", email: uniqueEmail("weak"), password: "short" })

    await expect(page.getByText("Password must be at least 8 characters.")).toBeVisible()
    await expect(page).toHaveURL(/\/signup$/)
  })
})
