// Если личного data/finance/planner-import.json нет (клон репозитория, CI) — подставляем анонимизированный пример.
import { copyFileSync, existsSync } from "node:fs";
const real = "data/finance/planner-import.json", example = "data/finance/planner-import.example.json";
if (!existsSync(real)) { copyFileSync(example, real); console.log("[seed] planner-import.json ← example (синтетические данные)"); }
