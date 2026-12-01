// Первый запуск: заполняем IndexedDB из seed-файлов (расписание группы 5382, финансовый планер).
import { db } from "./index";
import type { FinGroup, PayMethod, TxType } from "./types";
import { DEFAULT_CATEGORIES, mapFinance, mapPlanner, mapSchedule, type FinanceSeed, type ScheduleSeed } from "@/lib/seed/mappers";
import { todayISO } from "@/lib/domain/dates";

export const SEED_VERSION = 6;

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
  // Свежая база должна выглядеть как мигрированная: июль/август из Excel убираем, сентябрь — из выписки (иначе новая установка exe/apk показывала старый план)
  await applyBankSeptember();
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
  if (from < 6) await applyBankSeptember(); // v6: план сентября тоже целиком из выписки (v5 оставлял строки августовского плана)
}

/** 17.09: полноценный учёт начинается с сентября — июль/август из Excel убираем, сентябрь берём из выписки Т-Банка, остатки счетов — на 17.09. Идемпотентно. */
export async function applyBankSeptember() {
  const { default: bank } = await import("@/data/finance/bank-2026-09.json");
  if ("disabled" in bank && bank.disabled === true) return;
  const b = bank as unknown as BankSeed;
  const now = new Date().toISOString();
  await db.transaction("rw", [db.transactions, db.budgetPlans, db.finCategories, db.finSettings], async () => {
    await db.transactions.where("date").below("2026-09-01").delete();
    await db.transactions.filter((t) => t.id.startsWith("bank-2026-09-")).delete();
    await db.budgetPlans.where("month").belowOrEqual("2026-09").delete();
    for (const c of b.categories) { const prev = await db.finCategories.get(c.id); await db.finCategories.put({ id: c.id, name: c.name, group: c.group, order: prev?.order ?? (await db.finCategories.count()), archived: false }); }
    for (const [id, name] of Object.entries(b.renames)) await db.finCategories.update(id, { name });
    await db.transactions.bulkPut(b.transactions.map((t, i) => ({ id: `bank-2026-09-${String(i + 1).padStart(3, "0")}`, date: t.date, type: t.type, categoryId: t.categoryId, amount: t.amount, method: t.method, note: t.note, tags: t.tags ?? [], createdAt: now, updatedAt: now })));
    for (const [categoryId, planned] of Object.entries(b.plan)) await db.budgetPlans.put({ id: `2026-09:${categoryId}`, month: "2026-09", categoryId, planned });
    const cur = await db.finSettings.get("default");
    await db.finSettings.put({ key: "default", currency: "RUB", rule: { needs: 0.5, wants: 0.3, savings: 0.2 }, savingsGoal: 0.2, monthStartDay: 1, ...cur, accounts: b.accounts, accountsAsOf: b.asOf });
  });
}
interface BankSeed { asOf: string; accounts: { name: string; balance: number }[]; categories: { id: string; name: string; group: FinGroup }[]; renames: Record<string, string>; plan: Record<string, number>; transactions: { date: string; type: TxType; categoryId: string; amount: number; method: PayMethod; note?: string; tags?: string[] }[] }
