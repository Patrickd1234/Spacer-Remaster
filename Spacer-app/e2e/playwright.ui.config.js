// Self-contained Playwright config for mocked local UI regression tests.
// Points VITE_SUPABASE_URL strictly to a local dummy port (127.0.0.1:59999)
// intercepted by page.route — NEVER touches the live Supabase project.

import { defineConfig, devices } from "@playwright/test"

const PORT = 5175
const BASE_URL = `http://127.0.0.1:${PORT}`

export default defineConfig({
  testDir: "./tests",
  testMatch: /messages-mobile\.spec\.js/,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    ...devices["Desktop Chrome"],
    channel: "chrome",
  },
  webServer: {
    command: `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${PORT} --strictPort`,
    cwd: "..",
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "pipe",
    stderr: "pipe",
    env: {
      VITE_SUPABASE_URL: "http://127.0.0.1:59999",
      VITE_SUPABASE_ANON_KEY: "mock-local-anon-key",
      VITE_TURNSTILE_SITE_KEY: " ",
    },
  },
})
