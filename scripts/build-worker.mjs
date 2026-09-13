// Собирает Web Worker первичного сидирования в public/workers/seed.js (Turbopack-сборка зависает на new Worker(new URL(...))).
// Запускается в predev/prebuild; результат в .gitignore.
import { build } from "esbuild";
import { mkdirSync } from "node:fs";

mkdirSync("public/workers", { recursive: true });
await build({
  entryPoints: ["lib/db/seed.worker.ts"],
  bundle: true, minify: true, format: "iife", platform: "browser", target: "es2022",
  outfile: "public/workers/seed.js",
  alias: { "@": "." },
  loader: { ".json": "json" },
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});
console.log("worker: public/workers/seed.js");
