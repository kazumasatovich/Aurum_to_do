"use client";
import { useMemo, useState } from "react";
import { Plus, Wand2, X } from "lucide-react";
import { Button, KpiTile, cx } from "@/components/ui/primitives";
import { useFinance } from "@/components/finance/FinanceShell";
import { ForecastChart } from "@/components/finance/charts.lazy";
import { putSetting } from "@/lib/db/actions";
import { useFinCategories, useFinSettings, useSetting, useTransactions } from "@/lib/db/hooks";
import { fmtDay, fmtMoney } from "@/lib/domain/dates";
import { EXCEL_FORECAST, forecast, shiftMonth, type ForecastInputs } from "@/lib/domain/forecast";

const KEY = "finance.forecast";
const cls = "rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text tnum outline-none focus:border-accent";
const monthTitle = (m: string) => { const s = fmtDay(`${m}-01`, "LLLL yyyy"); return s[0].toUpperCase() + s.slice(1); };

/** Прогноз денежного потока: жёлтые вводные из книги → помесячная таблица (платёж = min(долг, план)). */
export function Forecast() {
  const { ready, month } = useFinance();
  const saved = useSetting<ForecastInputs | null>(KEY, null);
  const txs = useTransactions();
  const categories = useFinCategories();
  const fin = useFinSettings();
  const accountsTotal = (fin?.accounts ?? []).reduce((a, x) => a + x.balance, 0);
  // без сохранённых вводных стартуем от реальных остатков на счетах (Настройки → Счета), а не от книги
  const inp: ForecastInputs = useMemo(() => saved ?? { ...EXCEL_FORECAST, startMonth: month, startBalance: accountsTotal || EXCEL_FORECAST.startBalance }, [saved, month, accountsTotal]);
  const [extra, setExtra] = useState<{ month: string; amount: string; note: string }>({ month: shiftMonth(month, 1), amount: "", note: "" });
  const f = useMemo(() => forecast(inp), [inp]);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const set = (patch: Partial<ForecastInputs>) => putSetting(KEY, { ...inp, ...patch });
  const num = (v: string) => Number(v.replace(/\s/g, "").replace(",", ".")) || 0;
  const field = (k: keyof ForecastInputs, label: string, hint?: string) => (
    <label key={k} className="flex flex-col gap-1 text-xs text-text-muted">{label}
      <input inputMode="decimal" defaultValue={String(inp[k] as number)} onBlur={(e) => { const v = num(e.target.value); if (v !== inp[k]) set({ [k]: v } as Partial<ForecastInputs>); }} className={cx(cls, "w-32")} aria-describedby={hint ? `${k}-h` : undefined} />
      {hint && <span id={`${k}-h`} className="text-[11px] text-text-subtle">{hint}</span>}
    </label>
  );
  /** Подставить доход и расходы из факта последнего полного месяца. */
  const fromFacts = () => {
    const prev = shiftMonth(month, -1);
    const group = new Map(categories.map((c) => [c.id, c.group]));
    let income = 0, expenses = 0;
    for (const t of txs) if (t.date.startsWith(prev)) { if (t.type === "income") income += t.amount; else if (t.type === "expense" && group.get(t.categoryId) !== "savings") expenses += t.amount; }
    if (!income && !expenses) return;
    set({ income: Math.round(income), expenses: Math.round(expenses) });
  };
  const last = f.rows[f.rows.length - 1];
  const monthsOfLife = inp.expenses > 0 ? last.balance / inp.expenses : 0;
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Итоги прогноза">
        <KpiTile label="Дно подушки" value={fmtMoney(f.minBalance)} hint={monthTitle(f.minBalanceMonth)} className={f.minBalance < 0 ? "border-danger-fg/40" : undefined} />
        <KpiTile label="Долг закрыт" value={f.debtClosedMonth ? monthTitle(f.debtClosedMonth) : inp.startDebt > 0 ? "не за горизонт" : "нет долга"} hint={`платежей ${fmtMoney(f.total.payment)}`} gold={!!f.debtClosedMonth} />
        <KpiTile label="На конец периода" value={fmtMoney(last.balance)} hint={`${monthTitle(last.month)}${inp.expenses > 0 ? ` · ≈ ${monthsOfLife.toFixed(1)} мес. жизни` : ""}`} gold={monthsOfLife >= 3} />
        <KpiTile label="Итого за период" value={fmtMoney(f.total.change)} hint={`доход ${fmtMoney(f.total.income)} · расходы ${fmtMoney(f.total.expenses)}`} className={f.total.change < 0 ? "border-caution-fg/40" : undefined} />
      </section>

      <section className="surface space-y-3 p-4" aria-labelledby="inp-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="inp-h" className="font-display text-base font-semibold">Вводные</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={fromFacts} title="Доход и расходы = факт прошлого месяца"><Wand2 className="size-4" /> Из факта</Button>
            {accountsTotal > 0 && <Button size="sm" variant="ghost" onClick={() => set({ startBalance: Math.round(accountsTotal * 100) / 100 })} title="Остаток на счету = сумма счетов из настроек">Со счетов</Button>}
            <Button size="sm" variant="ghost" onClick={() => putSetting(KEY, { ...EXCEL_FORECAST })}>Как в книге</Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-4">
          <label className="flex flex-col gap-1 text-xs text-text-muted">Первый месяц<input type="month" value={inp.startMonth} onChange={(e) => e.target.value && set({ startMonth: e.target.value })} className={cx(cls, "w-40")} /></label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Горизонт, мес.<input inputMode="numeric" defaultValue={inp.months} onBlur={(e) => set({ months: Math.max(1, Math.min(36, Number(e.target.value) || 1)) })} className={cx(cls, "w-20")} /></label>
          {field("startBalance", "Остаток на счету")}
          {field("startDebt", "Долг по рассрочкам")}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <fieldset className="space-y-2 rounded-md border border-border p-3"><legend className="px-1 text-xs text-text-muted">Первый месяц · {monthTitle(inp.startMonth)}</legend>
            <div className="flex flex-wrap gap-4">{field("firstIncome", "Доход")}{field("firstExpenses", "Расходы без рассрочки")}{field("firstPayment", "Платёж в рассрочку")}</div>
          </fieldset>
          <fieldset className="space-y-2 rounded-md border border-border p-3"><legend className="px-1 text-xs text-text-muted">Далее, в месяц</legend>
            <div className="flex flex-wrap gap-4">{field("income", "Доход")}{field("expenses", "Расходы")}{field("payment", "Платёж в рассрочку", "платёж не превышает остаток долга")}</div>
          </fieldset>
        </div>
        <div className="space-y-2">
          <div className="caps text-text-muted">Разовые расходы</div>
          <ul className="flex flex-wrap gap-1.5">
            {inp.extras.map((e, i) => (
              <li key={i} className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface-2 px-2.5 py-1 text-xs tnum"><span>{monthTitle(e.month)} · {fmtMoney(e.amount)}{e.note ? ` · ${e.note}` : ""}</span>
                <button type="button" onClick={() => set({ extras: inp.extras.filter((_, j) => j !== i) })} aria-label={`Убрать расход ${fmtMoney(e.amount)} в ${monthTitle(e.month)}`} className="text-text-subtle hover:text-danger-fg"><X className="size-3" /></button></li>
            ))}
          </ul>
          <form onSubmit={(e) => { e.preventDefault(); const amount = num(extra.amount); if (!amount) return; set({ extras: [...inp.extras, { month: extra.month, amount, note: extra.note || undefined }].sort((a, b) => a.month.localeCompare(b.month)) }); setExtra({ ...extra, amount: "", note: "" }); }} className="flex flex-wrap items-center gap-2 text-sm">
            <input type="month" value={extra.month} onChange={(e) => setExtra({ ...extra, month: e.target.value })} aria-label="Месяц разового расхода" className={cx(cls, "w-40")} />
            <input inputMode="decimal" value={extra.amount} onChange={(e) => setExtra({ ...extra, amount: e.target.value })} placeholder="Сумма" aria-label="Сумма разового расхода" className={cx(cls, "w-28")} />
            <input value={extra.note} onChange={(e) => setExtra({ ...extra, note: e.target.value })} placeholder="Что это (общежитие, поездка…)" aria-label="Комментарий" className={cx(cls, "w-56")} />
            <Button type="submit" size="sm"><Plus className="size-4" /> Добавить</Button>
          </form>
        </div>
      </section>

      <ForecastChart rows={f.rows} />

      <section className="surface overflow-x-auto" tabIndex={0} aria-label="Помесячный прогноз (прокручивается)">
        <table className="w-full min-w-[720px] text-sm">
          <thead><tr className="text-left text-xs text-text-muted"><th className="px-3 py-2 font-medium">Месяц</th><th className="px-3 py-2 text-right font-medium">Доход</th><th className="px-3 py-2 text-right font-medium">Расходы</th><th className="px-3 py-2 text-right font-medium">Платёж</th><th className="px-3 py-2 text-right font-medium">За месяц</th><th className="px-3 py-2 text-right font-medium">Остаток</th><th className="px-3 py-2 text-right font-medium">Долг</th><th className="px-3 py-2 font-medium">Комментарий</th></tr></thead>
          <tbody>
            {f.rows.map((r) => (
              <tr key={r.month} className={cx("border-t border-border", r.month === f.minBalanceMonth && "bg-caution-bg/40")}>
                <td className="px-3 py-1.5 font-medium">{monthTitle(r.month)}</td>
                <td className="px-3 py-1.5 text-right tnum">{fmtMoney(r.income)}</td>
                <td className="px-3 py-1.5 text-right tnum">{fmtMoney(r.expenses)}</td>
                <td className="px-3 py-1.5 text-right tnum">{r.payment ? fmtMoney(r.payment) : "—"}</td>
                <td className={cx("px-3 py-1.5 text-right tnum", r.change < 0 ? "text-danger-fg" : "text-ok-fg")}>{r.change > 0 ? "+" : ""}{fmtMoney(r.change)}</td>
                <td className={cx("px-3 py-1.5 text-right font-medium tnum", r.balance < 0 && "text-danger-fg")}>{fmtMoney(r.balance)}</td>
                <td className="px-3 py-1.5 text-right tnum text-text-muted">{r.debt ? fmtMoney(r.debt) : "закрыт"}</td>
                <td className="px-3 py-1.5 text-xs text-text-muted">{r.note ?? (r.month === f.debtClosedMonth ? "Последний платёж по рассрочке — долг закрыт" : r.month === f.minBalanceMonth ? "Дно подушки" : "")}</td>
              </tr>
            ))}
            <tr className="border-t border-border-strong font-medium"><td className="px-3 py-2">Итого за {f.rows.length} мес.</td><td className="px-3 py-2 text-right tnum">{fmtMoney(f.total.income)}</td><td className="px-3 py-2 text-right tnum">{fmtMoney(f.total.expenses)}</td><td className="px-3 py-2 text-right tnum">{fmtMoney(f.total.payment)}</td><td className={cx("px-3 py-2 text-right tnum", f.total.change < 0 ? "text-danger-fg" : "text-ok-fg")}>{fmtMoney(f.total.change)}</td><td /><td /><td /></tr>
          </tbody>
        </table>
      </section>
      <p className="text-xs text-text-subtle">Допущения как в книге: регулярный доход и расходы одинаковы каждый месяц, платёж по рассрочке не превышает остаток долга, крупных незапланированных трат нет. Любая новая подработка — чистый плюс к подушке.</p>
    </div>
  );
}
