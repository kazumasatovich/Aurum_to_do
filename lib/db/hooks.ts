"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./index";
import { ensureSeeded } from "./seed";

/** Ждём сид при первом запуске; пока не готово — показываем скелет. */
export function useDbReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => { let on = true; ensureSeeded().finally(() => on && setReady(true)); return () => { on = false; }; }, []);
  return ready;
}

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
export const useAttachments = (taskId: string) => useLiveQuery(() => db.attachments.where("taskId").equals(taskId).toArray(), [taskId]) ?? [];
