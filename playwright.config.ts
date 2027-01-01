import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? process.env.BASE_URL ?? "http://127.0.0.1:3000";

/** La matrice responsive pilote elle-même ses tailles : elle tourne dans son propre projet. */
const MATRICE = /matrice-responsive\.spec\.ts/;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium-375", testIgnore: MATRICE, use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 } } },
    { name: "chromium-390", testIgnore: MATRICE, use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } } },
    { name: "chromium-430", testIgnore: MATRICE, use: { ...devices["Desktop Chrome"], viewport: { width: 430, height: 932 } } },
    { name: "chromium-1008", testIgnore: MATRICE, use: { ...devices["Desktop Chrome"], viewport: { width: 1008, height: 900 } } },
    { name: "chromium-1456", testIgnore: MATRICE, use: { ...devices["Desktop Chrome"], viewport: { width: 1456, height: 900 } } },
    { name: "webkit-375", testIgnore: MATRICE, use: { ...devices["Desktop Safari"], viewport: { width: 375, height: 812 } } },
    { name: "webkit-430", testIgnore: MATRICE, use: { ...devices["Desktop Safari"], viewport: { width: 430, height: 932 } } },
    {
      name: "iphone-375",
      testIgnore: MATRICE,
      use: {
        ...devices["iPhone 13"],
        viewport: { width: 375, height: 812 },
      },
    },
    {
      name: "iphone-430",
      testIgnore: MATRICE,
      use: {
        ...devices["iPhone 13"],
        viewport: { width: 430, height: 932 },
      },
    },
    {
      name: "chromium-matrice",
      testMatch: MATRICE,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
});
