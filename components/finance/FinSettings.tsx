"use client";
import { useState } from "react";
import { Archive, ArchiveRestore, FileSpreadsheet } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { useFinance } from "@/components/finance/FinanceShell";
import { useFundSaved } from "@/components/finance/Funds";
import { applyRecurring, archiveFinCategory, updateFinSettings, upsertFinCategory } from "@/lib/db/actions";
import type { RecurringOp } from "@/lib/db/types";
import { fmtMoney } from "@/lib/domain/dates";
import { Landmark, Plus, Repeat, Trash2 } from "lucide-react";
import { nanoid } from "nanoid";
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
  const [recDraft, setRecDraft] = useState<{ name: string; type: "income" | "expense"; categoryId: string; amount: string; day: string } | null>(null);
  const [recMsg, setRecMsg] = useState<string | null>(null);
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

      <section className="surface space-y-3 p-4" aria-labelledby="acc-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="acc-h" className="font-display text-base font-semibold"><Landmark className="mr-1.5 inline size-4" aria-hidden />Счета</h2>
          <span className="text-xs text-text-muted">итого {fmtMoney((settings.accounts ?? []).reduce((a, x) => a + x.balance, 0))}{settings.accountsAsOf ? ` · на ${settings.accountsAsOf}` : ""}</span>
        </div>
        <ul className="space-y-1 text-sm">
          {(settings.accounts ?? []).map((a, i) => (
            <li key={i} className="flex items-center gap-2">
              <input defaultValue={a.name} aria-label={`Название счёта ${i + 1}`} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== a.name) updateFinSettings({ accounts: (settings.accounts ?? []).map((x, j) => (j === i ? { ...x, name: v } : x)) }); }} className="flex-1 rounded-md border border-border bg-surface-1 px-2 py-1 outline-none focus:border-accent" />
              <input inputMode="decimal" defaultValue={a.balance} aria-label={`Остаток: ${a.name}`} onBlur={(e) => { const v = Number(e.target.value.replace(/\s/g, "").replace(",", ".")); if (Number.isFinite(v) && v !== a.balance) updateFinSettings({ accounts: (settings.accounts ?? []).map((x, j) => (j === i ? { ...x, balance: v } : x)), accountsAsOf: new Date().toISOString().slice(0, 10) }); }} className="w-32 rounded-md border border-border bg-surface-1 px-2 py-1 text-right tnum outline-none focus:border-accent" />
              <button type="button" onClick={() => updateFinSettings({ accounts: (settings.accounts ?? []).filter((_, j) => j !== i) })} aria-label={`Удалить счёт ${a.name}`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-4" /></button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
          <Button size="sm" onClick={() => updateFinSettings({ accounts: [...(settings.accounts ?? []), { name: "Новый счёт", balance: 0 }] })}><Plus className="size-4" /> Счёт</Button>
          <span>Остатки — по выписке банка; сумма идёт в советы («месяцев подушки») и как стартовый остаток прогноза.</span>
        </div>
      </section>

      <section className="surface space-y-3 p-4" aria-labelledby="rec-h">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="rec-h" className="font-display text-base font-semibold"><Repeat className="mr-1.5 inline size-4" aria-hidden />Регулярные доходы и траты</h2>
          <Button size="sm" variant="primary" onClick={async () => { const n = await applyRecurring(month); setRecMsg(n ? `Внесено за ${month}: ${n}` : "За этот месяц всё уже внесено"); setTimeout(() => setRecMsg(null), 3000); }} disabled={!(settings.recurring ?? []).some((r) => r.active)}>Внести за {month}</Button>
        </div>
        <p className="text-xs text-text-muted">Пособие, стипендия, помощь семьи, общежитие, абонемент — раз настроил, дальше одна кнопка в месяц. Повторов не будет: каждая операция помечается тегом.</p>
        {recMsg && <p role="status" className="text-xs text-ok-fg">{recMsg}</p>}
        <ul className="divide-y divide-border text-sm">
          {(settings.recurring ?? []).map((r) => (
            <li key={r.id} className={cx("flex flex-wrap items-center gap-2 py-1.5", !r.active && "text-text-subtle")}>
              <input type="checkbox" checked={r.active} onChange={(e) => updateFinSettings({ recurring: (settings.recurring ?? []).map((x) => (x.id === r.id ? { ...x, active: e.target.checked } : x)) })} aria-label={`Активно: ${r.name}`} className="accent-[var(--color-accent)]" />
              <span className={cx("rounded-sm px-1 text-[10px] font-semibold", r.type === "income" ? "bg-ok-bg text-ok-fg" : "bg-danger-bg text-danger-fg")}>{r.type === "income" ? "доход" : "трата"}</span>
              <span className="min-w-0 flex-1 truncate">{r.name} <span className="text-xs text-text-muted">· {categories.find((c) => c.id === r.categoryId)?.name ?? "—"} · {r.day}-го</span></span>
              <span className="tnum">{fmtMoney(r.amount)}</span>
              <button type="button" onClick={() => updateFinSettings({ recurring: (settings.recurring ?? []).filter((x) => x.id !== r.id) })} aria-label={`Удалить ${r.name}`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-4" /></button>
            </li>
          ))}
          {(settings.recurring ?? []).length === 0 && <li className="py-2 text-xs text-text-subtle">Пока пусто. Например: «Пособие» · доход · 25 135 ₽ · 16-го; «Общежитие» · трата · 15 000 ₽ · 1-го.</li>}
        </ul>
        {recDraft ? (
          <form onSubmit={async (e) => { e.preventDefault(); const amount = Number(recDraft.amount.replace(/\s/g, "").replace(",", ".")); if (!recDraft.name.trim() || !recDraft.categoryId || !(amount > 0)) return; const op: RecurringOp = { id: nanoid(6), name: recDraft.name.trim(), type: recDraft.type, categoryId: recDraft.categoryId, amount, day: Math.min(31, Math.max(1, Number(recDraft.day) || 1)), active: true }; await updateFinSettings({ recurring: [...(settings.recurring ?? []), op] }); setRecDraft(null); }} className="flex flex-wrap items-end gap-2 rounded-md border border-dashed border-accent/50 p-2 text-sm">
            <label className="flex flex-col gap-1 text-xs text-text-muted">Название<input autoFocus value={recDraft.name} onChange={(e) => setRecDraft({ ...recDraft, name: e.target.value })} className="w-44 rounded-md border border-border bg-surface-1 px-2 py-1 text-sm text-text outline-none focus:border-accent" /></label>
            <label className="flex flex-col gap-1 text-xs text-text-muted">Тип<select value={recDraft.type} onChange={(e) => setRecDraft({ ...recDraft, type: e.target.value as "income" | "expense", categoryId: "" })} className="rounded-md border border-border bg-surface-1 px-2 py-1 text-sm text-text outline-none focus:border-accent"><option value="income">доход</option><option value="expense">трата</option></select></label>
            <label className="flex flex-col gap-1 text-xs text-text-muted">Категория<select value={recDraft.categoryId} onChange={(e) => setRecDraft({ ...recDraft, categoryId: e.target.value })} className="max-w-52 rounded-md border border-border bg-surface-1 px-2 py-1 text-sm text-text outline-none focus:border-accent"><option value="">—</option>{categories.filter((c) => !c.archived && (recDraft.type === "income" ? c.group === "income" : c.group !== "income")).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label className="flex flex-col gap-1 text-xs text-text-muted">Сумма<input inputMode="decimal" value={recDraft.amount} onChange={(e) => setRecDraft({ ...recDraft, amount: e.target.value })} className="w-28 rounded-md border border-border bg-surface-1 px-2 py-1 text-sm tnum text-text outline-none focus:border-accent" /></label>
            <label className="flex flex-col gap-1 text-xs text-text-muted">День<input inputMode="numeric" value={recDraft.day} onChange={(e) => setRecDraft({ ...recDraft, day: e.target.value })} className="w-16 rounded-md border border-border bg-surface-1 px-2 py-1 text-sm tnum text-text outline-none focus:border-accent" /></label>
            <Button type="submit" size="sm" variant="primary">Добавить</Button><Button type="button" size="sm" variant="ghost" onClick={() => setRecDraft(null)}>Отмена</Button>
          </form>
        ) : <Button size="sm" onClick={() => setRecDraft({ name: "", type: "income", categoryId: "", amount: "", day: "1" })}><Plus className="size-4" /> Регулярная операция</Button>}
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
