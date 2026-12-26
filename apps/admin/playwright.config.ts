import { defineConfig } from "@playwright/test"

/** Runs against a production build. Every test starts its own server, see tests/e2e/app.ts. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 5,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    timezoneId: "Asia/Kolkata",
    actionTimeout: 5_000,
    // Nothing is checked halfway through a fade. motion.spec.ts turns the transitions back on.
    contextOptions: { reducedMotion: "reduce" },
  },
})
