import { expect, test } from "@playwright/test";

test("RGB задачи сохраняется и сбрасывается независимо от категории", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/list");
  await page.getByRole("button", { name: "Новое дело (N)" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название", { exact: true }).fill("Проверка RGB");
  await dialog.getByLabel("Цвет в формате HEX").fill("1177cc");
  await dialog.getByLabel("Цвет в формате HEX").press("Enter");
  await dialog.getByRole("button", { name: /^Добавить/ }).last().click();
  const row = page.locator(".list-scroll").getByRole("button", { name: /Проверка RGB/ });
  await row.click();
  const picker = page.getByLabel("Цвет задачи", { exact: true });
  await expect(picker).toHaveValue("#1177cc");
  await picker.fill("#000000");
  await expect(page.getByLabel("Цвет в формате HEX")).toHaveValue("#000000");
  await page.reload();
  await row.click();
  await expect(picker).toHaveValue("#000000");
  await page.getByRole("button", { name: "Сбросить: Цвет задачи" }).click();
  await expect(page.getByLabel("Цвет в формате HEX")).toHaveValue("");
});
