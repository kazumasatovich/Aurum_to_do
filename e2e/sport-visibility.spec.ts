import { expect, test } from "@playwright/test";

test("спорт включается в настройках и сохраняется после перезапуска", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/settings");
  const section = page.getByRole("button", { name: /Оформление и разделы/ });
  await section.click();
  const toggle = page.getByRole("switch", { name: "Показывать раздел Спорт" });
  const link = page.getByRole("link", { name: "Спорт", exact: true });
  await expect(toggle).not.toBeChecked();
  await expect(link).toHaveCount(0);
  await toggle.click();
  await expect(link).toBeVisible();
  await page.reload();
  await link.click();
  await page.waitForURL("**/training");
  await expect(page.getByRole("heading", { name: "Массанабор" })).toBeVisible();
  await page.goto("/settings");
  await section.click();
  await toggle.click();
  await expect(link).toHaveCount(0);
  await page.goto("/training/diary");
  await expect(page.getByRole("heading", { name: "Спорт скрыт" })).toBeVisible();
});
