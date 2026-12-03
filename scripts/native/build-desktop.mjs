// Статический экспорт Next → desktop/app → установщики Electron для Windows или macOS.
// Флаги: --skip-web (не пересобирать out/), --smoke (после сборки прогнать electron без окна и проверить IndexedDB).
import { cp } from "node:fs/promises";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../../", import.meta.url));
const desktop = join(root, "desktop");
const args = new Set(process.argv.slice(2));
const mac = args.has("--mac");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const run = (cmd, cmdArgs, opts = {}) => {
  const r = spawnSync(cmd, cmdArgs, { stdio: "inherit", shell: process.platform === "win32", ...opts });
  if (r.status !== 0) { console.error(`✗ ${cmd} ${cmdArgs.join(" ")} → ${r.status}`); process.exit(r.status ?? 1); }
};
if (mac && process.platform !== "darwin" && !args.has("--no-dist")) {
  console.error("Для сборки DMG нужен macOS. В GitHub Actions доступна сборка Desktop installers.");
  process.exit(1);
}

if (!args.has("--skip-web")) {
  console.log("▶ next build (static export)");
  run(npm, ["run", "build:native"], { cwd: root });
}
if (!existsSync(join(root, "out", "today.html"))) { console.error("нет out/today.html — экспорт не собрался"); process.exit(1); }

console.log("▶ out/ → desktop/app/");
rmSync(join(desktop, "app"), { recursive: true, force: true });
await cp(join(root, "out"), join(desktop, "app"), { recursive: true });

// версия — из корневого package.json
const rootPkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const pkgPath = join(desktop, "package.json");
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
if (pkg.version !== rootPkg.version) { pkg.version = rootPkg.version; writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n"); }

if (!existsSync(join(desktop, "node_modules", "electron"))) { console.log("▶ npm ci (desktop)"); run(npm, ["ci", "--no-audit", "--no-fund"], { cwd: desktop }); }

if (args.has("--smoke")) {
  console.log("▶ smoke: electron без окна");
  run(npm, ["exec", "--", "electron", "."], { cwd: desktop, env: { ...process.env, AURUM_SMOKE: "1" } });
}

if (!args.has("--no-dist")) {
  console.log(mac ? "▶ electron-builder (universal DMG)" : "▶ electron-builder (NSIS + portable)");
  run(npm, ["run", mac ? "dist:mac" : "dist"], { cwd: desktop, env: mac ? process.env : { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" } });
  console.log(mac ? `✓ dist/macos/Aurum-${pkg.version}-universal.dmg` : `✓ dist/windows/Aurum-Setup-${pkg.version}.exe и Aurum-${pkg.version}-portable.exe`);
}
