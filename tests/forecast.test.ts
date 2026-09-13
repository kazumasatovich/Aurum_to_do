import { describe, expect, it } from "vitest";
import { EXCEL_DEBT, EXCEL_FORECAST, debtScenarios, forecast } from "@/lib/domain/forecast";

// Ожидаемые значения — пересчёт формул листов «Прогноз» и «Рассрочка» (книга «Финансовый план · авг 2026 — май 2027»).
describe("forecast (лист «Прогноз»)", () => {
  const f = forecast(EXCEL_FORECAST);
  it("август: платёж 20 000, остаток 19 050, долг 34 413,84", () => {
    const aug = f.rows[0];
    expect(aug.payment).toBe(20000);
    expect(aug.change).toBe(62535 - 56530 - 20000);
    expect(aug.balance).toBe(19050);
    expect(aug.debt).toBeCloseTo(34413.84, 2);
  });
  it("сентябрь: разрыв −1 619, долг 21 489,84; ноябрь — платёж остатком, долг закрыт", () => {
    expect(f.rows[1].change).toBe(-1619);
    expect(f.rows[1].debt).toBeCloseTo(21489.84, 2);
    expect(f.rows[3].payment).toBeCloseTo(8565.84, 2);
    expect(f.rows[3].debt).toBe(0);
    expect(f.debtClosedMonth).toBe("2026-11");
  });
  it("май 2027: расходы + общежитие, к маю на счету > 70 000; итоги за 10 месяцев", () => {
    const may = f.rows[9];
    expect(may.month).toBe("2027-05");
    expect(may.expenses).toBe(21830 + 15000);
    expect(may.payment).toBe(0);
    expect(f.rows[8].balance).toBeGreaterThan(70000);
    expect(f.total.income).toBe(62535 + 33135 * 9);
    expect(f.total.payment).toBeCloseTo(54413.84, 2);
    expect(f.minBalance).toBe(f.rows[2].balance); // октябрь — дно подушки (15 812)
    expect(f.rows[2].balance).toBe(15812);
  });
});

describe("debtScenarios (лист «Рассрочка»)", () => {
  const [a, b, c] = debtScenarios(EXCEL_DEBT);
  it("A закрывается в ноябре, B — в декабре, C — в январе", () => {
    expect(a.closedMonth).toBe("2026-11");
    expect(b.closedMonth).toBe("2026-12");
    expect(c.closedMonth).toBe("2027-01");
  });
  it("остатки по месяцам совпадают с формулами", () => {
    expect(a.remaining.map((r) => Math.round(r.debt * 100) / 100)).toEqual([34413.84, 21489.84, 8565.84, 0]);
    expect(b.remaining[0].debt).toBeCloseTo(41489.84, 2);
    expect(c.remaining[0].debt).toBeCloseTo(45107.84, 2);
    expect(a.totalPaid).toBeCloseTo(54413.84, 2);
  });
});
