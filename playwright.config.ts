import { defineConfig, devices } from "@playwright/test";
import { loadTestEnv, assertTestDatabase } from "./e2e/helpers/db";

loadTestEnv();
assertTestDatabase();

const allBrowsers = process.env.ALL_BROWSERS === "1";

const projects = [
  {
    name: "chromium",
    use: {
      ...devices["Desktop Chrome"],
      viewport: { width: 1440, height: 900 },
    },
  },
  ...(allBrowsers
    ? [
        {
          name: "firefox",
          use: {
            ...devices["Desktop Firefox"],
            viewport: { width: 1440, height: 900 },
          },
        },
        {
          name: "webkit",
          use: {
            ...devices["Desktop Safari"],
            viewport: { width: 1440, height: 900 },
          },
        },
        {
          name: "msedge",
          use: {
            ...devices["Desktop Edge"],
            channel: "msedge",
            viewport: { width: 1440, height: 900 },
          },
        },
      ]
    : []),
];

export default defineConfig({
  testDir: "./e2e/specs",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
    ["json", { outputFile: "e2e/results.json" }],
  ],
  globalSetup: require.resolve("./e2e/global-setup"),
  use: {
    baseURL: "http://127.0.0.1:3105",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    viewport: { width: 1440, height: 900 },
  },
  projects,
  webServer: {
    command: "node ./node_modules/next/dist/bin/next dev -H 127.0.0.1 -p 3105",
    url: "http://127.0.0.1:3105/api/health",
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
    env: {
      DATABASE_URL: "file:./test.db",
      AUTH_SECRET: process.env.AUTH_SECRET || "animora-e2e-test-secret-key-2026",
      APP_URL: "http://127.0.0.1:3105",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3105",
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
      SMTP_HOST: "",
    },
  },
});
