"use client";
import { cx } from "@/components/ui/primitives";
import { useFinance } from "@/components/finance/FinanceShell";
import { setBudgetPlan } from "@/lib/db/actions";
import type { FinGroup } from "@/lib/db/types";
import { fmtMoney } from "@/lib/domain/dates";
import { GROUP_LABEL, type CategoryRow, type GroupTotals } from "@/lib/domain/finance";

const pct = (n: number | null) => (n === null ? "" : `${Math.round(n * 100)}%`);
const SECTION_HINT: Record<FinGroup, string> = { income: "поступления за месяц", needs: "нужды · то, без чего месяц не прожить", wants: "желания · качество жизни, гибкая часть", savings: "заплати себе первым" };

/** Лист «Бюджет»: план редактируется прямо в таблице, факт — из транзакций. */
export function Budget() {
  const { summary, month, ready } = useFinance();
  if (!ready || !summary) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const s = summary;
  const Row = ({ r, group }: { r: CategoryRow; group: FinGroup }) => (
    <tr className="border-t border-border hover:bg-surface-2">
      <td className="py-1.5 pr-2">{r.category.name}</td>
      <td className="py-1 pr-2 text-right">
        <input type="number" inputMode="numeric" defaultValue={r.planned || ""} placeholder="0" aria-label={`План: ${r.category.name}`}
          onBlur={(e) => { const v = parseFloat(e.target.value) || 0; if (v !== r.planned) setBudgetPlan(month, r.category.id, v); }}
          className="w-24 rounded-md border border-transparent bg-warning-bg/40 px-2 py-1 text-right text-sm tnum text-text outline-none focus:border-accent" />
      </td>
      <td className="py-1.5 pr-2 text-right tnum">{r.fact ? fmtMoney(r.fact) : <span className="text-text-subtle">—</span>}</td>
      <td className={cx("py-1.5 pr-2 text-right tnum", r.diff < 0 ? "text-danger-fg" : r.diff > 0 ? "text-ok-fg" : "text-text-subtle")}>{r.planned || r.fact ? fmtMoney(r.diff) : ""}</td>
      <td className={cx("py-1.5 pr-2 text-right tnum text-xs", (r.pctOfPlan ?? 0) > 1 && group !== "income" ? "text-danger-fg" : "text-text-muted")}>{pct(r.pctOfPlan)}</td>
      <td className="py-1.5 text-right tnum text-xs text-text-muted">{group === "income" ? "" : pct(r.shareOfIncome)}</td>
    </tr>
  );
  const Totals = ({ t, label }: { t: GroupTotals; label: string }) => (
    <tr className="border-t border-border-strong bg-surface-2 font-semibold">
      <td className="py-2 pr-2">{label}</td><td className="py-2 pr-2 text-right tnum">{fmtMoney(t.planned)}</td><td className="py-2 pr-2 text-right tnum">{fmtMoney(t.fact)}</td>
      <td className={cx("py-2 pr-2 text-right tnum", t.diff < 0 ? "text-danger-fg" : "text-ok-fg")}>{fmtMoney(t.diff)}</td>
      <td className="py-2 pr-2 text-right tnum text-xs">{pct(t.pctOfPlan)}</td><td className="py-2 text-right tnum text-xs">{pct(t.shareOfIncome)}</td>
    </tr>
  );
  return (
    <div className="space-y-4">
      <p className={cx("rounded-md px-3 py-2 text-sm", s.planBalance === 0 && s.totals.income.planned ? "bg-ok-bg text-ok-fg" : s.planBalance < 0 ? "bg-danger-bg text-danger-fg" : "bg-warning-bg text-warning-fg")}>{s.planMessage}</p>
      <div className="surface overflow-x-auto p-4" tabIndex={0} aria-label="Таблица бюджета (прокручивается)">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="text-xs text-text-muted"><th className="pb-2 text-left font-medium">Категория</th><th className="pb-2 text-right font-medium">План</th><th className="pb-2 text-right font-medium">Факт</th><th className="pb-2 text-right font-medium">Разница</th><th className="pb-2 text-right font-medium">% плана</th><th className="pb-2 text-right font-medium">Доля дохода</th></tr></thead>
          {(["income", "needs", "wants", "savings"] as FinGroup[]).map((g) => (
            <tbody key={g}>
              <tr><th colSpan={6} className="pb-1 pt-5 text-left"><span className="mr-1.5 inline-block size-2 rounded-sm align-middle" style={{ background: `var(--color-chart-${g})` }} aria-hidden /><span className="caps text-text-muted">{GROUP_LABEL[g]}</span> <span className="text-xs font-normal text-text-subtle">· {SECTION_HINT[g]}</span></th></tr>
              {s.rows[g].map((r) => <Row key={r.category.id} r={r} group={g} />)}
              <Totals t={s.totals[g]} label={`Итого ${GROUP_LABEL[g].toLowerCase()}`} />
            </tbody>
          ))}
          <tbody>
            <tr className="border-t-2 border-border-strong font-display text-base font-bold"><td className="py-3 pr-2">Баланс месяца</td><td className="py-3 pr-2 text-right tnum">{fmtMoney(s.planBalance)}</td><td className={cx("py-3 pr-2 text-right tnum", s.free < 0 ? "text-danger-fg" : "text-ok-fg")}>{fmtMoney(s.free)}</td><td colSpan={3} className="py-3 text-right text-xs font-normal text-text-muted">план · факт</td></tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-text-subtle">Жёлтое поле — план, редактируется; факт подтягивается из транзакций по категории и дате. Разница: по доходам факт − план, по расходам план − факт.</p>
    </div>
  );
}
