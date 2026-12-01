import { test, expect, signIn } from "../../support/test.js"
import { createConfirmedUser, uniqueEmail } from "../../support/admin.js"
import { waitForEmail, verifyLink } from "../../support/mail.js"
import { PASSWORD } from "../../support/world.js"

const NEW_PASSWORD = "Brand-New-Pass-2@"

test("forgot password: the emailed link sets a new password that works", async ({ page }) => {
  const email = uniqueEmail("reset")
  await createConfirmedUser({ email, password: PASSWORD, name: "Rita Reset" })

  await page.goto("/forgot-password")
  await page.getByPlaceholder("Email address").fill(email)
  await page.getByRole("button", { name: "Send Reset Link" }).click()
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible()

  const message = await waitForEmail(email, { subject: /reset/i })
  await page.goto(verifyLink(message))

  await expect(page.getByRole("heading", { name: "Set New Password" })).toBeVisible()
  await page.getByPlaceholder("New password").fill(NEW_PASSWORD)
  await page.getByPlaceholder("Confirm new password").fill(NEW_PASSWORD)
  await page.getByRole("button", { name: "Save New Password" }).click()
  await expect(page.getByRole("heading", { name: "Password Updated!" })).toBeVisible()

  // The old password no longer works; the new one does
  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
  await signIn(page, { email, password: PASSWORD })
  await expect(page.getByText("Your email doesn't exist in our system", { exact: false })).toBeVisible()
  await signIn(page, { email, password: NEW_PASSWORD })
  await expect(page.getByRole("heading", { name: "Welcome to Spacer" })).toBeVisible()
})

test("a broken reset link says so instead of showing the form", async ({ page }) => {
  await page.goto("/reset-password")

  await expect(page.getByRole("heading", { name: "Invalid or Expired Link" })).toBeVisible()
})
