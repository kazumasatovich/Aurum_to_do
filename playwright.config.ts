import { defineConfig } from "@playwright/test";

import { rmSync } from "node:fs";
rmSync("docs/gauntlet/report.jsonl", { force: true });

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "docs/gauntlet/last-run.json" }]],
  use: { baseURL: process.env.AURUM_URL ?? "http://localhost:3210", locale: "ru-RU", timezoneId: "Europe/Moscow" },
  webServer: { command: process.env.CI ? "npx next start -p 3210" : "npm run dev -- --port 3210", url: "http://localhost:3210/today", reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
