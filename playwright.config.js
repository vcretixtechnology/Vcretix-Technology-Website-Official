import {randomBytes} from 'node:crypto';
process.env.VC_TEST_PASSWORD ||= randomBytes(24).toString('hex');
import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.js",
  fullyParallel: true,
  workers: 3,
  timeout: 60000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:41879",
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: "node tests/test-server.js",
    url: "http://127.0.0.1:41879/api/health",
    reuseExistingServer: false,
  },
  projects: ["chromium", "firefox", "webkit"].map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
});
