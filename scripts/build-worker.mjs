// Собирает Web Worker первичного сидирования в public/workers/seed.js (Turbopack-сборка зависает на new Worker(new URL(...))).
// Запускается в predev/prebuild; результат в .gitignore.
import { build } from "esbuild";
import { mkdirSync } from "node:fs";

mkdirSync("public/workers", { recursive: true });
await build({
  entryPoints: { seed: "lib/db/seed.worker.ts", backup: "lib/db/backup.worker.ts" },
  bundle: true, minify: true, format: "iife", platform: "browser", target: "es2022",
  outdir: "public/workers",
  alias: { "@": "." },
  loader: { ".json": "json" },
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});
console.log("workers: seed.js, backup.js");
