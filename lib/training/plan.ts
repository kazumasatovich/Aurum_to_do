// Плановые тренировки для календаря и «Моего дня»: дни из настроек × ротация A→B→C от последней завершённой.
import type { TrainingDayId, TrainingSession, TrainingSettings } from "@/lib/db/types";
import { addISODays, daysBetween, weekdayOf } from "@/lib/domain/dates";
import { DAY_ORDER } from "./data/program";
import { currentWeek, dayDurationMin, nextDayId } from "./training";

export interface PlannedWorkout { date: string; day: TrainingDayId; week: number; durationMin: number; done: boolean; sessionId?: number; skipped?: boolean }

export function plannedWorkouts(settings: TrainingSettings, sessions: TrainingSession[], from: string, to: string): PlannedWorkout[] {
  const out: PlannedWorkout[] = [];
  const finished = sessions.filter((s) => s.finishedAt !== null);
  const byDate = new Map(sessions.map((s) => [s.date, s]));
  const skipped = new Set(settings.skippedDates ?? []);
  let day = nextDayId(finished);
  let week = currentWeek(settings, sessions);
  let doneInWeek = finished.filter((s) => s.date >= settings.cycleStart).length % 3;
  for (let i = 0; i <= daysBetween(from, to); i++) {
    const date = addISODays(from, i);
    const existing = byDate.get(date);
    if (existing) { out.push({ date, day: existing.day, week: existing.week, durationMin: dayDurationMin(existing.day, existing.week), done: existing.finishedAt !== null, sessionId: existing.id }); continue; }
    if (date < settings.cycleStart) continue;
    const wd = weekdayOf(date) + 1; // 1..7
    if (!settings.trainingDays.includes(wd)) continue;
    out.push({ date, day, week, durationMin: dayDurationMin(day, week), done: false, skipped: skipped.has(date) });
    day = DAY_ORDER[(DAY_ORDER.indexOf(day) + 1) % DAY_ORDER.length];
    doneInWeek++;
    if (doneInWeek >= 3) { doneInWeek = 0; week = Math.min(week + 1, 6); }
  }
  return out;
}
