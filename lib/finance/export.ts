// Выгрузка «как в Excel-планере»: транзакции, бюджет месяца, год, фонды.
import type { BudgetPlan, FinCategory, FinSettings, SinkingFund, Transaction } from "@/lib/db/types";
import { GROUP_LABEL, METHOD_LABEL, fundMath, monthSummary, yearDynamics } from "@/lib/domain/finance";
import { buildXlsx, downloadBlob, type Sheet } from "@/lib/finance/xlsx";

const TYPE_LABEL = { income: "Доход", expense: "Расход", saving: "Сбережение" } as const;

export async function exportFinanceXlsx(args: { month: string; categories: FinCategory[]; plans: BudgetPlan[]; txs: Transaction[]; funds: SinkingFund[]; settings: FinSettings; fundSaved: (f: SinkingFund) => number }) {
  const { month, categories, plans, txs, funds, settings, fundSaved } = args;
  const cat = new Map(categories.map((c) => [c.id, c]));
  const s = monthSummary(month, categories, plans, txs, settings);
  const sheets: Sheet[] = [
    {
      name: "Транзакции", widths: [12, 12, 22, 16, 12, 18, 40, 20],
      rows: [["Дата", "Тип", "Категория", "Группа", "Сумма", "Способ", "Комментарий", "Теги"],
        ...[...txs].sort((a, b) => (a.date < b.date ? -1 : 1)).map((t) => [t.date, TYPE_LABEL[t.type], cat.get(t.categoryId)?.name ?? "", GROUP_LABEL[cat.get(t.categoryId)?.group ?? "wants"], t.amount, METHOD_LABEL[t.method], t.note ?? "", t.tags.join(", ")])],
    },
    {
      name: `Бюджет ${month}`, widths: [22, 16, 12, 12, 12, 12],
      rows: [["Категория", "Группа", "План", "Факт", "Разница", "% плана"],
        ...(["income", "needs", "wants", "savings"] as const).flatMap((g) => [
          ...s.rows[g].map((r) => [r.category.name, GROUP_LABEL[g], r.planned, r.fact, r.diff, r.pctOfPlan === null ? "" : Math.round(r.pctOfPlan * 100)]),
          [`Итого · ${GROUP_LABEL[g]}`, "", s.totals[g].planned, s.totals[g].fact, s.totals[g].diff, s.totals[g].pctOfPlan === null ? "" : Math.round(s.totals[g].pctOfPlan * 100)],
        ]),
        [], ["Свободные средства", "", "", s.free], ["Норма сбережений, %", "", "", Math.round(s.savingsRate * 100)], ["Баланс плана", "", s.planBalance]],
    },
    {
      name: "Год", widths: [10, 12, 12, 12, 12, 14],
      rows: [["Месяц", "Доход", "Расход", "Сбережения", "Баланс", "Норма сбережений, %"],
        ...yearDynamics(Number(month.slice(0, 4)), txs).map((r) => [r.month, r.income, r.expense, r.saving, r.balance, r.savingsRate === null ? "" : Math.round(r.savingsRate * 100)])],
    },
    {
      name: "Фонды", widths: [26, 12, 12, 12, 12, 12, 10],
      rows: [["Фонд", "Цель", "Накоплено", "Осталось", "В месяц", "Срок", "Прогресс, %"],
        ...funds.map((f) => { const saved = fundSaved(f); const m = fundMath({ ...f, saved }, month); return [f.name, f.target, saved, m.remaining, Math.round(m.monthly), f.due, Math.round(m.progress * 100)]; })],
    },
  ];
  downloadBlob(await buildXlsx(sheets), `aurum-finance-${month}.xlsx`);
}
