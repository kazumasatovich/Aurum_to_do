import { test, expect } from "@playwright/test";

test("период в календаре, перенос двух задач и отмена группового удаления", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-01T10:00:00+03:00"));
  await page.goto("/list");
  const add = page.getByRole("button", { name: "Новое дело (N)", exact: true });
  const title = "Практика по календарю";
  const second = "Проверка конспекта";
  await add.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название", { exact: true }).fill(title);
  await dialog.getByLabel("Начало периода").fill("2026-12-01");
  await dialog.getByRole("gridcell", { name: "3 декабря 2026", exact: true }).click();
  await dialog.getByLabel("Новая подзадача").fill("Собрать материалы");
  await dialog.getByRole("button", { name: /^Добавить/ }).last().click();
  await expect(dialog).toHaveCount(0);
  await add.click();
  await dialog.getByLabel("Название", { exact: true }).fill(second);
  await dialog.getByRole("button", { name: /^Добавить/ }).last().click();
  await expect(dialog).toHaveCount(0);

  await page.goto("/calendar");
  const week = page.getByLabel("Сетка календаря (прокручивается)");
  await expect(week.getByRole("button", { name: title, exact: true })).toHaveCount(3);
  await page.getByRole("tab", { name: "Месяц" }).click();
  await expect(page.getByLabel("Сетка месяца (прокручивается)").getByRole("button", { name: title, exact: true })).toHaveCount(3);
  await page.getByRole("tab", { name: "Список", exact: true }).click();
  await expect(page.locator("section.surface").getByRole("button", { name: title, exact: true })).toHaveCount(3);
  await page.getByRole("tab", { name: "День", exact: true }).click();
  await expect(week.getByRole("button", { name: title, exact: true })).toHaveCount(1);

  await page.goto("/list");
  await page.getByRole("button", { name: "Выбрать задачи" }).click();
  await page.getByRole("checkbox", { name: new RegExp("^" + title) }).check();
  await page.getByRole("checkbox", { name: new RegExp("^" + second) }).check();
  await page.getByRole("button", { name: "На дату" }).click();
  await page.getByLabel(/Начало группы/).fill("2026-12-04");
  await page.getByRole("button", { name: "Перенести", exact: true }).click();
  await expect(page.getByText("Перенесено задач: 2")).toBeVisible();
  await page.reload();
  const row = page.locator(".list-scroll .row").filter({ hasText: title });
  await row.click();
  await expect(page.getByLabel("Начало периода")).toHaveValue("2026-12-04");
  await expect(page.getByLabel("Конец периода")).toHaveValue("2026-12-06");

  await page.goto("/board");
  const select = page.getByRole("button", { name: "Выбрать задачи" });
  async function selectBoth() {
    await select.click();
    await page.getByRole("checkbox", { name: new RegExp("^" + title) }).check();
    await page.getByRole("checkbox", { name: new RegExp("^" + second) }).check();
  }
  await selectBoth();
  await page.getByRole("button", { name: "В колонку" }).click();
  await page.getByRole("group", { name: /Выбрано задач/ }).getByRole("combobox").selectOption("doing");
  await page.getByRole("button", { name: "Перенести", exact: true }).click();
  const doing = page.locator("section").filter({ has: page.locator("#col-doing") });
  await expect(doing.getByText(title, { exact: true })).toBeVisible();
  await expect(doing.getByText(second, { exact: true })).toBeVisible();
  await selectBoth();
  await page.getByRole("button", { name: "Удалить", exact: true }).click();
  await expect(doing.getByText(title, { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Вернуть", exact: true }).click();
  await expect(doing.getByText(title, { exact: true })).toBeVisible();
  await expect(doing.getByText(second, { exact: true })).toBeVisible();
  await page.goto("/list");
  await row.click();
  await expect(page.getByText("Собрать материалы", { exact: true })).toBeVisible();
});
