import { expect, test } from "@playwright/test";

test("выбор дат учитывает системную настройку уменьшенного движения", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/list");
  await page.getByRole("tab", { name: "Таймлайн" }).click();
  await page.getByRole("button", { name: "Свой период" }).click();
  const form = page.getByRole("form", { name: "Выбор дат таймлайна" });
  await expect(form).not.toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(form).toHaveCSS("animation-name", "none");
  await expect(form.getByRole("button", { name: "Применить" })).toHaveCSS("transition-duration", "0s");
});
