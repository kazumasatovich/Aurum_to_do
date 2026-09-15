"use client";
import { useMemo } from "react";
import { AlertTriangle } from "lucide-react";
import { Button, KpiTile, cx } from "@/components/ui/primitives";
import { useFinance } from "@/components/finance/FinanceShell";
import { putSetting } from "@/lib/db/actions";
import { useSetting, useTransactions } from "@/lib/db/hooks";
import { fmtDay, fmtMoney } from "@/lib/domain/dates";
import { EXCEL_DEBT, debtScenarios, type DebtInputs } from "@/lib/domain/forecast";

const KEY = "finance.debt";
const cls = "w-32 rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text tnum outline-none focus:border-accent";
const monthTitle = (m: string) => { const s = fmtDay(`${m}-01`, "LLLL yyyy"); return s[0].toUpperCase() + s.slice(1); };

/** Рассрочка: три сценария закрытия долга + история платежей по тегу «рассрочка». */
export function Debts() {
  const { ready, month } = useFinance();
  const saved = useSetting<DebtInputs | null>(KEY, null);
  const txs = useTransactions();
  const inp: DebtInputs = useMemo(() => saved ?? { ...EXCEL_DEBT, startMonth: month }, [saved, month]);
  const scenarios = useMemo(() => debtScenarios(inp), [inp]);
  const paid = useMemo(() => txs.filter((t) => t.tags.includes("рассрочка") && t.type === "expense").sort((a, b) => b.date.localeCompare(a.date)), [txs]);
  const paidTotal = paid.reduce((s, t) => s + t.amount, 0);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const set = (patch: Partial<DebtInputs>) => putSetting(KEY, { ...inp, ...patch });
  const num = (v: string) => Number(v.replace(/\s/g, "").replace(",", ".")) || 0;
  const field = (k: keyof DebtInputs, label: string) => (
    <label key={k} className="flex flex-col gap-1 text-xs text-text-muted">{label}<input inputMode="decimal" defaultValue={String(inp[k] as number)} onBlur={(e) => { const v = num(e.target.value); if (v !== inp[k]) set({ [k]: v } as Partial<DebtInputs>); }} className={cls} /></label>
  );
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Рассрочка">
        <KpiTile label="Долг на старте" value={fmtMoney(inp.debt)} hint={monthTitle(inp.startMonth)} />
        <KpiTile label="Обязательный платёж" value={fmtMoney(inp.minimum)} hint={`повышенный ${fmtMoney(inp.elevated)}`} />
        <KpiTile label="Оплачено по факту" value={fmtMoney(paidTotal)} hint={`${paid.length} операций с тегом #рассрочка`} />
        <KpiTile label="Закрытие по плану A" value={scenarios[0].closedMonth ? monthTitle(scenarios[0].closedMonth) : "—"} hint={`${scenarios[0].remaining.length} платежей`} gold={!!scenarios[0].closedMonth} />
      </section>

      <section className="surface space-y-3 p-4" aria-labelledby="dinp-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="dinp-h" className="font-display text-base font-semibold">Вводные</h2><Button size="sm" variant="ghost" onClick={() => putSetting(KEY, { ...EXCEL_DEBT })}>Как в книге</Button></div>
        <div className="flex flex-wrap gap-4">
          <label className="flex flex-col gap-1 text-xs text-text-muted">Первый месяц<input type="month" value={inp.startMonth} onChange={(e) => e.target.value && set({ startMonth: e.target.value })} className={cx(cls, "w-40")} /></label>
          {field("debt", "Долг на начало")}{field("minimum", "Обязательный платёж")}{field("elevated", "Повышенный платёж")}{field("extraFirst", "Досрочно в первый месяц")}
        </div>
      </section>

      <div className="grid gap-3 lg:grid-cols-3">
        {scenarios.map((s) => (
          <section key={s.key} className={cx("surface flex flex-col gap-2 p-4", s.key === "A" && "border-plasma-fg/50")} aria-labelledby={`sc-${s.key}`}>
            <h2 id={`sc-${s.key}`} className="font-display text-base font-semibold">{s.title}{s.key === "A" && <span className="ml-2 rounded-sm bg-plasma-bg px-1.5 py-px text-[11px] font-medium text-plasma-fg">рекомендуемый</span>}</h2>
            <p className="text-sm"><span className="font-display text-xl font-bold tnum">{s.closedMonth ? monthTitle(s.closedMonth) : "не закрывается"}</span> <span className="text-text-muted">· {s.remaining.length} мес. · выплачено {fmtMoney(s.totalPaid)}</span></p>
            <ol className="space-y-0.5 text-xs">
              {s.remaining.map((r, i) => (
                <li key={r.month} className="flex justify-between gap-2 border-t border-border py-1 tnum"><span className="text-text-muted">{monthTitle(r.month)}</span><span>−{fmtMoney(s.payments[i])}</span><span className={cx("font-medium", r.debt === 0 && "text-ok-fg")}>{r.debt === 0 ? "закрыт" : fmtMoney(r.debt)}</span></li>
              ))}
            </ol>
            <p className="mt-auto text-xs text-text-muted">{s.description}</p>
          </section>
        ))}
      </div>

      <p className="flex items-start gap-2 rounded-md bg-caution-bg px-3 py-2 text-sm text-caution-fg"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />Сценарии считают рассрочку беспроцентной, как она заявлена. Прежде чем вносить досрочный платёж, подтвердите в банке, что это не ломает условия договора.</p>

      <section className="space-y-2" aria-labelledby="paid-h">
        <h2 id="paid-h" className="font-display text-base font-semibold">Платежи по факту</h2>
        {paid.length === 0 ? <p className="text-sm text-text-muted">Отмечайте платежи по рассрочке тегом <code className="kbd">#рассрочка</code> в комментарии операции — они соберутся здесь.</p> : (
          <ul className="surface divide-y divide-border">
            {paid.slice(0, 24).map((t) => <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-1.5 text-sm"><span className="text-text-muted tnum">{fmtDay(t.date, "d MMM yyyy")}</span><span className="min-w-0 flex-1 truncate text-text-muted">{t.note}</span><span className="font-medium tnum">{fmtMoney(t.amount)}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
