// Electron для Windows и macOS. Статический экспорт и IndexedDB используют постоянный origin app://aurum.
const { app, BrowserWindow, Menu, shell, session, nativeTheme } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { ORIGIN, registerScheme, installProtocol } = require("./serve.cjs");

const START = `${ORIGIN}/${(process.env.AURUM_SMOKE_PATH || "today").replace(/^[/]+/, "")}`;
const SMOKE = process.env.AURUM_SMOKE === "1";
const isMac = process.platform === "darwin";

app.setName("Aurum");
registerScheme();

const boundsFile = () => path.join(app.getPath("userData"), "window.json");
function readBounds() { try { return JSON.parse(fs.readFileSync(boundsFile(), "utf8")); } catch { return null; } }
function saveBounds(win) { try { if (!win.isMinimized() && !win.isMaximized()) fs.writeFileSync(boundsFile(), JSON.stringify(win.getNormalBounds())); } catch { /* не критично */ } }

function createWindow() {
  const saved = readBounds();
  const win = new BrowserWindow({
    width: saved?.width ?? 1280, height: saved?.height ?? 820, x: saved?.x, y: saved?.y,
    minWidth: 360, minHeight: 560,
    title: "Aurum", backgroundColor: "#000000", autoHideMenuBar: true, show: false,
    ...(isMac ? {} : { icon: path.join(__dirname, "build", "icon.ico") }),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, additionalArguments: [`--aurum-version=${app.getVersion()}`] },
  });
  win.once("ready-to-show", () => { if (!SMOKE) win.show(); });
  win.on("close", () => saveBounds(win));
  // Внешние ссылки — в системный браузер; внутри окна остаётся только app://
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); } });
  win.loadURL(START);
  if (SMOKE) smoke(win);
  return win;
}

/** AURUM_SMOKE=1: без окна и в отдельном профиле — загрузить, посчитать задачи/операции в IndexedDB, отметить запуск в localStorage, напечатать JSON и выйти. */
function smoke(win) {
  const timer = setTimeout(() => { console.error("smoke: timeout"); app.exit(2); }, 60_000);
  win.webContents.on("console-message", (event) => { if (event.level === "error") console.error("[renderer]", event.message); });
  win.webContents.once("did-finish-load", async () => {
    try {
      await new Promise((r) => setTimeout(r, 5000)); // сид в воркере + миграция
      const result = await win.webContents.executeJavaScript(`(async () => {
        const runs = Number(localStorage.getItem("aurum.smoke.runs") || 0) + 1; localStorage.setItem("aurum.smoke.runs", String(runs));
        const db = await new Promise((res, rej) => { const rq = indexedDB.open("aurum"); rq.onerror = () => rej(rq.error); rq.onsuccess = () => res(rq.result); });
        const all = (store) => new Promise((res, rej) => { if (!db.objectStoreNames.contains(store)) { res([]); return; } const rq = db.transaction(store).objectStore(store).getAll(); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
        const [tasks, tx, plans] = await Promise.all([all("tasks"), all("transactions"), all("budgetPlans")]);
        const persisted = await (navigator.storage && navigator.storage.persisted ? navigator.storage.persisted() : false);
        return { title: document.title, path: location.pathname, origin: location.origin, platform: window.aurumNative && window.aurumNative.platform, tasks: tasks.length, transactions: tx.length, txFrom: tx.map((t) => t.date).sort()[0] ?? null, planMonths: [...new Set(plans.map((p) => p.month))].sort(), runs, persisted, userData: null };
      })()`);
      result.userData = app.getPath("userData");
      if (process.env.AURUM_SMOKE_SHOT) { const img = await win.webContents.capturePage(); fs.writeFileSync(process.env.AURUM_SMOKE_SHOT, img.toPNG()); result.shot = process.env.AURUM_SMOKE_SHOT; }
      console.log(JSON.stringify(result));
      clearTimeout(timer);
      app.exit(0);
    } catch (e) { console.error("smoke:", e); app.exit(1); }
  });
}

function showMainWindow() {
  const win = BrowserWindow.getAllWindows()[0];
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

// Сборки используют общий профиль Aurum при обновлении. Проверки передают отдельный каталог.
app.setPath("userData", process.env.AURUM_SMOKE_PROFILE || (SMOKE ? path.join(app.getPath("temp"), "aurum-smoke") : path.join(app.getPath("appData"), "Aurum")));
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (app.isReady()) showMainWindow(); });
  app.whenReady().then(() => {
    nativeTheme.themeSource = "dark";
    if (isMac) Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: "appMenu" }, { label: "Файл", submenu: [{ role: "close" }] },
      { role: "editMenu" }, { role: "viewMenu" }, { role: "windowMenu" },
    ]));
    installProtocol();
    // Разрешения — только своему origin: уведомления и буфер обмена (кнопка «Из буфера» — вставить скриншот в задачу)
    const ALLOWED = new Set(["notifications", "clipboard-read", "clipboard-sanitized-write"]);
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(wc.getURL().startsWith(ORIGIN) && ALLOWED.has(permission)));
    session.defaultSession.setPermissionCheckHandler((wc, permission, origin) => (ALLOWED.has(permission) ? origin.startsWith(ORIGIN) : true)); // остальные проверки — как по умолчанию (persistent-storage и т. п.)
    createWindow();
    app.on("activate", showMainWindow);
  });
  app.on("window-all-closed", () => { if (!isMac) app.quit(); });
}
