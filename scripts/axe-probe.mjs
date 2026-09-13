// Быстрый разбор axe-нарушений по маршруту: node scripts/axe-probe.mjs /today dark 1280
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const [route = "/today", theme = "dark", width = "1280"] = process.argv.slice(2);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: Number(width), height: 900 }, colorScheme: theme });
const page = await ctx.newPage();
const errors = []; page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); }); page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript((t) => { try { localStorage.setItem("aurum.theme", t); } catch {} }, theme);
await page.goto("http://localhost:3210/" + route.split("/").filter(Boolean).join("/"));
await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
await page.waitForFunction(() => !document.querySelector(".animate-pulse"), null, { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(500);
const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
for (const v of res.violations) {
  console.log(`\n[${v.impact}] ${v.id} — ${v.help} (${v.nodes.length})`);
  const seen = new Set();
  for (const n of v.nodes) {
    const msg = n.any[0]?.message ?? n.all[0]?.message ?? "";
    const key = msg.replace(/#[0-9a-f]{6}/gi, "#").slice(0, 80) + n.target[0].slice(0, 40);
    if (seen.has(key)) continue; seen.add(key);
    console.log(`  - ${n.target[0].slice(0, 90)}\n      ${msg.slice(0, 220)}`);
    if (seen.size > 6) { console.log("  …"); break; }
  }
}
const overflow = await page.evaluate(() => { const w = document.documentElement.clientWidth; return [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > w + 1).slice(0, 5).map((e) => e.tagName + "." + [...e.classList].slice(0, 3).join(".") + " right=" + Math.round(e.getBoundingClientRect().right)); });
console.log("\noverflow:", overflow);
await browser.close();
