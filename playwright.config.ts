import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "apps/web/test",
  use: {
    baseURL: "http://127.0.0.1:5173",
    trace: "on-first-retry"
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ],
  webServer: {
    command: "pnpm --filter @skillx-map/web dev",
    url: "http://127.0.0.1:5173",
    reuseExistingServer: true
  }
});
