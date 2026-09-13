import { describe, expect, it } from "vitest";
import type { TrainingSession, TrainingSettings } from "@/lib/db/types";
import { plannedWorkouts } from "@/lib/training/plan";
import { DEFAULT_TRAINING } from "@/lib/training/store";
import { PROGRAM } from "@/lib/training/data/program";
import { plannedSets, suggestWeight, currentWeek, dayDurationMin } from "@/lib/training/training";

const settings: TrainingSettings = { ...DEFAULT_TRAINING, cycleStart: "2026-09-14", trainingDays: [1, 3, 5] };

describe("training: мезоцикл перенесён из massanabor", () => {
  it("план на неделю: 3 тренировки A→B→C в дни из настроек, неделя 1", () => {
    const w = plannedWorkouts(settings, [], "2026-09-14", "2026-09-20");
    expect(w.map((x) => `${x.date}:${x.day}:${x.week}`)).toEqual(["2026-09-14:A:1", "2026-09-16:B:1", "2026-09-18:C:1"]);
  });
  it("после трёх завершённых — неделя 2 и ротация продолжается с A", () => {
    const done = (id: number, date: string, day: TrainingSession["day"]): TrainingSession => ({ id, date, day, week: 1, startedAt: id, finishedAt: id * 10, note: "", feeling: 4 });
    const sessions = [done(1, "2026-09-14", "A"), done(2, "2026-09-16", "B"), done(3, "2026-09-18", "C")];
    expect(currentWeek(settings, sessions)).toBe(2);
    const w = plannedWorkouts(settings, sessions, "2026-09-21", "2026-09-27");
    expect(w.map((x) => `${x.day}:${x.week}`)).toEqual(["A:2", "B:2", "C:2"]);
  });
  it("прогрессия: верх диапазона взят во всех подходах → +2,5 кг (верх тела)", () => {
    const bench = PROGRAM[0].exercises[0];
    const s = suggestWeight(bench, [{ date: "2026-09-14", week: 1, weight: 75, reps: [8, 8, 8, 8] }], 2);
    expect(s.weight).toBe(77.5); expect(s.bumped).toBe(true);
    const s2 = suggestWeight(bench, [{ date: "2026-09-14", week: 1, weight: 75, reps: [8, 7, 7, 6] }], 2);
    expect(s2.weight).toBe(75); expect(s2.bumped).toBe(false);
  });
  it("объём: неделя 3 добавляет подход упражнениям №1–2; разгрузка (6) — половина", () => {
    const ex1 = PROGRAM[0].exercises[0], ex3 = PROGRAM[0].exercises[2];
    expect(plannedSets(ex1, 3)).toBe(ex1.sets + 1);
    expect(plannedSets(ex3, 3)).toBe(ex3.sets);
    expect(plannedSets(ex1, 6)).toBe(Math.max(1, Math.floor(ex1.sets * 0.5)));
    expect(dayDurationMin("A", 1)).toBeGreaterThan(40);
  });
});
