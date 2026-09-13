// Сводка docs/gauntlet/report.json → markdown-таблица (для отчёта итерации).
import { readFileSync } from "node:fs";
const rows = readFileSync("docs/gauntlet/report.jsonl", "utf8").trim().split(String.fromCharCode(10)).filter(Boolean).map((l) => JSON.parse(l));
const bad = rows.filter((r) => r.glass > 3 || r.axeSerious.length || r.consoleErrors.length || r.horizontalOverflow);
console.log(`Проверено: ${rows.length} комбинаций (маршрут × вьюпорт × тема). Проблем: ${bad.length}.\n`);
console.log("| Маршрут | Вьюпорт | Тема | .glass | axe critical/serious | консоль | overflow |");
console.log("|---|---|---|---|---|---|---|");
for (const r of rows) console.log(`| ${r.route} | ${r.viewport} | ${r.theme} | ${r.glass} | ${r.axeSerious.map((v) => `${v.id}×${v.nodes}`).join(", ") || "—"} | ${r.consoleErrors.length || "—"} | ${r.horizontalOverflow ? "да" : "—"} |`);
