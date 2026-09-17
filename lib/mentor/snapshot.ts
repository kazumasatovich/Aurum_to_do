"use client";
// Снимок состояния для ментора: компактный текст (~3–5k токенов) из IndexedDB — задачи, неделя пар, привычки, фокус, рефлексия, финансы, тренировки.
import { db } from "@/lib/db";
import { addISODays, fmtDay, mondayOf, todayISO } from "@/lib/domain/dates";
import { expandRules, freeWindows } from "@/lib/domain/schedule";
import { deadlineLabel, deadlineTone, taskProgress } from "@/lib/domain/tasks";
import { plannedWorkouts } from "@/lib/training/plan";
import { DEFAULT_TRAINING } from "@/lib/training/store";
import type { TrainingSettings } from "@/lib/db/types";

export async function buildSnapshot(): Promise<string> {
  const today = todayISO();
  const monday = mondayOf(today), sunday = addISODays(monday, 6), nextSunday = addISODays(monday, 13);
  const [tasks, categories, semester, rules, courses, attendance, habits, checks, pomodoros, journal, finSettings, txs, plans, finCats, trSessions, trSettingsRows] = await Promise.all([
    db.tasks.filter((t) => !t.deletedAt).toArray(), db.categories.toArray(), db.semesters.get("current"), db.classRules.toArray(), db.courses.toArray(),
    db.classAttendance.where("date").between(today, nextSunday, true, true).toArray(), db.habits.toArray(), db.habitChecks.where("date").between(monday, sunday, true, true).toArray(),
    db.pomodoros.where("date").between(addISODays(today, -6), today, true, true).toArray(), db.settings.where("key").startsWith("journal:").toArray(),
    db.finSettings.get("default"), db.transactions.filter((t) => t.date.startsWith(today.slice(0, 7))).toArray(), db.budgetPlans.where("month").equals(today.slice(0, 7)).toArray(), db.finCategories.toArray(),
    db.trSessions.toArray(), db.settings.where("key").startsWith("training.").toArray(),
  ]);
  const cat = new Map(categories.map((c) => [c.id, c.name]));
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const tops = tasks.filter((t) => !t.parentId);
  const line = (t: (typeof tasks)[number]) => {
    const p = taskProgress(t, tasks); const kids = tasks.filter((k) => k.parentId === t.id);
    const deps = (t.deps ?? []).map((d) => `${d.kind === "after" ? "после" : "часть"}:${byId.get(d.taskId)?.title ?? "?"}`).join(", ");
    return `- [${t.id}] ${t.kind === "goal" ? "ЦЕЛЬ " : ""}«${t.title}» · ${t.status}${t.focus ? " · ФОКУС" : ""}${t.priority ? ` · приоритет ${t.priority}` : ""}${t.categoryId ? ` · ${cat.get(t.categoryId) ?? ""}` : ""}${t.due ? ` · дедлайн ${t.due.date} (${deadlineLabel(t.due.date, today)}${deadlineTone(t.due.date, today) === "overdue" ? ", ПРОСРОЧЕНО" : ""})` : " · без дедлайна"}${kids.length ? ` · подзадачи ${p.done}/${p.total}: ${kids.map((k) => `${k.status === "done" ? "✓" : "○"} ${k.title}`).join("; ")}` : ""}${deps ? ` · связи: ${deps}` : ""}${t.notes ? ` · заметка: ${t.notes.slice(0, 120)}` : ""}`;
  };
  const open = tops.filter((t) => t.status !== "done");
  const done7 = tops.filter((t) => t.status === "done" && (t.completedAt ?? "") >= addISODays(today, -7));
  const occ = semester ? expandRules(rules, today, nextSunday, semester.parityAnchor, { attendance }) : [];
  const courseTitle = new Map(courses.map((c) => [c.code, c.title]));
  const byDay = new Map<string, typeof occ>(); for (const o of occ) byDay.set(o.date, [...(byDay.get(o.date) ?? []), o]);
  const days: string[] = [];
  for (let i = 0; i < 14; i++) { const d = addISODays(today, i); const list = byDay.get(d) ?? []; const w = list.length ? freeWindows(list, "08:00", "23:00").filter((x) => x.minutes >= 60).map((x) => `${x.start}–${x.end}`).join(", ") : "весь день"; days.push(`- ${fmtDay(d, "EEEEEE d MMM")}: ${list.length ? list.map((o) => `${o.start} ${courseTitle.get(o.courseCode) ?? o.courseCode} (${o.kind}${o.attendance === "skipping" ? ", не пойду" : ""})`).join("; ") : "пар нет"} · окна: ${w}`); }
  const habitLines = habits.filter((h) => !h.archived).map((h) => `- ${h.name}: ${checks.filter((c) => c.habitId === h.id).length}/7 на этой неделе${h.taskId ? ` → цель «${byId.get(h.taskId)?.title ?? "?"}»` : ""}`);
  const focusMin = pomodoros.filter((p) => p.kind === "focus").reduce((a, p) => a + p.minutes, 0);
  const journalLines = journal.map((j) => ({ d: j.key.slice(8), v: j.value as { mood?: number; wins?: string; blockers?: string; thoughts?: string } | string })).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 5)
    .map(({ d, v }) => typeof v === "string" ? `- ${d}: ${v.slice(0, 160)}` : `- ${d}: настроение ${v.mood ?? "—"}/5${v.wins ? ` · получилось: ${v.wins.slice(0, 100)}` : ""}${v.blockers ? ` · мешало: ${v.blockers.slice(0, 100)}` : ""}${v.thoughts ? ` · мысли: ${v.thoughts.slice(0, 120)}` : ""}`);
  const income = txs.filter((t) => t.type === "income").reduce((a, t) => a + t.amount, 0), expense = txs.filter((t) => t.type === "expense").reduce((a, t) => a + t.amount, 0);
  const planExp = plans.filter((p) => { const g = finCats.find((c) => c.id === p.categoryId)?.group; return g === "needs" || g === "wants"; }).reduce((a, p) => a + p.planned, 0);
  const balance = (finSettings?.accounts ?? []).reduce((a, x) => a + x.balance, 0);
  const trS = { ...DEFAULT_TRAINING } as TrainingSettings; for (const r of trSettingsRows) { const k = r.key.slice(9) as keyof TrainingSettings; if (k in trS) (trS as unknown as Record<string, unknown>)[k] = r.value; }
  const finishedWeek = trSessions.filter((s) => s.finishedAt && s.date >= monday && s.date <= sunday).length;
  const planned = plannedWorkouts(trS, trSessions, today, addISODays(today, 6)).map((w) => `${fmtDay(w.date, "EEEEEE d")} день ${w.day}${w.done ? " ✓" : w.skipped ? " ✗" : ""}`).join(", ");

  return [
    `Сегодня: ${fmtDay(today, "EEEE, d MMMM yyyy")} (${today}). Неделя: ${monday}…${sunday}.`,
    `\n## Открытые дела (${open.length}) — id в квадратных скобках, используй их в предложениях`, ...open.map(line),
    done7.length ? `\n## Закрыто за 7 дней (${done7.length})\n${done7.map((t) => `- «${t.title}»`).join("\n")}` : "",
    `\n## Категории: ${categories.map((c) => c.name).join(", ")}`,
    `\n## Пары и свободные окна на 14 дней`, ...days,
    `\n## Привычки (неделя)`, ...(habitLines.length ? habitLines : ["- привычек нет"]),
    `\n## Фокус: ${Math.round(focusMin)} мин помидоров за 7 дней (${pomodoros.filter((p) => p.completed).length} завершённых)`,
    journalLines.length ? `\n## Рефлексия (последние записи)\n${journalLines.join("\n")}` : "",
    `\n## Финансы (${today.slice(0, 7)}): доходы ${Math.round(income)} ₽, расходы ${Math.round(expense)} ₽, план расходов ${Math.round(planExp)} ₽, на счетах ${Math.round(balance)} ₽`,
    `\n## Тренировки: неделя ${finishedWeek}/3 сделано; план на 7 дней: ${planned || "—"}`,
  ].filter(Boolean).join("\n");
}
