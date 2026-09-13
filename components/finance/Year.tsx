"use client";
import { BalanceByMonth } from "@/components/finance/charts.lazy";
import { useFinance } from "@/components/finance/FinanceShell";
import { useTransactions } from "@/lib/db/hooks";
import { fmtMoney } from "@/lib/domain/dates";
import { yearDynamics } from "@/lib/domain/finance";

const M = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

/** Лист «Годовая динамика»: 12 месяцев года из выбранного месяца. */
export function Year() {
  const { month, ready } = useFinance();
  const txs = useTransactions();
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const year = Number(month.slice(0, 4));
  const rows = yearDynamics(year, txs);
  const sum = (k: "income" | "expense" | "saving" | "balance") => rows.reduce((s, r) => s + r[k], 0);
  const cell = (n: number, tone?: boolean) => <td className={"py-1.5 pr-3 text-right tnum " + (tone && n < 0 ? "text-danger-fg" : "")}>{n ? fmtMoney(n) : <span className="text-text-subtle">—</span>}</td>;
  return (
    <div className="space-y-4">
      <BalanceByMonth rows={rows} />
      <div className="surface overflow-x-auto p-4" tabIndex={0} aria-label="Таблица года (прокручивается)">
        <table className="w-full min-w-[560px] text-sm">
          <thead><tr className="text-xs text-text-muted"><th className="pb-2 text-left font-medium">Месяц {year}</th><th className="pb-2 text-right font-medium">Доходы</th><th className="pb-2 text-right font-medium">Расходы</th><th className="pb-2 text-right font-medium">Сбережения</th><th className="pb-2 text-right font-medium">Баланс</th><th className="pb-2 text-right font-medium">Норма сбер.</th></tr></thead>
          <tbody>
            {rows.map((r, i) => <tr key={r.month} className="border-t border-border"><td className="py-1.5 pr-3">{M[i]}</td>{cell(r.income)}{cell(r.expense)}{cell(r.saving)}{cell(r.balance, true)}<td className="py-1.5 text-right tnum text-xs text-text-muted">{r.savingsRate === null ? "" : `${Math.round(r.savingsRate * 100)}%`}</td></tr>)}
            <tr className="border-t border-border-strong bg-surface-2 font-semibold"><td className="py-2 pr-3">Итого за год</td>{cell(sum("income"))}{cell(sum("expense"))}{cell(sum("saving"))}{cell(sum("balance"), true)}<td className="py-2 text-right tnum text-xs">{sum("income") ? `${Math.round((sum("saving") / sum("income")) * 100)}%` : ""}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
