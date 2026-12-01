// Playwright end-to-end tests. They run against the LOCAL Supabase stack only
// (npm run e2e:up), never the live project: see docs/E2E_TESTS.md.

import { defineConfig, devices } from "@playwright/test"
import { readStack } from "./e2e/support/stack.js"

const PORT = 5174
const BASE_URL = `http://127.0.0.1:${PORT}`
const isCI = Boolean(process.env.CI)

// Throws (with how to start it) when the stack isn't up or isn't local
const stack = readStack()

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./e2e/test-results",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never", outputFolder: "e2e/playwright-report" }]] : [["list"], ["html", { open: "never", outputFolder: "e2e/playwright-report" }]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /setup\/.*\.setup\.js/ },
    {
      name: "chromium",
      testMatch: /tests\/.*\.spec\.js/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: BASE_URL,
    // Never reuse a server someone else started: it could be pointed at live
    reuseExistingServer: false,
    timeout: 60_000,
    // Shell variables beat the .env file, so the app talks to the local stack.
    // A blank site key turns the CAPTCHA off (src/captcha.js trims it); a space,
    // because Windows drops environment variables set to "".
    env: {
      VITE_SUPABASE_URL: stack.apiUrl,
      VITE_SUPABASE_ANON_KEY: stack.anonKey,
      VITE_TURNSTILE_SITE_KEY: " ",
    },
  },
})
