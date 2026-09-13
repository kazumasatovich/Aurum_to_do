// Lighthouse по ключевым маршрутам production-сборки.
// Использование: npm run build && npm run start -- -p 3211  (в другом окне)
//   node scripts/lighthouse.mjs [baseUrl] [mobile|desktop]
// Пишет docs/gauntlet/lighthouse.json и печатает таблицу; выходит с кодом 1, если
// performance / accessibility / best-practices ниже порога (95).
import { launch } from "chrome-launcher";
import lighthouse from "lighthouse";
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const base = process.argv[2] ?? "http://localhost:3211";
const form = process.argv[3] ?? "mobile";
const THRESHOLD = 95;
const ROUTES = ["/today", "/calendar", "/list", "/finance", "/training"];

const chromePath =
  process.env.CHROME_PATH ??
  join(homedir(), "AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe");

const chrome = await launch({ chromePath, chromeFlags: ["--headless=new", "--no-sandbox"] });
const rows = [];
try {
  for (const route of ROUTES) {
    const result = await lighthouse(base + route, {
      port: chrome.port,
      output: "json",
      logLevel: "silent",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      formFactor: form,
      screenEmulation: form === "desktop" ? { mobile: false, width: 1280, height: 800, deviceScaleFactor: 1, disabled: false } : undefined,
    });
    const c = result.lhr.categories;
    const a = result.lhr.audits;
    rows.push({
      route,
      performance: Math.round(c.performance.score * 100),
      accessibility: Math.round(c.accessibility.score * 100),
      bestPractices: Math.round(c["best-practices"].score * 100),
      seo: Math.round(c.seo.score * 100),
      lcpMs: Math.round(a["largest-contentful-paint"].numericValue),
      cls: Number(a["cumulative-layout-shift"].numericValue.toFixed(3)),
      tbtMs: Math.round(a["total-blocking-time"].numericValue),
    });
  }
} finally {
  await chrome.kill();
}

writeFileSync("docs/gauntlet/lighthouse.json", JSON.stringify({ base, form, at: new Date().toISOString(), rows }, null, 2));
console.table(rows);
const failed = rows.filter((r) => r.performance < THRESHOLD || r.accessibility < THRESHOLD || r.bestPractices < THRESHOLD);
if (failed.length) {
  console.error(`Ниже порога ${THRESHOLD}: ${failed.map((r) => r.route).join(", ")}`);
  process.exit(1);
}
