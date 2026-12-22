import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";
import { E2E_URL, serverEnv } from "./tests/e2e/env";

const chromium = "/opt/pw-browsers/chromium"; // used when present; otherwise Playwright's own download
export default defineConfig({
  testDir: "tests/e2e", timeout: 25_000, expect: { timeout: 6_000 }, workers: 3, fullyParallel: true, reporter: [["list"]],
  outputDir: "test-results",
  use: { actionTimeout: 8_000, baseURL: E2E_URL, viewport: { width: 1280, height: 860 }, timezoneId: "Asia/Baghdad", locale: "en-GB", launchOptions: existsSync(chromium) ? { executablePath: chromium } : {} },
  webServer: { command: `npx next start -p ${new URL(E2E_URL).port}`, url: `${E2E_URL}/robots.txt`, env: serverEnv, reuseExistingServer: false, timeout: 30_000 },
});
