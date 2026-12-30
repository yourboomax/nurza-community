import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 35000,
  use: {
    baseURL: "http://127.0.0.1:4185",
    trace: "off",
    reducedMotion: "reduce",
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        channel: process.env.CI ? "chromium" : "chrome",
      },
    },
    {
      name: "webkit-mobile",
      use: {
        browserName: "webkit",
        isMobile: true,
        hasTouch: true,
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: {
    command: "node sandbox/start.mjs",
    url: "http://127.0.0.1:4185/api/health",
    reuseExistingServer: false,
    timeout: 30000,
  },
});
