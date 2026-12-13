import { defineConfig } from "@playwright/test";

const python =
  process.platform === "win32"
    ? ".venv\\Scripts\\python.exe"
    : ".venv/bin/python";
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 10000 },
  reporter: "list",
  use: {
    baseURL: "http://localhost:3011",
    viewport: { width: 1440, height: 900 },
    channel: process.env.PW_CHANNEL || undefined,
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: python + " -m tests.browser_server",
      cwd: "../backend",
      url: "http://127.0.0.1:8011/health",
      timeout: 60000,
    },
    { command: "npm run start", url: "http://localhost:3011", timeout: 60000 },
  ],
});
