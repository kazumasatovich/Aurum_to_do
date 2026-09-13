// Первый запуск: заполняем IndexedDB из seed-файлов (расписание группы 5382, финансовый планер).
import { db } from "./index";
import { DEFAULT_CATEGORIES, mapFinance, mapPlanner, mapSchedule, type FinanceSeed, type ScheduleSeed } from "@/lib/seed/mappers";
import { todayISO } from "@/lib/domain/dates";

export const SEED_VERSION = 4;

/** Как ensureSeeded, но тяжёлую часть выполняет Web Worker (главный поток свободен для первой отрисовки). Фолбэк — inline. */
export async function ensureSeededOffMain(): Promise<boolean> {
  const marker = await db.settings.get("seed.version");
  if (((marker?.value as number | undefined) ?? 0) >= SEED_VERSION) return false;
  if (typeof Worker === "undefined") return ensureSeeded();
  return new Promise<boolean>((resolve) => {
    let w: Worker;
    // Воркер собран отдельно (scripts/build-worker.mjs → public/workers/seed.js): new Worker(new URL(...)) вешает next build.
    try { w = new Worker("/workers/seed.js"); } catch { resolve(ensureSeeded()); return; }
    const fallback = () => { w.terminate(); resolve(ensureSeeded()); };
    w.onmessage = (e: MessageEvent<{ ok: boolean; seeded?: boolean }>) => { w.terminate(); if (e.data.ok) resolve(Boolean(e.data.seeded)); else resolve(ensureSeeded()); };
    w.onerror = fallback;
    w.postMessage("seed");
  });
}

export async function ensureSeeded(): Promise<boolean> {
  const marker = await db.settings.get("seed.version");
  const current = (marker?.value as number | undefined) ?? 0;
  if (current >= SEED_VERSION) return false;
  if (current > 0) { await migrate(current); return true; }
  const now = new Date().toISOString();
  // Сид-данные грузятся отдельным чанком только при первом запуске — не тянем ~50 кБ в каждый маршрут.
  const [{ default: scheduleSeed }, { default: financeSeed }] = await Promise.all([
    import("@/data/schedule/leti-5382-2026-autumn.json"),
    import("@/data/finance/planner-import.json"),
  ]);
  const { semester, courses, rules } = mapSchedule(scheduleSeed as unknown as ScheduleSeed);
  const fin = mapFinance(financeSeed as unknown as FinanceSeed, now);
  const planner = mapPlanner(financeSeed as unknown as FinanceSeed, now, todayISO());
  await db.transaction("rw", [db.semesters, db.courses, db.classRules, db.categories, db.tasks, db.habits, db.habitChecks,
    db.finCategories, db.budgetPlans, db.transactions, db.sinkingFunds, db.finSettings, db.settings], async () => {
    await db.semesters.put(semester);
    if ((await db.courses.count()) === 0) await db.courses.bulkPut(courses);
    if ((await db.classRules.count()) === 0) await db.classRules.bulkPut(rules);
    await db.categories.bulkPut(DEFAULT_CATEGORIES);
    if ((await db.tasks.count()) === 0) await db.tasks.bulkPut(planner.tasks);
    if ((await db.habits.count()) === 0) { await db.habits.bulkPut(planner.habits); await db.habitChecks.bulkPut(planner.habitChecks); }
    await db.finCategories.bulkPut(fin.finCategories);
    await db.budgetPlans.bulkPut(fin.budgetPlans);
    if ((await db.transactions.count()) === 0) await db.transactions.bulkPut(fin.transactions);
    if ((await db.sinkingFunds.count()) === 0) await db.sinkingFunds.bulkPut(fin.funds);
    await db.finSettings.put(fin.finSettings);
    await db.settings.put({ key: "seed.version", value: SEED_VERSION });
    await db.settings.put({ key: "profile.theme", value: "dark" });
  });
  return true;
}

/** Инкрементальные миграции пользовательских данных между версиями сида (ничего не перезаписывают, только дополняют). */
async function migrate(from: number) {
  await db.transaction("rw", [db.courses, db.classRules, db.categories, db.settings], async () => {
    if (from < 4) {
      // 13.09: ТПО — не трек пользователя; категория «Другое»
      await db.courses.update("ТПО", { enabled: false });
      await db.classRules.where("courseCode").equals("ТПО").modify({ enabled: false });
      for (const c of DEFAULT_CATEGORIES) if (!(await db.categories.get(c.id))) await db.categories.add(c);
    }
    await db.settings.put({ key: "seed.version", value: SEED_VERSION });
  });
}
