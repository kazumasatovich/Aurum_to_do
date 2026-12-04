import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron, expect } from "@playwright/test";

// Exercise the installed executable with an isolated profile, including a full restart.
const executablePath = resolve(process.argv[2]);
const profile = await mkdtemp(join(tmpdir(), "aurum-installed-"));
const version = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8")).version;
const platform = process.platform === "darwin" ? "macos" : "windows";
const launch = () => _electron.launch({ executablePath, timeout: 30000, env: { ...process.env, AURUM_SMOKE_PROFILE: profile } });
let app;
async function openTimeline() {
  const page = await app.firstWindow({ timeout: 30000 });
  page.setDefaultTimeout(20000);
  await expect(page).toHaveURL("app://aurum/today");
  await expect.poll(() => page.evaluate(() => window.aurumNative)).toEqual({ platform, version });
  await page.goto("app://aurum/list");
  if (await page.evaluate(() => window.matchMedia("(max-width: 767px)").matches)) {
    await page.getByRole("button", { name: "Таймлайн", exact: true }).click();
  }
  await page.getByRole("tab", { name: "Таймлайн" }).click();
  return page.getByRole("region", { name: "Таймлайн задач" });
}

try {
  app = await launch();
  let chart = await openTimeline();
  await chart.getByRole("button", { name: "2 недели" }).click();
  const dates = chart.locator("time");
  await expect(dates).toHaveCount(14);
  const start = await dates.nth(1).getAttribute("datetime");
  const end = await dates.nth(4).getAttribute("datetime");
  await chart.getByRole("button", { name: "Свой период" }).click();
  const form = chart.getByRole("form", { name: "Выбор дат таймлайна" });
  await form.getByLabel("С", { exact: true }).fill(start);
  await form.getByLabel("По", { exact: true }).fill(end);
  await form.getByRole("button", { name: "Применить" }).click();
  await expect(dates).toHaveCount(4);
  await chart.getByRole("button", { name: "До дедлайна" }).click();
  await expect(dates.first()).toHaveAttribute("datetime", start);
  await expect(dates.last()).toHaveAttribute("datetime", end);

  if (platform === "macos") {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
    await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(0);
    await app.evaluate(({ app }) => { app.emit("activate"); });
    await expect((await openTimeline()).locator("time")).toHaveCount(4);
  }
  await app.close();
  app = await launch();
  chart = await openTimeline();
  await expect(chart.getByRole("button", { name: "Свой период" })).toHaveAttribute("aria-pressed", "true");
  await expect(chart.locator("time").first()).toHaveAttribute("datetime", start);
  await expect(chart.locator("time").last()).toHaveAttribute("datetime", end);
  console.log(`Aurum ${version} ${platform}/${process.arch}: custom dates survived restart.`);
} finally {
  try {
    if (app) {
      // Only the isolated test instance may be terminated during final cleanup.
      // The restart above still requires a normal shutdown and persisted data.
      const child = app.process();
      const watchdog = setTimeout(() => {
        if (child.exitCode === null && child.signalCode === null) {
          console.warn("Stopping the remaining Electron test process.");
          child.kill("SIGKILL");
        }
      }, 15000);
      try {
        await app.close();
      } finally {
        clearTimeout(watchdog);
      }
    }
  } finally {
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}
