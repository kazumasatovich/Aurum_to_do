"use client";
import Link from "next/link";
import { KpiTile, cx } from "@/components/ui/primitives";
import { BalanceByMonth, ExpenseStructure, PlanVsFact } from "@/components/finance/charts";
import { useFinance } from "@/components/finance/FinanceShell";
import { QuickTransaction } from "@/components/finance/QuickTransaction";
import { useFinSettings, useTransactions } from "@/lib/db/hooks";
import { fmtMoney } from "@/lib/domain/dates";
import { GROUP_LABEL, yearDynamics } from "@/lib/domain/finance";

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`);

export function Overview() {
  const { summary, month, ready } = useFinance();
  const settings = useFinSettings();
  const txs = useTransactions();
  if (!ready || !summary || !settings) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const s = summary;
  const rateOk = s.savingsRate >= settings.savingsGoal;
  const year = yearDynamics(Number(month.slice(0, 4)), txs);
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Показатели месяца">
        <KpiTile label="Доход за месяц" value={fmtMoney(s.incomeFact)} hint={`план ${fmtMoney(s.totals.income.planned)}`} />
        <KpiTile label="Расходы факт" value={fmtMoney(s.expensesFact)} hint={`план ${fmtMoney(s.totals.needs.planned + s.totals.wants.planned)}`} />
        <KpiTile label="Свободные средства" value={fmtMoney(s.free)} hint="осталось до конца месяца" className={s.free < 0 ? "border-danger-fg/40" : undefined} />
        <KpiTile label="Норма сбережений" value={pct(s.savingsRate)} hint={`цель: не ниже ${Math.round(settings.savingsGoal * 100)} %`} gold={rateOk} className={!rateOk ? "border-caution-fg/40" : undefined} />
      </section>

      <p className={cx("rounded-md px-3 py-2 text-sm", s.planBalance === 0 && s.totals.income.planned ? "bg-ok-bg text-ok-fg" : s.planBalance < 0 ? "bg-danger-bg text-danger-fg" : "bg-warning-bg text-warning-fg")}>{s.planMessage} <Link href="/finance/budget" className="underline underline-offset-2">Открыть бюджет →</Link></p>

      <QuickTransaction />

      <div className="grid gap-4 lg:grid-cols-2">
        <ExpenseStructure needs={s.totals.needs.fact} wants={s.totals.wants.fact} savings={s.totals.savings.fact} />
        <PlanVsFact rows={(["needs", "wants", "savings"] as const).map((g) => ({ key: g, name: GROUP_LABEL[g], planned: s.totals[g].planned, fact: s.totals[g].fact }))} />
      </div>

      <section className="surface p-4" aria-labelledby="rule-h">
        <div className="mb-3 flex items-baseline justify-between"><h2 id="rule-h" className="font-display text-base font-semibold">Правило 50 / 30 / 20</h2><span className="text-xs text-text-muted">баланс между нуждами, желаниями и будущим</span></div>
        <div className="grid gap-3 md:grid-cols-3">
          {s.rule.map((r) => {
            const over = r.deviation > 0 && r.group !== "savings", under = r.deviation < 0 && r.group === "savings";
            const width = s.incomeFact ? Math.min(100, (r.fact / s.incomeFact) * 100) : 0;
            const label = { needs: "Нужды", wants: "Желания", savings: "Сбережения и цели" }[r.group];
            const hint = { needs: "крыша, еда, транспорт", wants: "комфорт и удовольствия", savings: "фундамент свободы" }[r.group];
            return (
              <div key={r.group} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-sm"><span className="font-medium">{label} <span className="text-text-subtle">· {Math.round(r.norm * 100)}%</span></span><span className={cx("tnum text-xs", over || under ? "text-danger-fg" : "text-ok-fg")}>{pct(r.share)}</span></div>
                <div className="relative h-2 overflow-hidden rounded-pill bg-surface-3" role="img" aria-label={`${label}: ${fmtMoney(r.fact)} из рекомендованных ${fmtMoney(r.recommended)}`}>
                  <div className="absolute inset-y-0 left-0 rounded-pill" style={{ width: `${width}%`, background: `var(--color-chart-${r.group})` }} />
                  <div className="absolute inset-y-0 w-px bg-text" style={{ left: `${Math.min(100, r.norm * 100)}%` }} aria-hidden />
                </div>
                <div className="flex justify-between text-xs text-text-muted"><span>{hint}</span><span className="tnum">{fmtMoney(r.fact)} / {fmtMoney(r.recommended)}</span></div>
              </div>
            );
          })}
        </div>
      </section>

      <BalanceByMonth rows={year} />
    </div>
  );
}
