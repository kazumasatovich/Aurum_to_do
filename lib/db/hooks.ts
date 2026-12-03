"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./index";
import { ensureSeededOffMain } from "./seed";

/** Ждём сид при первом запуске; пока не готово — показываем скелет. */
export function useDbReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => { let on = true; ensureSeededOffMain().finally(() => on && setReady(true)); return () => { on = false; }; }, []);
  return ready;
}

/** Всё для «Моего дня» одним live-query → одна перерисовка вместо шести (Dexie следит за всеми затронутыми таблицами). */
export const useTodayBundle = (today: string) => useLiveQuery(async () => {
  const [semester, rules, courses, attendance, tasks, categories] = await Promise.all([
    db.semesters.get("current"), db.classRules.toArray(), db.courses.toArray(),
    db.classAttendance.where("date").between(today, today, true, true).toArray(),
    db.tasks.filter((t) => !t.deletedAt).toArray(), db.categories.orderBy("order").toArray(),
  ]);
  return { semester, rules, courses, attendance, tasks, categories };
}, [today]);

export const useSemester = () => useLiveQuery(() => db.semesters.get("current"), []);
export const useCourses = () => useLiveQuery(() => db.courses.toArray(), []) ?? [];
export const useClassRules = () => useLiveQuery(() => db.classRules.toArray(), []) ?? [];
export const useAttendance = (from: string, to: string) => useLiveQuery(() => db.classAttendance.where("date").between(from, to, true, true).toArray(), [from, to]) ?? [];
export const useTasks = () => useLiveQuery(() => db.tasks.filter((t) => !t.deletedAt).toArray(), []) ?? [];
export const useCategories = () => useLiveQuery(() => db.categories.orderBy("order").toArray(), []) ?? [];
export const useHabits = () => useLiveQuery(() => db.habits.orderBy("order").toArray(), []) ?? [];
export const useHabitChecks = (from: string, to: string) => useLiveQuery(() => db.habitChecks.where("date").between(from, to, true, true).toArray(), [from, to]) ?? [];
export const useFinCategories = () => useLiveQuery(() => db.finCategories.orderBy("order").toArray(), []) ?? [];
export const useBudgetPlans = (month: string) => useLiveQuery(() => db.budgetPlans.where("month").equals(month).toArray(), [month]) ?? [];
export const useTransactions = () => useLiveQuery(() => db.transactions.filter((t) => !t.deletedAt).toArray(), []) ?? [];
export const useFinSettings = () => useLiveQuery(() => db.finSettings.get("default"), []);
export const useFunds = () => useLiveQuery(() => db.sinkingFunds.filter((f) => !f.archived).toArray(), []) ?? [];
export const useAttachments = (taskId: string) => useLiveQuery(() => db.attachments.where("taskId").equals(taskId).sortBy("createdAt"), [taskId]) ?? [];

/** Обложки карточек доски: первая картинка каждой задачи (превью, если есть) и сколько всего картинок. */
export function useImageCovers(taskIds: string[]) {
  const key = taskIds.join(",");
  return useLiveQuery(async () => {
    const rows = await db.attachments.where("taskId").anyOf(key ? key.split(",") : []).filter((a) => a.mime.startsWith("image/")).sortBy("createdAt");
    const m = new Map<string, { blob: Blob; count: number; name: string }>();
    for (const a of rows) { const cur = m.get(a.taskId); if (cur) cur.count++; else m.set(a.taskId, { blob: a.thumb ?? a.blob, count: 1, name: a.name }); }
    return m;
  }, [key]);
}

export const SPORT_SETTING = "ui.showSport";
export const useSportEnabled = () => useLiveQuery(async () => (await db.settings.get(SPORT_SETTING))?.value === true, []);

/** Произвольная настройка из таблицы settings (JSON-значение) с дефолтом. */
export function useSetting<T>(key: string, fallback: T): T {
  const row = useLiveQuery(() => db.settings.get(key), [key]);
  return (row?.value as T | undefined) ?? fallback;
}
