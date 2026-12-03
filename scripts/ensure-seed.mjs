// Если личного data/finance/planner-import.json нет (клон репозитория, CI) — подставляем анонимизированный пример.
import { copyFileSync, existsSync, writeFileSync } from "node:fs";
const real = "data/finance/planner-import.json", example = "data/finance/planner-import.example.json";
if (!existsSync(real)) { copyFileSync(example, real); console.log("[seed] planner-import.json ← example (синтетические данные)"); }
// The private bank statement is optional in a public checkout.
const bank = "data/finance/bank-2026-09.json";
if (!existsSync(bank)) writeFileSync(bank, JSON.stringify({ disabled: true }));
