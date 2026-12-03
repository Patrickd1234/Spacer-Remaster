// Regression test for floating Messages panel (MessageHubWindow) across mobile,
// tablet, and desktop viewports (portrait & landscape).
// Runs strictly against local mocked Supabase responses — NEVER touches live Supabase.

import { test, expect } from "@playwright/test"
import { mkdirSync } from "node:fs"
import { join } from "node:path"

const SHOT_DIR = process.env.MESSAGES_SHOT_DIR || ""

const MOCK_USER_ID = "11111111-1111-4111-8111-111111111111"
const MOCK_ORG_ID = "22222222-2222-4222-8222-222222222222"
const MOCK_DEPT_ID = "33333333-3333-4333-8333-333333333333"
const MOCK_PEER_ID = "44444444-4444-4444-8444-444444444444"

const MOCK_SESSION = {
  access_token: "mock-local-jwt-token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "mock-refresh-token",
  user: {
    id: MOCK_USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email: "qa-mobile@example.local",
    user_metadata: { full_name: "Maya Tester" },
    app_metadata: { provider: "email" },
  },
}

async function mockSupabaseLocally(page) {
  // Seed localStorage auth session for any sb-*-auth-token key
  await page.addInitScript((session) => {
    // Derive project ref from Vite env or match Supabase client storage key
    const origGetItem = Storage.prototype.getItem
    Storage.prototype.getItem = function (key) {
      if (typeof key === "string" && /^sb-.*-auth-token$/.test(key)) {
        return JSON.stringify(session)
      }
      return origGetItem.call(this, key)
    }
  }, MOCK_SESSION)

  // Block ALL Supabase requests (local dummy port or any *.supabase.co) and serve mock data
  await page.route(/(127\.0\.0\.1:59999|\.supabase\.co)/, async (route) => {
    const url = route.request().url()
    const accept = route.request().headers()["accept"] || ""
    const isSingle = accept.includes("vnd.pgrst.object+json")

    const json = (body, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) })

    if (url.includes("/auth/v1/user")) return json(MOCK_SESSION.user)
    if (url.includes("/auth/v1/token")) return json(MOCK_SESSION)
    if (url.includes("/auth/v1/factors")) return json({ totp: [], phone: [], all: [] })

    if (url.includes("/rest/v1/rpc/mfa_satisfied")) return json(true)
    if (url.includes("/rest/v1/rpc/mfa_setup_required")) return json(false)
    if (url.includes("/rest/v1/rpc/has_password")) return json(true)
    if (url.includes("/rest/v1/rpc/my_permissions")) {
      return json([
        { team_space_id: MOCK_DEPT_ID, permission: "department.view" },
        { team_space_id: MOCK_DEPT_ID, permission: "project.view" },
        { team_space_id: MOCK_DEPT_ID, permission: "project.edit" },
      ])
    }
    if (url.includes("/rest/v1/users")) {
      const rows = [
        { id: MOCK_USER_ID, user_id: MOCK_USER_ID, organization_id: MOCK_ORG_ID, name: "Maya Tester", email: "qa-mobile@example.local", avatar_path: null },
        { id: MOCK_PEER_ID, user_id: MOCK_PEER_ID, organization_id: MOCK_ORG_ID, name: "Alexandria Verylongsurname-Departmentlead", email: "alex@example.local", avatar_path: null },
      ]
      if (url.includes(`id=eq.${MOCK_USER_ID}`)) {
        return json(isSingle ? rows[0] : [rows[0]])
      }
      if (url.includes(`id=eq.${MOCK_PEER_ID}`)) {
        return json(isSingle ? rows[1] : [rows[1]])
      }
      return json(isSingle ? rows[0] : rows)
    }
    if (url.includes("/rest/v1/organizations")) {
      const org = { id: MOCK_ORG_ID, name: "Circle Corp", logo_path: null, task_key_prefix: "CC" }
      return json(isSingle ? org : [org])
    }
    if (url.includes("/rest/v1/memberships")) {
      const rows = [
        { user_id: MOCK_USER_ID, team_space_id: MOCK_DEPT_ID, role: "member", users: { id: MOCK_USER_ID, name: "Maya Tester", email: "qa-mobile@example.local" } },
        { user_id: MOCK_PEER_ID, team_space_id: MOCK_DEPT_ID, role: "team_lead", users: { id: MOCK_PEER_ID, name: "Alexandria Verylongsurname-Departmentlead", email: "alex@example.local" } },
      ]
      if (url.includes(`user_id=eq.${MOCK_USER_ID}`)) {
        return json(isSingle ? rows[0] : [rows[0]])
      }
      return json(isSingle ? rows[0] : rows)
    }
    if (url.includes("/rest/v1/team_spaces")) {
      const dept = { id: MOCK_DEPT_ID, organization_id: MOCK_ORG_ID, name: "Corporate Comms / Marketing", description: "" }
      return json(isSingle ? dept : [dept])
    }
    if (url.includes("/rest/v1/direct_messages")) {
      return json([
        {
          id: "55555555-5555-4555-8555-555555555555",
          sender_id: MOCK_PEER_ID,
          receiver_id: MOCK_USER_ID,
          content: "Hey! Checking if the mobile inbox renders cleanly without clipping.",
          created_at: new Date().toISOString(),
        },
      ])
    }
    if (url.includes("/rest/v1/chat_channels")) {
      return json([{ id: "66666666-6666-4666-8666-666666666666", name: "BI", is_private: true, department_id: MOCK_DEPT_ID }])
    }
    if (url.includes("/rest/v1/messages")) {
      return json([
        {
          id: "77777777-7777-4777-8777-777777777777",
          channel_id: "66666666-6666-4666-8666-666666666666",
          sender_id: MOCK_PEER_ID,
          content: "HI GUYS",
          created_at: new Date().toISOString(),
          users: { name: "salvagameazal" },
        },
      ])
    }
    return json(isSingle ? null : [])
  })
}

const VIEWPORTS = [
  { name: "320x568-portrait", width: 320, height: 568 },
  { name: "568x320-landscape", width: 568, height: 320 },
  { name: "360x780-portrait", width: 360, height: 780 },
  { name: "780x360-landscape", width: 780, height: 360 },
  { name: "390x844-portrait", width: 390, height: 844 },
  { name: "844x390-landscape", width: 844, height: 390 },
  { name: "412x915-portrait", width: 412, height: 915 },
  { name: "915x412-landscape", width: 915, height: 412 },
  { name: "768x1024-portrait", width: 768, height: 1024 },
  { name: "1024x768-landscape", width: 1024, height: 768 },
  { name: "1280x800-desktop", width: 1280, height: 800 },
]

test.describe("Floating Messages panel responsive layout", () => {
  for (const vp of VIEWPORTS) {
    test(`stays inside viewport at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await mockSupabaseLocally(page)

      const baseUrl = process.env.MESSAGES_TEST_URL || "http://127.0.0.1:5175"
      await page.goto(`${baseUrl}/department`, { waitUntil: "domcontentloaded" })

      const launcher = page.getByTestId("messages-launcher")

      if (vp.width < 640) {
        // Below sm: floating bottom-right launcher is hidden so it never overlaps inline chat controls
        await expect(launcher).toBeHidden()

        // Verify Department Messages tab (GroupChat) is balanced in the middle with equal left/right margins
        await page.getByRole("tab", { name: /Messages/i }).click()
        const groupChat = page.getByTestId("group-chat-container")
        await expect(groupChat).toBeVisible({ timeout: 15000 })
        const gBox = await groupChat.boundingBox()
        expect(gBox).not.toBeNull()
        expect(gBox.x).toBeGreaterThanOrEqual(0)
        expect(gBox.x + gBox.width).toBeLessThanOrEqual(vp.width + 1)
        const leftGap = gBox.x
        const rightGap = vp.width - (gBox.x + gBox.width)
        expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(2)

        if (SHOT_DIR) {
          mkdirSync(SHOT_DIR, { recursive: true })
          await page.screenshot({ path: join(SHOT_DIR, `department-messages-${vp.name}.png`) })
        }

        // Open floating Messages sheet via custom event (same trigger as sidebar Messages)
        await page.evaluate(() => {
          window.dispatchEvent(new CustomEvent("open_coworker_chat", { detail: { user_id: "44444444-4444-4444-8444-444444444444", name: "Alexandria Verylongsurname-Departmentlead" } }))
        })
      } else {
        await expect(launcher).toBeVisible({ timeout: 15000 })
        const lBox = await launcher.boundingBox()
        expect(lBox).not.toBeNull()
        expect(lBox.width).toBeGreaterThanOrEqual(44)
        expect(lBox.height).toBeGreaterThanOrEqual(44)
        expect(lBox.x).toBeGreaterThanOrEqual(0)
        expect(lBox.y).toBeGreaterThanOrEqual(0)
        expect(lBox.x + lBox.width).toBeLessThanOrEqual(vp.width + 1)
        expect(lBox.y + lBox.height).toBeLessThanOrEqual(vp.height + 1)
        await launcher.click()
      }

      const panel = page.getByTestId("messages-panel")
      await expect(panel).toBeVisible({ timeout: 15000 })

      // 3. Bounding box strictly inside viewport
      const pBox = await panel.boundingBox()
      expect(pBox).not.toBeNull()
      expect(pBox.x).toBeGreaterThanOrEqual(-0.5)
      expect(pBox.y).toBeGreaterThanOrEqual(-0.5)
      expect(pBox.x + pBox.width).toBeLessThanOrEqual(vp.width + 1)
      expect(pBox.y + pBox.height).toBeLessThanOrEqual(vp.height + 1)

      if (vp.width < 640) {
        // Below sm: full-screen sheet + scroll lock
        expect(Math.round(pBox.x)).toBe(0)
        expect(Math.round(pBox.width)).toBe(vp.width)
        const bodyOverflow = await page.evaluate(() => document.body.style.overflow)
        expect(bodyOverflow).toBe("hidden")
      } else {
        // sm+: clamped floating window + search/inbox unclipped
        const searchBox = await panel.locator('input[placeholder="Search people or groups..."]').boundingBox()
        expect(searchBox).not.toBeNull()
        expect(searchBox.x).toBeGreaterThanOrEqual(0)
        expect(searchBox.x + searchBox.width).toBeLessThanOrEqual(vp.width + 1)
        expect(pBox.width).toBeLessThanOrEqual(Math.min(360, vp.width - 16) + 1)
        expect(pBox.height).toBeLessThanOrEqual(vp.height - 32 + 1)
      }

      if (SHOT_DIR) {
        mkdirSync(SHOT_DIR, { recursive: true })
        await page.screenshot({ path: join(SHOT_DIR, `messages-${vp.name}.png`) })
      }

      // 5. Close restores scroll lock (and focus on sm+ where launcher is visible)
      await panel.getByRole("button", { name: "Close messages" }).click()
      await expect(panel).toBeHidden()
      const overflowAfter = await page.evaluate(() => document.body.style.overflow)
      expect(overflowAfter).toBe("")
      if (vp.width >= 640) {
        await expect(launcher).toBeFocused()
      }
    })
  }
})
