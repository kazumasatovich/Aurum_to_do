// Матрица Эйзенхауэра над приоритетом задачи (A/B/C/D). Важность ставит человек; срочность считается по дедлайну —
// поэтому правило умеет подсказать, что сроки сдвинули дело в другой квадрант (B → A, D → C и обратно).
import type { Priority, Task } from "@/lib/db/types";
import { daysBetween } from "./dates";

export type Quadrant = Exclude<Priority, null>;

export const QUADRANTS: { key: Quadrant; title: string; short: string; hint: string; urgent: boolean; important: boolean }[] = [
  { key: "A", title: "Срочно и важно", short: "Сделать сейчас", hint: "дедлайны и кризисы — в фокус", urgent: true, important: true },
  { key: "B", title: "Важно, не срочно", short: "Запланировать", hint: "здесь растёт жизнь — дай время в календаре", urgent: false, important: true },
  { key: "C", title: "Срочно, не важно", short: "Ускорить", hint: "сделай быстро, коротко или делегируй", urgent: true, important: false },
  { key: "D", title: "Не срочно, не важно", short: "Убрать", hint: "шум — отложи или удали", urgent: false, important: false },
];
export const QUADRANT_LABEL: Record<Quadrant, string> = { A: "A · срочно и важно", B: "B · важно", C: "C · срочно", D: "D · шум" };

/** Срочно = дедлайн в ближайшие 3 дня (или уже прошёл), либо дело поставлено фокусом на сегодня. */
export const URGENT_DAYS = 3;
/** «Не срочно» для понижения A → B / C → D — до дедлайна больше недели или срока нет вовсе. */
export const CALM_DAYS = 7;

export function daysLeft(t: Pick<Task, "due">, today: string): number | null {
  return t.due?.date ? daysBetween(today, t.due.date) : null;
}

export function isUrgent(t: Pick<Task, "due" | "focusDate">, today: string): boolean {
  const d = daysLeft(t, today);
  return (d !== null && d <= URGENT_DAYS) || t.focusDate === today;
}

const whenLabel = (d: number) => (d < 0 ? `просрочено на ${-d} дн.` : d === 0 ? "дедлайн сегодня" : d === 1 ? "дедлайн завтра" : `дедлайн через ${d} дн.`);

/** Подсказка квадранта: только когда срочность по срокам разошлась с выбранным квадрантом. Важность не трогаем — её знает только человек. */
export function suggestQuadrant(t: Pick<Task, "priority" | "status" | "due" | "focusDate">, today: string): { to: Quadrant; reason: string } | null {
  if (!t.priority || t.status === "done") return null;
  const d = daysLeft(t, today);
  const urgent = isUrgent(t, today);
  if (t.priority === "B" && urgent) return { to: "A", reason: d !== null ? whenLabel(d) : "фокус сегодня" };
  if (t.priority === "D" && urgent) return { to: "C", reason: d !== null ? whenLabel(d) : "фокус сегодня" };
  const calm = !urgent && (d === null || d > CALM_DAYS);
  if (t.priority === "A" && calm) return { to: "B", reason: d === null ? "срока нет" : `до дедлайна ${d} дн.` };
  if (t.priority === "C" && calm) return { to: "D", reason: d === null ? "срока нет" : `до дедлайна ${d} дн.` };
  return null;
}

export type MatrixBuckets = Record<Quadrant | "none", Task[]>;

/** Раскладка открытых дел по квадрантам; внутри — по дедлайну (без срока — в конце), затем по порядку на доске. */
export function matrixBuckets(tasks: Task[]): MatrixBuckets {
  const out: MatrixBuckets = { A: [], B: [], C: [], D: [], none: [] };
  for (const t of tasks) if (t.status !== "done" && !t.deletedAt) out[t.priority ?? "none"].push(t);
  for (const k of Object.keys(out) as (keyof MatrixBuckets)[]) out[k].sort((a, b) => (a.due?.date ?? "9").localeCompare(b.due?.date ?? "9") || a.order - b.order);
  return out;
}
