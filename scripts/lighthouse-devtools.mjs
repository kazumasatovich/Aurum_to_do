import { launch } from "chrome-launcher";
import lighthouse from "lighthouse";
const routes = (process.argv[2] ?? "/today,/finance").split(",");
const n = Number(process.argv[3] ?? 3);
const chrome = await launch({ chromePath: process.env.CHROME_PATH, chromeFlags: ["--headless=new"] });
for (const route of routes) {
  const rows = [];
  for (let i = 0; i < n; i++) {
    const r = await lighthouse("http://localhost:3211" + route, { port: chrome.port, output: "json", logLevel: "silent", onlyCategories: ["performance"], formFactor: "mobile", throttlingMethod: "devtools", disableStorageReset: process.env.KEEP_STORAGE === "1" });
    const a = r.lhr.audits;
    rows.push({ perf: Math.round(r.lhr.categories.performance.score * 100), fcp: Math.round(a["first-contentful-paint"].numericValue), lcp: Math.round(a["largest-contentful-paint"].numericValue), tbt: Math.round(a["total-blocking-time"].numericValue), si: Math.round(a["speed-index"].numericValue), styleLayout: Math.round(a["mainthread-work-breakdown"].details.items.find((x) => x.group === "styleLayout")?.duration ?? 0), script: Math.round(a["mainthread-work-breakdown"].details.items.find((x) => x.group === "scriptEvaluation")?.duration ?? 0) });
  }
  console.log(route, JSON.stringify(rows));
}
await chrome.kill();
