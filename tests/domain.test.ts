import { describe, expect, it } from "vitest";
import scheduleSeed from "@/data/schedule/leti-5382-2026-autumn.json";
import financeSeed from "@/data/finance/planner-import.json";

// Сравнение с Excel имеет смысл только на настоящем planner-import.json; на примере (клон/CI) эти проверки пропускаются.
const REAL_SEED = (financeSeed as { source: { file: string } }).source.file === "Финансовый планер.xlsx";
import { mapFinance, mapPlanner, mapSchedule, type FinanceSeed, type ScheduleSeed } from "@/lib/seed/mappers";
import { conflictGroups, expandRules, freeWindows, weekParity } from "@/lib/domain/schedule";
import { deadlineLabel, deadlineTone, taskProgress, tasksSummary } from "@/lib/domain/tasks";
import { fundMath, monthSummary, tagsFromNote, yearDynamics } from "@/lib/domain/finance";
import { mondayOf, weekdayOf } from "@/lib/domain/dates";

const NOW = "2026-09-13T10:00:00+03:00";
const TODAY = "2026-09-13";
const { semester, rules, courses } = mapSchedule(scheduleSeed as unknown as ScheduleSeed);

describe("schedule", () => {
  it("парность недель от 31.08: 14.09 → 1, 07.09 → 2", () => {
    expect(weekParity("2026-09-14", semester.parityAnchor)).toBe(1);
    expect(weekParity("2026-09-07", semester.parityAnchor)).toBe(2);
    expect(weekParity("2026-09-13", semester.parityAnchor)).toBe(2); // воскресенье недели с 07.09
    expect(mondayOf("2026-09-13")).toBe("2026-09-07");
    expect(weekdayOf("2026-09-14")).toBe(0);
  });
  it("seed: 47 правил, 13 предметов, поток B без ТПО — включено 34, наложений среди включённых нет", () => {
    expect(rules).toHaveLength(47);
    expect(courses).toHaveLength(13);
    expect(rules.filter((r) => r.enabled)).toHaveLength(34);
    expect(rules.filter((r) => r.courseCode === "ТПО").every((r) => !r.enabled)).toBe(true);
    expect(conflictGroups(rules.filter((r) => r.enabled))).toHaveLength(0);
    expect(conflictGroups(rules).length).toBeGreaterThan(0);
  });
  it("понедельник недели 1 (14.09): ОП Лаб 09:50, КиТГ Пр 11:40, ОЭиС Лаб 13:40", () => {
    const occ = expandRules(rules, "2026-09-14", "2026-09-14", semester.parityAnchor);
    expect(occ.map((o) => `${o.start} ${o.courseCode} ${o.kind}`)).toEqual(["09:50 ОП Лаб", "11:40 КиТГ Пр", "13:40 ОЭиС Лаб"]);
  });
  it("пятница недели 1 (18.09) после выбора потока B: ПРМАиА Лек, ТФКП Лек, ТФКП Пр — все у Железняка", () => {
    const occ = expandRules(rules, "2026-09-18", "2026-09-18", semester.parityAnchor);
    expect(occ.map((o) => `${o.start} ${o.courseCode} ${o.kind}`)).toEqual(["11:40 ПРМАиА Лек", "13:40 ТФКП Лек", "15:30 ТФКП Пр"]);
    expect(occ.every((o) => o.teacher?.startsWith("Железняк"))).toBe(true);
  });
  it("СГМАиА Пр (выключена) имеет actualStart 08:50; с includeDisabled она появляется", () => {
    const occ = expandRules(rules, "2026-09-18", "2026-09-18", semester.parityAnchor, { includeDisabled: true });
    const sg = occ.find((o) => o.courseCode === "СГМАиА" && o.gridStart === "08:00");
    expect(sg?.start).toBe("08:50");
  });
  it("«не пойду» освобождает окно; свободные окна ≥ 45 мин", () => {
    const occ = expandRules(rules, "2026-09-14", "2026-09-14", semester.parityAnchor);
    const base = freeWindows(occ, "08:00", "22:00");
    expect(base.map((w) => `${w.start}-${w.end}`)).toEqual(["08:00-09:50", "15:10-22:00"]);
    const skipping = occ.map((o) => (o.kind === "Лаб" && o.courseCode === "ОЭиС" ? { ...o, attendance: "skipping" as const } : o));
    expect(freeWindows(skipping).map((w) => `${w.start}-${w.end}`)).toEqual(["08:00-09:50", "13:10-22:00"]);
  });
  it("семестр заканчивается 30.12: 31.12 пар нет", () => {
    expect(expandRules(rules, "2026-12-31", "2026-12-31", semester.parityAnchor)).toHaveLength(0);
    expect(rules[0].until).toBe("2026-12-30");
  });
});

describe("tasks: дедлайны и прогресс (механика Excel «Планер дел»)", () => {
  it("тон и подпись бейджа", () => {
    expect(deadlineTone("2026-09-11", TODAY)).toBe("overdue");
    expect(deadlineLabel("2026-09-11", TODAY)).toBe("Просрочено 2 дня");
    expect(deadlineTone(TODAY, TODAY)).toBe("today");
    expect(deadlineTone("2026-09-14", "2026-09-14")).toBe("today");
    expect(deadlineTone("2026-09-16", "2026-09-14")).toBe("week");
    expect(deadlineLabel("2026-09-16", "2026-09-14")).toBe("До ср");
    expect(deadlineLabel("2026-09-15", "2026-09-14")).toBe("Завтра");
    expect(deadlineTone("2026-09-21", "2026-09-14")).toBe("later");
    expect(deadlineLabel("2026-10-01", "2026-09-14")).toBe("через 17 дней");
    expect(deadlineTone("2026-09-11", TODAY, true)).toBe("none");
  });
  const { tasks } = mapPlanner(financeSeed as unknown as FinanceSeed, NOW, TODAY);
  it.skipIf(!REAL_SEED)("импорт планера: 3 цели + 3 задачи + 9 подзадач", () => {
    expect(tasks.filter((t) => !t.parentId)).toHaveLength(6);
    expect(tasks.filter((t) => t.parentId)).toHaveLength(9);
  });
  it.skipIf(!REAL_SEED)("прогресс: «Деплой бота» 1/3, «План тренировок» без подзадач и Готово → 100 %", () => {
    const bot = tasks.find((t) => t.title === "Деплой бота на VPS")!;
    expect(taskProgress(bot, tasks)).toEqual({ done: 1, total: 3, ratio: 1 / 3 });
    const plan = tasks.find((t) => t.title === "Создать план тренировок")!;
    expect(taskProgress(plan, tasks).ratio).toBe(1);
  });
  it.skipIf(!REAL_SEED)("KPI планера: всего 6, выполнено 1, средний прогресс 5/9, просрочено (на 13.09) 3", () => {
    const s = tasksSummary(tasks, TODAY);
    expect(s.total).toBe(6); expect(s.done).toBe(1);
    expect(s.avgProgress).toBeCloseTo(5 / 9, 6);
    expect(s.overdue).toBe(3);
    expect(s.subtasksByStatus).toEqual({ done: 5, doing: 2, todo: 2, deferred: 0 });
  });
});

describe.skipIf(!REAL_SEED)("finance: суммы совпадают с Excel до рубля", () => {
  const { finCategories, budgetPlans, transactions, finSettings } = mapFinance(financeSeed as unknown as FinanceSeed, NOW);
  const s = monthSummary("2026-08", finCategories, budgetPlans, transactions, finSettings);
  it("август 2026: доходы 28 551, обязательные 7 850, переменные 26 512, сбережения 0, свободно −5 811", () => {
    expect(transactions).toHaveLength(102);
    expect(s.incomeFact).toBe(28551);
    expect(s.totals.needs.fact).toBe(7850);
    expect(s.totals.wants.fact).toBe(26512);
    expect(s.savingsFact).toBe(0);
    expect(s.free).toBe(-5811);
    expect(s.savingsRate).toBe(0);
  });
  it("план: доходы 86 135, расходы+цели 58 530 → не распределено 27 605", () => {
    expect(s.totals.income.planned).toBe(86135);
    expect(s.totals.needs.planned + s.totals.wants.planned + s.totals.savings.planned).toBe(58530);
    expect(s.planBalance).toBe(27605);
    expect(s.planMessage).toMatch(/Не распределено по плану: 27\s605/);
  });
  it("строки: «Подписки и сервисы» план 300, факт 2 344, разница −2 044, % плана 7.81", () => {
    const row = s.rows.wants.find((r) => r.category.name === "Подписки и сервисы")!;
    expect(row.planned).toBe(300); expect(row.fact).toBe(2344); expect(row.diff).toBe(-2044);
    expect(row.pctOfPlan).toBeCloseTo(7.8133, 3);
  });
  it("50/30/20: рекомендовано 14 275.5 / 8 565.3 / 5 710.2", () => {
    expect(s.rule.map((r) => Math.round(r.recommended * 10) / 10)).toEqual([14275.5, 8565.3, 5710.2]);
    expect(s.rule[1].deviation).toBeCloseTo(17946.7, 1);
  });
  it("годовая динамика 2026: июль и август ненулевые, баланс = доход − расход − сбережение", () => {
    const y = yearDynamics(2026, transactions);
    expect(y).toHaveLength(12);
    expect(y[6].income + y[7].income).toBe(transactions.filter((t) => t.type === "income").reduce((a, b) => a + b.amount, 0));
    expect(y[7].balance).toBe(y[7].income - y[7].expense - y[7].saving);
  });
  it("фонд: 30 000 к 2026-12-31, накоплено 6 000, текущий месяц 2026-09 → 3 мес, взнос 8 000", () => {
    expect(fundMath({ id: "f", name: "Подушка", target: 30000, due: "2026-12-31", saved: 6000 }, "2026-09")).toMatchObject({ remaining: 24000, monthly: 8000, months: 3 });
  });
  it("теги из комментария", () => {
    expect(tagsFromNote("Лечение кариеса (рассрочка)")).toEqual(["рассрочка"]);
    expect(tagsFromNote("Обед #работа #еда")).toEqual(["работа", "еда"]);
  });
});

describe("связи задач на доске", async () => {
  const { collectEdges, blockers } = await import("@/components/board/Links");
  const mk = (id: string, status: "todo" | "done", deps?: { taskId: string; kind: "after" | "part" }[]) => ({ id, title: id, kind: "task", status, priority: null, tags: [], order: 0, reminders: [], links: [], attachmentIds: [], createdAt: "", updatedAt: "", deps } as unknown as import("@/lib/db/types").Task);
  it("after — стрелка от предшественника, part — одна линия на пару; блокировка только незакрытым предшественником", () => {
    const a = mk("a", "done"), b = mk("b", "todo", [{ taskId: "a", kind: "after" }, { taskId: "c", kind: "part" }]), c = mk("c", "todo", [{ taskId: "b", kind: "part" }]), d = mk("d", "todo", [{ taskId: "c", kind: "after" }]);
    const edges = collectEdges([a, b, c, d]);
    expect(edges).toEqual([
      { from: "a", to: "b", kind: "after", done: true, closed: true },
      { from: "c", to: "b", kind: "part", done: false, closed: false },
      { from: "c", to: "d", kind: "after", done: false, closed: false },
    ]);
    const byId = new Map([a, b, c, d].map((t) => [t.id, t]));
    expect(blockers(b, byId)).toEqual([]);
    expect(blockers(d, byId).map((t) => t.id)).toEqual(["c"]);
  });
});

describe("quick-add: даты с точкой и время", async () => {
  const { parseQuickAdd, isValidISODate } = await import("@/lib/nlp/quickadd");
  const T = "2026-09-17";
  it("«21.0» по ходу набора — не дата, «21.09» — дата, а не время 21:09", () => {
    const a = parseQuickAdd("Сдать 21.0", T); expect(a.title).toBe("Сдать 21.0"); expect(a.due).toBeUndefined(); expect(a.time).toBeUndefined();
    const b = parseQuickAdd("Сдать 21.09", T); expect(b.title).toBe("Сдать"); expect(b.due).toBe("2026-09-21"); expect(b.time).toBeUndefined();
    const c = parseQuickAdd("Сдать 31.02", T); expect(c.title).toBe("Сдать 31.02"); expect(c.due).toBeUndefined();
  });
  it("время: «в 15.00» и «15:00» — да, «21.09» без предлога — нет; 25:00 — нет", () => {
    expect(parseQuickAdd("Созвон в 15.00", T).time).toBe("15:00");
    expect(parseQuickAdd("Созвон 15:00", T).time).toBe("15:00");
    expect(parseQuickAdd("Созвон 25:00", T).time).toBeUndefined();
    expect(parseQuickAdd("Лаба 21.09 в 15:00", T)).toMatchObject({ due: "2026-09-21", time: "15:00", title: "Лаба" });
    expect(isValidISODate("2026-00-21")).toBe(false);
  });
});
