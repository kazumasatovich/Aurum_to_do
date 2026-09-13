"use client";
import { useState } from "react";
import { Archive, ArchiveRestore, FileSpreadsheet, Plus } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { useFinance } from "@/components/finance/FinanceShell";
import { useFundSaved } from "@/components/finance/Funds";
import { archiveFinCategory, updateFinSettings, upsertFinCategory } from "@/lib/db/actions";
import { useBudgetPlans, useFinCategories, useFinSettings, useFunds, useTransactions } from "@/lib/db/hooks";
import type { FinGroup } from "@/lib/db/types";
import { GROUP_LABEL } from "@/lib/domain/finance";
import { exportFinanceXlsx } from "@/lib/finance/export";

const inputCls = "rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text outline-none focus:border-accent";
const GROUPS: FinGroup[] = ["income", "needs", "wants", "savings"];

export function FinSettingsView() {
  const { month, ready } = useFinance();
  const settings = useFinSettings();
  const categories = useFinCategories();
  const plans = useBudgetPlans(month);
  const txs = useTransactions();
  const funds = useFunds();
  const fundSaved = useFundSaved();
  const [adding, setAdding] = useState<{ name: string; group: FinGroup } | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!ready || !settings) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const pct = (n: number) => Math.round(n * 100);
  const setRule = (k: keyof typeof settings.rule, v: number) => updateFinSettings({ rule: { ...settings.rule, [k]: Math.max(0, Math.min(1, v / 100)) } });
  const ruleSum = pct(settings.rule.needs) + pct(settings.rule.wants) + pct(settings.rule.savings);
  const doExport = async () => { setBusy(true); try { await exportFinanceXlsx({ month, categories, plans, txs, funds, settings, fundSaved }); } finally { setBusy(false); } };
  return (
    <div className="space-y-6">
      <section className="surface space-y-3 p-4" aria-labelledby="rule-h">
        <h2 id="rule-h" className="font-display text-base font-semibold">Правило распределения и цель</h2>
        <div className="flex flex-wrap items-end gap-4 text-sm">
          {(["needs", "wants", "savings"] as const).map((k) => (
            <label key={k} className="flex flex-col gap-1 text-xs text-text-muted">{GROUP_LABEL[k]}, %<input inputMode="numeric" defaultValue={pct(settings.rule[k])} onBlur={(e) => setRule(k, Number(e.target.value) || 0)} className={cx(inputCls, "w-20 tnum")} /></label>
          ))}
          <label className="flex flex-col gap-1 text-xs text-text-muted">Норма сбережений, не ниже %<input inputMode="numeric" defaultValue={pct(settings.savingsGoal)} onBlur={(e) => updateFinSettings({ savingsGoal: Math.max(0, Math.min(1, (Number(e.target.value) || 0) / 100)) })} className={cx(inputCls, "w-24 tnum")} /></label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Начало месяца, день<input inputMode="numeric" defaultValue={settings.monthStartDay} onBlur={(e) => updateFinSettings({ monthStartDay: Math.max(1, Math.min(28, Number(e.target.value) || 1)) })} className={cx(inputCls, "w-20 tnum")} /></label>
        </div>
        <p className={cx("text-xs", ruleSum === 100 ? "text-text-subtle" : "text-caution-fg")}>{ruleSum === 100 ? "Сумма долей — 100 % ✓" : `Сумма долей ${ruleSum} % — обычно 50 / 30 / 20.`}</p>
      </section>

      <section className="space-y-3" aria-labelledby="cats-h">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="cats-h" className="font-display text-base font-semibold">Категории</h2>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-text-muted"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="accent-[var(--color-accent)]" /> показывать архив</label>
            <Button size="sm" variant="primary" onClick={() => setAdding({ name: "", group: "wants" })}><Plus className="size-4" /> Категория</Button>
          </div>
        </div>
        {adding && (
          <form onSubmit={async (e) => { e.preventDefault(); if (!adding.name.trim()) return; await upsertFinCategory({ name: adding.name.trim(), group: adding.group }); setAdding(null); }} className="surface flex flex-wrap items-end gap-3 p-3 text-sm">
            <label className="flex flex-col gap-1 text-xs text-text-muted">Название<input autoFocus value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} className={inputCls} required /></label>
            <label className="flex flex-col gap-1 text-xs text-text-muted">Группа<select value={adding.group} onChange={(e) => setAdding({ ...adding, group: e.target.value as FinGroup })} className={inputCls}>{GROUPS.map((g) => <option key={g} value={g}>{GROUP_LABEL[g]}</option>)}</select></label>
            <Button type="submit" size="sm" variant="primary">Добавить</Button><Button type="button" size="sm" variant="ghost" onClick={() => setAdding(null)}>Отмена</Button>
          </form>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          {GROUPS.map((g) => (
            <div key={g} className="surface divide-y divide-border">
              <div className="px-3 py-2 caps text-text-muted">{GROUP_LABEL[g]}</div>
              {categories.filter((c) => c.group === g && (showArchived || !c.archived)).map((c) => (
                <div key={c.id} className={cx("flex items-center gap-2 px-3 py-1.5 text-sm", c.archived && "text-text-subtle")}>
                  <input defaultValue={c.name} onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && upsertFinCategory({ id: c.id, name: e.target.value.trim(), group: c.group })} aria-label={`Название категории ${c.name}`} className="min-w-0 flex-1 bg-transparent outline-none focus:text-text" />
                  <select value={c.group} onChange={(e) => upsertFinCategory({ id: c.id, name: c.name, group: e.target.value as FinGroup })} aria-label={`Группа категории ${c.name}`} className="rounded-md border border-border bg-surface-1 px-1.5 py-0.5 text-xs text-text">{GROUPS.map((x) => <option key={x} value={x}>{GROUP_LABEL[x]}</option>)}</select>
                  <button type="button" onClick={() => archiveFinCategory(c.id, !c.archived)} aria-label={c.archived ? `Вернуть ${c.name}` : `В архив: ${c.name}`} className="text-text-subtle hover:text-text">{c.archived ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />}</button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className="surface flex flex-wrap items-center gap-3 p-4 text-sm" aria-labelledby="exp-h">
        <FileSpreadsheet className="size-5 text-ok-fg" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 id="exp-h" className="font-display text-base font-semibold">Экспорт в Excel</h2>
          <p className="text-xs text-text-muted">Листы: транзакции, бюджет {month} (план/факт/разница), год, фонды — та же структура, что в «Финансовом планере».</p>
        </div>
        <Button onClick={doExport} disabled={busy}>{busy ? "Готовим…" : "Скачать .xlsx"}</Button>
      </section>
    </div>
  );
}
