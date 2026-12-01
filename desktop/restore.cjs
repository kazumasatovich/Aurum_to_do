// Восстановление ZIP или старого JSON в закрытый профиль Aurum через общий обработчик копий.
const { app, BrowserWindow, net, protocol } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ORIGIN, registerScheme, serve } = require("./serve.cjs");

const argv = process.argv.slice(process.defaultApp ? 2 : 1);
const file = argv.find((a) => !a.startsWith("--"));
const profileIdx = argv.indexOf("--profile");
if (!file || !fs.existsSync(file)) { console.error("Укажи существующий backup.zip или backup.json и, при необходимости, --profile <папка>"); process.exit(64); }
const source = pathToFileURL(path.resolve(file)).href;

registerScheme();
app.setPath("userData", profileIdx >= 0 ? path.resolve(argv[profileIdx + 1]) : path.join(app.getPath("appData"), "Aurum"));
if (!app.requestSingleInstanceLock()) { console.error("Aurum запущен — закрой приложение и повтори"); app.exit(75); }

app.whenReady().then(async () => {
  protocol.handle("app", (request) => request.url === ORIGIN + "/__restore_source"
    ? net.fetch(source) : serve(request));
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
        const backup = new Worker("/workers/backup.js");
        function call(op, file) {
          return new Promise((resolve, reject) => {
            backup.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data.result);
            backup.onerror = () => reject(new Error("Не удалось загрузить обработчик копии. Пересобери приложение."));
            backup.postMessage({ op, file });
          });
        }
        try {
          const response = await fetch("/__restore_source");
          if (!response.ok) throw new Error("Не удалось прочитать файл.");
          await call("read", await response.blob());
          return await call("apply");
        } finally { backup.terminate(); }
      })()`);
      console.log(JSON.stringify({ restored: summary, profile: app.getPath("userData") }));
      clearTimeout(timer);
      app.exit(0);
    } catch (e) { console.error("restore:", e); app.exit(1); }
  });
  win.loadURL(`${ORIGIN}/settings`);
});
