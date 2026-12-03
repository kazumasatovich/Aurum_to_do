"use client";
// Данные модуля «Тренировки»: настройки в settings (ключи training.*), сессии/подходы в trSessions/trSets.
import { useSportEnabled } from "@/lib/db/hooks";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import type { BodyWeight, Measurement, NutritionDay, TrainingDayId, TrainingSession, TrainingSet, TrainingSettings } from "@/lib/db/types";
import { todayISO } from "@/lib/domain/dates";
import { PROGRAM } from "./data/program";
import { RATION, type FoodItem } from "./data/nutrition";
import { plannedSets, plannedRir } from "./training";
import { plannedWorkouts } from "./plan";

export const DEFAULT_TRAINING: TrainingSettings = {
  cycleStart: todayISO(), trainingDays: [1, 3, 5], weightKg: 72.2, bodyFatPct: 14, heightCm: 172, activityFactor: 1.5, surplusPct: 12,
  timerSound: true, timerVibrate: true, timerVolume: 1, mesocycle: 1, startWeights: {}, gymReminder: true, skippedDates: [],
};
const KEYS = Object.keys(DEFAULT_TRAINING) as (keyof TrainingSettings)[];

export function useTrainingSettings(): TrainingSettings {
  const rows = useLiveQuery(() => db.settings.where("key").startsWith("training.").toArray(), []);
  const s = { ...DEFAULT_TRAINING } as TrainingSettings;
  for (const r of rows ?? []) { const k = r.key.slice("training.".length) as keyof TrainingSettings; if (KEYS.includes(k)) (s as unknown as Record<string, unknown>)[k] = r.value; }
  return s;
}
export const setTrainingSetting = <K extends keyof TrainingSettings>(key: K, value: TrainingSettings[K]) => db.settings.put({ key: `training.${key}`, value });

export const useSessions = () => useLiveQuery(() => db.trSessions.orderBy("date").toArray(), []) ?? [];
export const useSets = () => useLiveQuery(() => db.trSets.toArray(), []) ?? [];
export const useSessionSets = (sessionId: number | null) => useLiveQuery(() => (sessionId === null ? Promise.resolve([] as TrainingSet[]) : db.trSets.where("sessionId").equals(sessionId).toArray()), [sessionId]) ?? [];
export const useActiveSession = () => useLiveQuery(() => db.trSessions.filter((s) => s.finishedAt === null).first(), []);
export const useBodyWeights = () => useLiveQuery(() => db.trBodyWeights.orderBy("date").toArray(), []) ?? [];
export const useMeasurements = () => useLiveQuery(() => db.trMeasurements.orderBy("date").toArray(), []) ?? [];
export const useNutritionDay = (date: string) => useLiveQuery(() => db.trNutrition.get(date), [date]);

/** Начать тренировку: создаём сессию и заготовки подходов по плану недели. */
export async function startSession(day: TrainingDayId, week: number, date = todayISO()) {
  // Как в оригинале: дата старта цикла фиксируется первой тренировкой, иначе «сегодня» уплывает каждый день
  if (!(await db.settings.get("training.cycleStart"))) await db.settings.put({ key: "training.cycleStart", value: date });
  return db.transaction("rw", [db.trSessions, db.trSets], async () => {
    const id = await db.trSessions.add({ date, day, week, startedAt: Date.now(), finishedAt: null, note: "", feeling: null } as TrainingSession);
    const exercises = PROGRAM.find((d) => d.id === day)?.exercises ?? [];
    const rows: Omit<TrainingSet, "id">[] = [];
    for (const ex of exercises) for (let i = 0; i < plannedSets(ex, week); i++) rows.push({ sessionId: id, exerciseId: ex.id, setIndex: i, weight: null, reps: null, rir: plannedRir(ex, week), done: 0, updatedAt: Date.now() });
    await db.trSets.bulkAdd(rows as TrainingSet[]);
    return id;
  });
}

export const updateSet = (id: number, patch: Partial<TrainingSet>) => db.trSets.update(id, { ...patch, updatedAt: Date.now() });
export const addSet = async (sessionId: number, exerciseId: string, rir: number | null) => {
  const existing = await db.trSets.where("[sessionId+exerciseId]").equals([sessionId, exerciseId]).toArray();
  const idx = existing.reduce((m, s) => Math.max(m, s.setIndex), -1) + 1;
  return db.trSets.add({ sessionId, exerciseId, setIndex: idx, weight: null, reps: null, rir, done: 0, updatedAt: Date.now() } as TrainingSet);
};
export const removeSet = (id: number) => db.trSets.delete(id);
export const finishSession = (id: number, feeling: number | null, note: string) => db.trSessions.update(id, { finishedAt: Date.now(), feeling, note });
export const discardSession = (id: number) => db.transaction("rw", [db.trSessions, db.trSets], async () => { await db.trSets.where("sessionId").equals(id).delete(); await db.trSessions.delete(id); });
export const deleteSession = discardSession;

/** Отметить/снять «пропущена» для даты (календарь). Ротацию A→B→C не двигает. */
export async function toggleSkipped(date: string) {
  const row = await db.settings.get("training.skippedDates");
  const list = new Set((row?.value as string[] | undefined) ?? []);
  if (list.has(date)) list.delete(date); else list.add(date);
  await db.settings.put({ key: "training.skippedDates", value: [...list].sort() });
}

/** Быстрая отметка «выполнена» задним числом — сессия без подходов (тоннаж 0), закрыта сразу. */
export async function logQuickSession(date: string, day: TrainingDayId, week: number) {
  if (!(await db.settings.get("training.cycleStart"))) await db.settings.put({ key: "training.cycleStart", value: date });
  const at = Date.parse(`${date}T12:00:00`);
  const row = await db.settings.get("training.skippedDates");
  const list = ((row?.value as string[] | undefined) ?? []).filter((d) => d !== date);
  await db.settings.put({ key: "training.skippedDates", value: list });
  return db.trSessions.add({ date, day, week, startedAt: at, finishedAt: at + 60 * 60_000, note: "отмечено задним числом", feeling: null } as TrainingSession);
}

/** Есть ли у сессии записанные подходы (быстрые отметки — без них). */
export const sessionHasSets = (id: number) => db.trSets.where("sessionId").equals(id).count().then((n) => n > 0);

/** Начать новый мезоцикл сегодня: номер +1, старт цикла = сегодня (как в оригинале). */
export async function startNewMesocycle(current: number) {
  await db.settings.put({ key: "training.cycleStart", value: todayISO() });
  await db.settings.put({ key: "training.mesocycle", value: current + 1 });
}
export const putBodyWeight = (date: string, kg: number) => db.trBodyWeights.put({ date, kg });
export const putMeasurement = (m: Measurement) => db.trMeasurements.put(m);
export async function updateNutrition(date: string, patch: Partial<NutritionDay>) {
  const cur = (await db.trNutrition.get(date)) ?? { date, eaten: [], extraKcal: 0, water: 0 };
  return db.trNutrition.put({ ...cur, ...patch });
}

/** Импорт бэкапа приложения «Массанабор» (format 1): sessions/sets с перенумерацией id. */
export async function importMassanaborBackup(json: unknown) {
  const b = json as { app?: string; sessions?: TrainingSession[]; sets?: TrainingSet[]; bodyWeights?: BodyWeight[]; measurements?: Measurement[]; nutrition?: NutritionDay[]; settings?: { key: string; value: unknown }[] };
  if (b.app !== "massanabor") throw new Error("Это не бэкап приложения «Массанабор»");
  const idMap = new Map<number, number>();
  let sessions = 0, sets = 0;
  await db.transaction("rw", [db.trSessions, db.trSets, db.trBodyWeights, db.trMeasurements, db.trNutrition, db.settings], async () => {
    for (const s of b.sessions ?? []) {
      const dup = await db.trSessions.where("date").equals(s.date).filter((x) => x.day === s.day && x.startedAt === s.startedAt).first();
      if (dup) { idMap.set(s.id, dup.id); continue; }
      const { id, ...rest } = s;
      const nid = await db.trSessions.add(rest as TrainingSession);
      idMap.set(id, nid); sessions++;
    }
    for (const st of b.sets ?? []) {
      const sid = idMap.get(st.sessionId); if (sid === undefined) continue;
      const exists = await db.trSets.where("[sessionId+exerciseId]").equals([sid, st.exerciseId]).filter((x) => x.setIndex === st.setIndex).first();
      if (exists) continue;
      const { id: _drop, ...rest } = st; void _drop;
      await db.trSets.add({ ...rest, sessionId: sid } as TrainingSet); sets++;
    }
    if (b.bodyWeights?.length) await db.trBodyWeights.bulkPut(b.bodyWeights);
    if (b.measurements?.length) await db.trMeasurements.bulkPut(b.measurements);
    if (b.nutrition?.length) await db.trNutrition.bulkPut(b.nutrition);
    for (const s of b.settings ?? []) if (KEYS.includes(s.key as keyof TrainingSettings)) await db.settings.put({ key: `training.${s.key}`, value: s.value });
  });
  return { sessions, sets };
}

/** Плановые тренировки в диапазоне — для «Моего дня» и календаря. */
export function usePlannedWorkouts(from: string, to: string) {
  const settings = useTrainingSettings();
  const sessions = useSessions();
  const enabled = useSportEnabled();
  return enabled ? plannedWorkouts(settings, sessions, from, to) : [];
}

// ---------- Рацион: пользовательская правка плана ----------
/** Текущий рацион: settings `training.ration` (полный список) либо план из данных. */
export const useRation = (): FoodItem[] => useLiveQuery(async () => ((await db.settings.get("training.ration"))?.value as FoodItem[] | undefined) ?? RATION, []) ?? RATION;
export const saveRation = (items: FoodItem[]) => db.settings.put({ key: "training.ration", value: items });
export const resetRation = () => db.settings.delete("training.ration");
export async function upsertFood(item: FoodItem) {
  const cur = ((await db.settings.get("training.ration"))?.value as FoodItem[] | undefined) ?? RATION;
  const i = cur.findIndex((f) => f.id === item.id);
  await saveRation(i >= 0 ? cur.map((f, j) => (j === i ? item : f)) : [...cur, item]);
}
export async function removeFood(id: string) {
  const cur = ((await db.settings.get("training.ration"))?.value as FoodItem[] | undefined) ?? RATION;
  await saveRation(cur.filter((f) => f.id !== id));
}
