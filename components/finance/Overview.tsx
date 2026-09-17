"use client";
import Link from "next/link";
import { KpiTile, cx } from "@/components/ui/primitives";
import { BalanceByMonth, ExpenseStructure, PlanVsFact } from "@/components/finance/charts.lazy";
import { useFinance } from "@/components/finance/FinanceShell";
import { QuickTransaction } from "@/components/finance/QuickTransaction";
import { Coin } from "@/components/three/Coin";
import { Hero } from "@/components/shell/Hero";
import { Tilt } from "@/components/three/Tilt";
import { useMemo } from "react";
import { Lightbulb } from "lucide-react";
import { useBudgetPlans, useFinCategories, useFinSettings, useTransactions } from "@/lib/db/hooks";
import { fmtDay, fmtMoney, todayISO } from "@/lib/domain/dates";
import { buildAdvice } from "@/lib/domain/advice";
import { GROUP_LABEL, yearDynamics } from "@/lib/domain/finance";

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`);

export function Overview() {
  const { summary, month, ready } = useFinance();
  const settings = useFinSettings();
  const txs = useTransactions();
  const categories = useFinCategories();
  const plans = useBudgetPlans(month);
  const advice = useMemo(() => (summary && settings ? buildAdvice({ month, today: todayISO(), txs, categories, summary, settings, monthlyExpensePlan: plans.filter((p) => { const g = categories.find((c) => c.id === p.categoryId)?.group; return g === "needs" || g === "wants"; }).reduce((a, p) => a + p.planned, 0) }) : []), [month, txs, categories, summary, settings, plans]);
  const balance = (settings?.accounts ?? []).reduce((a, x) => a + x.balance, 0);
  const monthTitle = (() => { const t = fmtDay(`${month}-01`, "LLLL yyyy"); return t[0].toUpperCase() + t.slice(1); })();
  if (!ready || !summary || !settings) return <div className="space-y-5"><Hero art={<Coin size={64} className="hidden sm:block" />}><h1 className="font-display text-2xl font-bold md:text-3xl">{monthTitle}</h1><p className="text-sm text-text-muted">Бюджет, транзакции и цели — загружаем…</p></Hero><div className="h-96 animate-pulse rounded-lg bg-surface-2" /></div>;
  const s = summary;
  const rateOk = s.savingsRate >= settings.savingsGoal;
  const year = yearDynamics(Number(month.slice(0, 4)), txs);
  return (
    <div className="space-y-5">
      <Hero art={<Coin size={64} className="hidden sm:block" />}>
        <h1 className="font-display text-2xl font-bold md:text-3xl">{monthTitle}</h1>
        <p className={cx("mt-1 text-sm", s.planBalance === 0 && s.totals.income.planned ? "text-ok-fg" : s.planBalance < 0 ? "text-danger-fg" : "text-warning-fg")}>{s.planMessage} <Link href="/finance/budget" className="underline underline-offset-2">Открыть бюджет →</Link></p>
      </Hero>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Показатели месяца">
        <Tilt><KpiTile label="Доход за месяц" value={fmtMoney(s.incomeFact)} hint={`план ${fmtMoney(s.totals.income.planned)}`} /></Tilt>
        <Tilt><KpiTile label="Расходы факт" value={fmtMoney(s.expensesFact)} hint={`план ${fmtMoney(s.totals.needs.planned + s.totals.wants.planned)}`} /></Tilt>
        <Tilt><KpiTile label="Свободные средства" value={fmtMoney(s.free)} hint="осталось до конца месяца" className={s.free < 0 ? "border-danger-fg/40" : undefined} /></Tilt>
        <Tilt><KpiTile label="Норма сбережений" value={pct(s.savingsRate)} hint={`цель: не ниже ${Math.round(settings.savingsGoal * 100)} %`} gold={rateOk} className={!rateOk ? "border-caution-fg/40" : undefined} /></Tilt>
      </section>

      <QuickTransaction />

      <section className="surface space-y-2 p-4" aria-labelledby="advice-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="advice-h" className="font-display text-base font-semibold"><Lightbulb className="mr-1.5 inline size-4 text-caution-fg" aria-hidden />Советы по деньгам</h2>
          <span className="text-xs text-text-muted">пересчитываются при каждой операции{balance ? ` · на счетах ${fmtMoney(balance)}` : ""}</span>
        </div>
        {advice.length === 0 ? <p className="text-sm text-text-muted">Пока нечего советовать — внеси несколько операций и план месяца.</p> : (
          <ul className="space-y-1.5">
            {advice.map((a) => (
              <li key={a.id} className={cx("rounded-md px-3 py-2 text-sm", a.tone === "danger" ? "bg-danger-bg" : a.tone === "warn" ? "bg-caution-bg" : a.tone === "ok" ? "bg-ok-bg" : "bg-info-bg")}>
                <div className={cx("font-medium", a.tone === "danger" ? "text-danger-fg" : a.tone === "warn" ? "text-caution-fg" : a.tone === "ok" ? "text-ok-fg" : "text-info-fg")}>{a.title}</div>
                <div className="text-xs text-text-muted">{a.text}{a.href && <> <Link href={a.href} className="underline underline-offset-2 hover:text-text">Открыть →</Link></>}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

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
