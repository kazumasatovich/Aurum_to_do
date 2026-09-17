import { describe, expect, it } from "vitest";
import { buildAdvice } from "@/lib/domain/advice";
import { monthSummary } from "@/lib/domain/finance";
import type { BudgetPlan, FinCategory, FinSettings, Transaction } from "@/lib/db/types";

const cats: FinCategory[] = [
  { id: "cat-35", name: "Пособие", group: "income", order: 0 }, { id: "cat-37", name: "Подарки", group: "income", order: 1 },
  { id: "cat-09", name: "Продукты", group: "needs", order: 2 }, { id: "cat-31", name: "Фастфуд", group: "wants", order: 3 }, { id: "cat-34", name: "Рассрочка", group: "needs", order: 4 }, { id: "cat-26", name: "Подушка", group: "savings", order: 5 },
];
const tx = (date: string, type: Transaction["type"], categoryId: string, amount: number): Transaction => ({ id: `${date}-${categoryId}-${amount}`, date, type, categoryId, amount, method: "card", tags: [], createdAt: "", updatedAt: "" });
const settings: FinSettings = { key: "default", currency: "RUB", rule: { needs: 0.5, wants: 0.3, savings: 0.2 }, savingsGoal: 0.2, monthStartDay: 1, accounts: [{ name: "Карта", balance: 30000 }] };
const plans: BudgetPlan[] = [{ id: "2026-09:cat-35", month: "2026-09", categoryId: "cat-35", planned: 25000 }, { id: "2026-09:cat-09", month: "2026-09", categoryId: "cat-09", planned: 8000 }, { id: "2026-09:cat-31", month: "2026-09", categoryId: "cat-31", planned: 2000 }, { id: "2026-09:cat-26", month: "2026-09", categoryId: "cat-26", planned: 15000 }];

describe("советы по деньгам — динамика", () => {
  it("быстрый темп трат, фастфуд, платы за рассрочку, норма сбережений, разовые доходы, подушка", () => {
    const txs = [tx("2026-09-16", "income", "cat-35", 25000), tx("2026-09-14", "income", "cat-37", 10000), tx("2026-09-05", "expense", "cat-09", 6000), tx("2026-09-06", "expense", "cat-31", 4000), tx("2026-09-15", "expense", "cat-34", 2500)];
    const s = monthSummary("2026-09", cats, plans, txs, settings);
    const a = buildAdvice({ month: "2026-09", today: "2026-09-10", txs, categories: cats, summary: s, settings, monthlyExpensePlan: 10000 });
    const ids = a.map((x) => x.id);
    expect(ids[0]).toBe("pace"); // 12 500 из 10 000 за треть месяца — самое важное
    expect(ids).toContain("fees");
    expect(ids).toContain("savings");
    expect(a.length).toBeLessThanOrEqual(5);
    expect(a.every((x) => x.title && x.text)).toBe(true);
  });
  it("спокойный месяц: темп ниже плана и цель по сбережениям выполнена → зелёные советы", () => {
    const txs = [tx("2026-09-01", "income", "cat-35", 25000), tx("2026-09-02", "saving", "cat-26", 6000), tx("2026-09-05", "expense", "cat-09", 1500)];
    const s = monthSummary("2026-09", cats, plans, txs, settings);
    const a = buildAdvice({ month: "2026-09", today: "2026-09-20", txs, categories: cats, summary: s, settings, monthlyExpensePlan: 10000 });
    expect(a.find((x) => x.id === "pace-ok")?.tone).toBe("ok");
    expect(a.find((x) => x.id === "savings-ok")?.tone).toBe("ok");
    expect(a.find((x) => x.id === "pace")).toBeUndefined();
  });
});
