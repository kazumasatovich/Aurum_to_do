// Статический экспорт для нативных оболочек: AURUM_TARGET=native npm run build → out/ (через npm, чтобы сработал prebuild: сид-пример, токены, воркер сида).
import { spawnSync } from "node:child_process";
const win = process.platform === "win32";
const r = spawnSync(win ? "npm.cmd" : "npm", ["run", "build"], { stdio: "inherit", shell: win, env: { ...process.env, AURUM_TARGET: "native", NODE_OPTIONS: process.env.NODE_OPTIONS ?? "--max-old-space-size=3072" } });
process.exit(r.status ?? 1);
