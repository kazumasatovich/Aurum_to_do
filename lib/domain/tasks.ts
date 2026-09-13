// Дедлайны и прогресс по подзадачам — механика 1:1 из Excel «Планер дел».
import type { ISODate, Task } from "@/lib/db/types";
import { addISODays, daysBetween, mondayOf } from "./dates";

export type DeadlineTone = "overdue" | "today" | "week" | "later" | "none";

export function deadlineTone(due: ISODate | undefined, today: ISODate, done = false): DeadlineTone {
  if (!due || done) return "none";
  if (due < today) return "overdue";
  if (due === today) return "today";
  const sunday = addISODays(mondayOf(today), 6);
  if (due <= sunday) return "week";
  return "later";
}

const plural = (n: number, one: string, few: string, many: string) => {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
};
const DAYS_SHORT = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];

/** Текст бейджа — цвет никогда не единственный носитель смысла. */
export function deadlineLabel(due: ISODate | undefined, today: ISODate, done = false): string {
  const tone = deadlineTone(due, today, done);
  if (tone === "none") return done ? "Готово" : "Без срока";
  const d = daysBetween(today, due!);
  if (tone === "overdue") return `Просрочено ${-d} ${plural(-d, "день", "дня", "дней")}`;
  if (tone === "today") return "Сегодня";
  if (d === 1) return "Завтра";
  if (tone === "week") return `До ${DAYS_SHORT[daysBetween(mondayOf(due!), due!)]}`;
  return `через ${d} ${plural(d, "день", "дня", "дней")}`;
}

export interface Progress { done: number; total: number; ratio: number }

/** Прогресс = готово/всего подзадач; без подзадач → 1 при «Готово», иначе 0. */
export function taskProgress(task: Task, children: Task[]): Progress {
  const kids = children.filter((c) => c.parentId === task.id && !c.deletedAt);
  if (kids.length === 0) return { done: task.status === "done" ? 1 : 0, total: 0, ratio: task.status === "done" ? 1 : 0 };
  const done = kids.filter((c) => c.status === "done").length;
  return { done, total: kids.length, ratio: done / kids.length };
}

export interface TasksSummary { total: number; done: number; avgProgress: number; overdue: number; subtasksByStatus: Record<Task["status"], number> }

/** Плитки «Планера дел»: всего дел, выполнено, средний прогресс (Σ готово / Σ всего), просрочено. */
export function tasksSummary(all: Task[], today: ISODate): TasksSummary {
  const live = all.filter((t) => !t.deletedAt);
  const tops = live.filter((t) => !t.parentId);
  const subs = live.filter((t) => t.parentId);
  let sumDone = 0, sumTotal = 0;
  // как в Excel: дела без подзадач в средний прогресс не входят (H = I = 0)
  for (const t of tops) { const p = taskProgress(t, subs); if (p.total) { sumDone += p.done; sumTotal += p.total; } }
  const subtasksByStatus = { todo: 0, doing: 0, done: 0, deferred: 0 } as Record<Task["status"], number>;
  for (const s of subs) subtasksByStatus[s.status]++;
  return {
    total: tops.length,
    done: tops.filter((t) => t.status === "done").length,
    avgProgress: sumTotal ? sumDone / sumTotal : 0,
    overdue: tops.filter((t) => t.due && t.due.date < today && t.status !== "done").length,
    subtasksByStatus,
  };
}

export const daysLeft = (task: Task, today: ISODate) => (task.status === "done" ? "готово" : task.due ? daysBetween(today, task.due.date) : null);
