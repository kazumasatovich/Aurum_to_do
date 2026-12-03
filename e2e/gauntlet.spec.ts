// Gauntlet Loop · Critique: скриншоты 375/768/1280 × dark/light, счётчик стекла (≤ 3), axe (0 critical/serious), консоль без ошибок.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { appendFileSync, mkdirSync } from "node:fs";

const ROUTES = ["/today", "/calendar", "/list", "/board", "/board?view=matrix", "/mentor", "/settings", "/finance", "/finance/transactions", "/finance/budget", "/finance/year", "/finance/funds", "/finance/forecast", "/finance/debts", "/finance/settings", "/training", "/training/diary", "/training/progress", "/training/nutrition", "/training/guide", "/training/settings"];
const VIEWPORTS = { mobile: { width: 375, height: 812 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1280, height: 900 } } as const;
const THEMES = ["dark", "light"] as const;
const OUT = "docs/gauntlet/shots";
mkdirSync(OUT, { recursive: true });

async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => !document.querySelector(".animate-pulse"), null, { timeout: 15_000 }).catch(() => undefined);
  await page.waitForTimeout(300);
}

for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  for (const theme of THEMES) {
    test.describe(`${vpName} · ${theme}`, () => {
      test.use({ viewport: vp, colorScheme: theme });
      for (const route of ROUTES) {
        test(`${route}`, async ({ page }) => {
          const errors: string[] = [];
          page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
          page.on("pageerror", (e) => errors.push(e.message));
          // тема хранится в localStorage (useTheme) — выставляем до загрузки, иначе перезапишется на dark
          await page.addInitScript((t) => { try { localStorage.setItem("aurum.theme", t); } catch {} }, theme);
          if (route.startsWith("/training")) {
            await page.goto("/settings");
            if (vpName === "mobile") await page.getByRole("button", { name: "Назад" }).click();
            await page.getByRole("button", { name: /Оформление и разделы/ }).click();
            const sport = page.getByRole("switch", { name: "Показывать раздел Спорт" });
            await sport.click();
            await expect(sport).toBeChecked();
          }
          await page.goto(route);
          await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
          await settle(page);
          const name = `${route.replace(/[^a-z0-9-]+/gi, "_").replace(/^_/, "") || "root"}--${vpName}--${theme}.png`; // «?» и «=» недопустимы в именах файлов Windows
          await page.screenshot({ path: `${OUT}/${name}`, fullPage: vpName !== "mobile" });
          const glass = await page.locator(".glass").count();
          const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
          const serious = axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
          const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
          appendFileSync("docs/gauntlet/report.jsonl", JSON.stringify({ route, viewport: vpName, theme, glass, axeSerious: serious.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help })), axeAll: axe.violations.map((v) => v.id), consoleErrors: errors, horizontalOverflow, shot: name }) + String.fromCharCode(10));
          expect.soft(glass, "стекло: не более 3 поверхностей").toBeLessThanOrEqual(3);
          expect.soft(serious, `axe critical/serious: ${serious.map((v) => `${v.id}×${v.nodes.length}`).join(", ")}`).toHaveLength(0);
          expect.soft(errors, "ошибки консоли").toHaveLength(0);
          expect.soft(horizontalOverflow, "горизонтальный скролл страницы").toBe(false);
        });
      }
    });
  }
}
