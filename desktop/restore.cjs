// Восстановление бэкапа в профиль Windows-приложения без окна: electron restore.cjs <backup.json> [--profile <папка>]
// Тот же формат, что «Настройки → Данные → Бэкап JSON» ({ version, data: { таблица: [записи] } }). Приложение должно быть закрыто (профиль занят).
// Пишет напрямую в IndexedDB «aurum» (схему создаёт само приложение при загрузке страницы), после чего печатает сводку по таблицам.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { ORIGIN, registerScheme, installProtocol } = require("./serve.cjs");

const argv = process.argv.slice(process.defaultApp ? 2 : 1);
const file = argv.find((a) => !a.startsWith("--"));
const profileIdx = argv.indexOf("--profile");
if (!file) { console.error("использование: electron restore.cjs <backup.json> [--profile <папка>]"); process.exit(64); }
const backup = JSON.parse(fs.readFileSync(file, "utf8"));
if (!backup || typeof backup !== "object" || !backup.data) { console.error("не похоже на бэкап Aurum: нет поля data"); process.exit(65); }
// attachments (Blob) и outbox не переносим — как и кнопка «Бэкап JSON»
const SKIP = new Set(["attachments", "outbox"]);
const tables = Object.fromEntries(Object.entries(backup.data).filter(([k, v]) => !SKIP.has(k) && Array.isArray(v)));

registerScheme();
app.setPath("userData", profileIdx >= 0 ? path.resolve(argv[profileIdx + 1]) : path.join(app.getPath("appData"), "Aurum"));
if (!app.requestSingleInstanceLock()) { console.error("Aurum запущен — закрой приложение и повтори"); app.exit(75); }

app.whenReady().then(async () => {
  installProtocol();
  const win = new BrowserWindow({ show: false, webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true } });
  const timer = setTimeout(() => { console.error("restore: timeout"); app.exit(2); }, 120_000);
  win.webContents.on("console-message", (event) => { if (event.level === "error") console.error("[renderer]", event.message); });
  win.webContents.once("did-finish-load", async () => {
    try {
      // ждём, пока приложение создаст схему и закончит сид/миграцию (settings.seed.version)
      await win.webContents.executeJavaScript(`(async () => {
        for (let i = 0; i < 60; i++) {
          const ok = await new Promise((res) => { const rq = indexedDB.open("aurum"); rq.onerror = () => res(false); rq.onupgradeneeded = () => { rq.transaction.abort(); res(false); }; rq.onsuccess = () => { const db = rq.result; if (!db.objectStoreNames.contains("settings")) { db.close(); res(false); return; } const g = db.transaction("settings").objectStore("settings").get("seed.version"); g.onsuccess = () => { db.close(); res(!!g.result); }; g.onerror = () => { db.close(); res(false); }; }; });
          if (ok) return true;
          await new Promise((r) => setTimeout(r, 500));
        }
        throw new Error("схема базы не готова");
      })()`);
      const summary = await win.webContents.executeJavaScript(`(async () => {
        const data = ${JSON.stringify(tables)};
        const db = await new Promise((res, rej) => { const rq = indexedDB.open("aurum"); rq.onerror = () => rej(rq.error); rq.onsuccess = () => res(rq.result); });
        const names = Object.keys(data).filter((n) => db.objectStoreNames.contains(n));
        const missing = Object.keys(data).filter((n) => !db.objectStoreNames.contains(n));
        await new Promise((res, rej) => {
          const tx = db.transaction(names, "readwrite");
          tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
          for (const n of names) { const st = tx.objectStore(n); st.clear(); for (const row of data[n]) st.put(row); }
        });
        const counts = {};
        for (const n of names) counts[n] = await new Promise((res, rej) => { const c = db.transaction(n).objectStore(n).count(); c.onsuccess = () => res(c.result); c.onerror = () => rej(c.error); });
        db.close();
        return { counts, missing };
      })()`);
      console.log(JSON.stringify({ restored: summary.counts, missingStores: summary.missing, profile: app.getPath("userData") }));
      clearTimeout(timer);
      app.exit(0);
    } catch (e) { console.error("restore:", e); app.exit(1); }
  });
  win.loadURL(`${ORIGIN}/settings`);
});
