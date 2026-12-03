// Статический экспорт для нативных оболочек: AURUM_TARGET=native npm run build → out/ (через npm, чтобы сработал prebuild: сид-пример, токены, воркер сида).
import { copyFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const win = process.platform === "win32";
const r = spawnSync(win ? "npm.cmd" : "npm", ["run", "build"], { stdio: "inherit", shell: win, env: { ...process.env, AURUM_TARGET: "native", NODE_OPTIONS: process.env.NODE_OPTIONS ?? "--max-old-space-size=3072" } });
if (r.status !== 0) process.exit(r.status ?? 1);

// Next 16 exports nested segment paths on Windows. The router requests dot-separated names.
const out = path.resolve("out");
for (const entry of readdirSync(out, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith(".txt")) continue;
  const source = path.join(entry.parentPath, entry.name);
  const parts = path.relative(out, source).split(path.sep);
  const i = parts.findIndex((part) => part.startsWith("__next."));
  if (i >= 0 && i < parts.length - 1) {
    copyFileSync(source, path.join(out, ...parts.slice(0, i), parts.slice(i).join(".")));
  }
}
