// Умные подсказки «Моего дня»: чистая функция от состояния дня → до трёх коротких советов с действием.
import type { Task } from "@/lib/db/types";
import type { Window } from "@/lib/domain/schedule";
import { addISODays, hhmmToMinutes } from "@/lib/domain/dates";
import { deadlineTone, taskProgress } from "@/lib/domain/tasks";

export type HintAction =
  | { kind: "schedule"; taskId: string; date: string; start: string; end: string; label: string }
  | { kind: "reschedule-overdue"; taskIds: string[]; date: string; label: string }
  | { kind: "focus"; taskId?: string; label: string }
  | { kind: "open-board"; label: string };
export interface Hint { id: string; tone: "info" | "warn" | "plasma"; text: string; action?: HintAction }

export interface HintInput { today: string; minutes: number; tasks: Task[]; windows: Window[]; focusMinToday: number; wipLimit?: number }

const daysTo = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export function buildHints({ today, minutes, tasks, windows, focusMinToday, wipLimit = 3 }: HintInput): Hint[] {
  const out: Hint[] = [];
  const tops = tasks.filter((t) => !t.parentId && !t.deletedAt);
  const open = tops.filter((t) => t.status !== "done");
  const overdue = open.filter((t) => deadlineTone(t.due?.date, today) === "overdue");
  const tomorrow = addISODays(today, 1);
  // 1. Просроченное — перенести одним махом
  if (overdue.length) out.push({ id: "overdue", tone: "warn", text: `Просрочено ${overdue.length}: самое старое — «${[...overdue].sort((a, b) => a.due!.date.localeCompare(b.due!.date))[0].title}». Не тащи хвост — перенеси на завтра и сделай первым.`, action: { kind: "reschedule-overdue", taskIds: overdue.map((t) => t.id), date: tomorrow, label: "Перенести на завтра" } });
  // 2. Скорый дедлайн без слота + свободное окно сегодня
  const futureWindows = windows.filter((w) => hhmmToMinutes(w.end) - Math.max(minutes, hhmmToMinutes(w.start)) >= 60);
  const soon = open.filter((t) => t.due && !t.slot && daysTo(today, t.due.date) >= 0 && daysTo(today, t.due.date) <= 2).sort((a, b) => a.due!.date.localeCompare(b.due!.date));
  if (soon.length && futureWindows.length) {
    const w = futureWindows[0]; const t = soon[0];
    const start = Math.max(minutes + 5, hhmmToMinutes(w.start)); const end = Math.min(hhmmToMinutes(w.end), start + 60);
    const d = daysTo(today, t.due!.date);
    out.push({ id: `soon-${t.id}`, tone: "plasma", text: `«${t.title}» — дедлайн ${d === 0 ? "сегодня" : d === 1 ? "завтра" : "через 2 дня"}. Есть окно ${w.start}–${w.end}: поставь час в календарь.`, action: { kind: "schedule", taskId: t.id, date: today, start: hhmm(start), end: hhmm(end), label: `В ${hhmm(start)}` } });
  }
  // 3. Дедлайн сегодня с незакрытыми подзадачами
  for (const t of open.filter((t) => t.due?.date === today)) {
    const p = taskProgress(t, tasks);
    if (p.total > 0 && p.done < p.total) { out.push({ id: `today-${t.id}`, tone: "warn", text: `Сегодня дедлайн «${t.title}», закрыто ${p.done} из ${p.total} подзадач — начни с самой короткой.`, action: { kind: "focus", taskId: t.id, label: "Фокус 25 мин" } }); break; }
  }
  // 4. WIP
  const doing = open.filter((t) => t.status === "doing");
  const focused = doing.filter((t) => t.focus).length;
  if (doing.length > wipLimit && focused === 0) out.push({ id: "wip", tone: "info", text: `В работе ${doing.length} задач и ни одной в фокусе — отметь звездой до ${wipLimit} главных на доске, остальные пусть ждут.`, action: { kind: "open-board", label: "Открыть доску" } });
  // 5. Ни одного помидора после 14:00 при открытых дедлайнах
  if (minutes >= 14 * 60 && minutes < 22 * 60 && focusMinToday === 0 && open.some((t) => t.due)) {
    const t = open.filter((t) => t.due).sort((a, b) => a.due!.date.localeCompare(b.due!.date))[0];
    out.push({ id: "no-focus", tone: "info", text: `Сегодня ещё ни минуты фокуса. 25 минут по «${t.title}» — и день уже не пустой.`, action: { kind: "focus", taskId: t.id, label: "Старт" } });
  }
  // 6. Большое окно и незапланированные дела
  const big = futureWindows.find((w) => hhmmToMinutes(w.end) - Math.max(minutes, hhmmToMinutes(w.start)) >= 120);
  const unscheduled = open.filter((t) => !t.slot && t.status !== "deferred");
  if (big && unscheduled.length && !out.some((h) => h.id.startsWith("soon-"))) {
    const t = unscheduled.sort((a, b) => (a.due?.date ?? "9").localeCompare(b.due?.date ?? "9"))[0];
    const start = Math.max(minutes + 5, hhmmToMinutes(big.start));
    out.push({ id: `big-${t.id}`, tone: "plasma", text: `Окно ${big.start}–${big.end} свободно — хватит на «${t.title}» целиком.`, action: { kind: "schedule", taskId: t.id, date: today, start: hhmm(start), end: hhmm(Math.min(hhmmToMinutes(big.end), start + 90)), label: `В ${hhmm(start)}` } });
  }
  return out.slice(0, 3);
}
