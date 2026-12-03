import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

async function openData(page: Page) {
  await page.goto("/settings");
  await page.getByRole("button", { name: /Данные.*резервная копия/ }).click();
}

test("ZIP переносит файлы и миниатюры, сохраняя ключ устройства", async ({ page, browser }) => {
  await openData(page);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open("aurum");
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction(["settings", "tasks", "attachments"], "readwrite");
    tx.objectStore("settings").put({ key: "mentor.apiKey", value: "test-source-key" });
    const task = tx.objectStore("tasks").openCursor();
    task.onsuccess = () => {
      const cursor = task.result!;
      cursor.update({ ...cursor.value, title: "Тест архива", attachmentIds: ["test-file"] });
      tx.objectStore("attachments").put({ id: "test-file", taskId: cursor.key, name: "файл.txt", size: 5,
        mime: "text/plain", blob: new Blob(["hello"]), thumb: new Blob(["preview"], { type: "image/webp" }), createdAt: "2026-12-01" });
    };
    await new Promise<void>((resolve) => { tx.oncomplete = () => resolve(); });
    db.close();
  });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать бэкап ZIP" }).click();
  const archive = await readFile((await (await download).path())!);
  const entries = unzipSync(archive);
  expect(strFromU8(entries["aurum.json"])).not.toContain("test-source-key");

  const dest = await browser.newPage({ baseURL: new URL(page.url()).origin });
  try {
    await openData(dest);
    const input = dest.getByLabel("Файл бэкапа");
    const putFile = (name: string, buffer: Uint8Array) =>
      input.setInputFiles({ name, mimeType: name.endsWith(".zip") ? "application/zip" : "application/json", buffer: Buffer.from(buffer) });
    await dest.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const req = indexedDB.open("aurum"); req.onsuccess = () => resolve(req.result);
      });
      const tx = db.transaction("settings", "readwrite");
      tx.objectStore("settings").put({ key: "mentor.apiKey", value: "test-device-key" });
      await new Promise<void>((resolve) => { tx.oncomplete = () => resolve(); }); db.close();
    });

    dest.once("dialog", (dialog) => dialog.accept());
    await putFile("копия.zip", archive);
    await expect(dest.getByText("Данные восстановлены.", { exact: true })).toBeVisible();

    dest.once("dialog", (dialog) => dialog.accept());
    await putFile("старый.json", strToU8(JSON.stringify({ version: 2, data: { settings: [
      { key: "mentor.apiKey", value: "old-exported-key" }, { key: "seed.version", value: 6 },
    ] } })));
    await expect(dest.getByRole("button", { name: "Восстановить" })).toBeEnabled();

    entries["files/0"] = strToU8("wrong");
    await putFile("битая.zip", zipSync(entries));
    await expect(dest.getByText(/Повреждено вложение/)).toBeVisible();
    const actual = await dest.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const req = indexedDB.open("aurum"); req.onsuccess = () => resolve(req.result);
      });
      const tx = db.transaction(["attachments", "settings", "tasks"]);
      const read = <T>(r: IDBRequest<T>) => new Promise<T>((resolve) => { r.onsuccess = () => resolve(r.result); });
      const [file, key, tasks] = await Promise.all([
        read(tx.objectStore("attachments").get("test-file")), read(tx.objectStore("settings").get("mentor.apiKey")),
        read(tx.objectStore("tasks").getAll()),
      ]);
      db.close();
      return { file: await file.blob.text(), preview: await file.thumb.text(), key: key.value,
        linked: tasks.some(t => t.id === file.taskId && t.attachmentIds.includes(file.id) && t.title === "Тест архива") };
    });
    expect(actual).toEqual({ file: "hello", preview: "preview", key: "test-device-key", linked: true });
  } finally { await dest.close(); }
});

test("календарь в узком окне переключает даты и все виды", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/calendar");
  for (const mode of ["День", "Месяц", "Список", "Неделя"]) {
    const tab = page.getByRole("tab", { name: mode, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
  }
  const header = page.locator(".content-pane h1").first().locator("..").getByRole("paragraph");
  const original = await header.innerText();
  await page.getByRole("button", { name: "Вперёд" }).click();
  await expect(header).not.toHaveText(original);
  await page.getByRole("button", { name: "Сегодня", exact: true }).click();
  await expect(header).toHaveText(original);
});
