"use client";
import { useMemo, useState } from "react";
import { Archive, PiggyBank, Plus } from "lucide-react";
import { Button, EmptyState, KpiTile, ProgressRing, cx } from "@/components/ui/primitives";
import { useFinance } from "@/components/finance/FinanceShell";
import { archiveFund, contributeToFund, upsertFund } from "@/lib/db/actions";
import { useFinCategories, useFunds, useTransactions } from "@/lib/db/hooks";
import type { SinkingFund } from "@/lib/db/types";
import { fmtDay, fmtMoney, todayISO } from "@/lib/domain/dates";
import { fundMath } from "@/lib/domain/finance";

const inputCls = "rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text outline-none focus:border-accent";

/** Накопленное по фонду = база из Excel + операции-сбережения с этим fundId. */
export function useFundSaved() {
  const txs = useTransactions();
  return useMemo(() => {
    const by = new Map<string, number>();
    for (const t of txs) if (t.fundId && t.type === "saving") by.set(t.fundId, (by.get(t.fundId) ?? 0) + t.amount);
    return (f: SinkingFund) => f.saved + (by.get(f.id) ?? 0);
  }, [txs]);
}

export function Funds() {
  const { month, ready } = useFinance();
  const funds = useFunds();
  const categories = useFinCategories();
  const saved = useFundSaved();
  const [editing, setEditing] = useState<Partial<SinkingFund> | null>(null);
  const [topUp, setTopUp] = useState<{ fund: SinkingFund; amount: string } | null>(null);
  const savingsCat = categories.find((c) => c.group === "savings" && !c.archived);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const rows = funds.map((f) => ({ f, saved: saved(f), m: fundMath({ ...f, saved: saved(f) }, month) })).sort((a, b) => (a.f.due < b.f.due ? -1 : 1));
  const totalTarget = rows.reduce((s, r) => s + r.f.target, 0), totalSaved = rows.reduce((s, r) => s + r.saved, 0), monthly = rows.reduce((s, r) => s + r.m.monthly, 0);
  const save = async () => {
    if (!editing?.name?.trim() || !editing.target || !editing.due) return;
    await upsertFund({ id: editing.id, name: editing.name.trim(), target: Number(editing.target), due: editing.due, saved: editing.saved ?? 0 });
    setEditing(null);
  };
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Фонды накопления">
        <KpiTile label="Фондов" value={rows.length} hint="активных целей" />
        <KpiTile label="Накоплено" value={fmtMoney(totalSaved)} hint={`из ${fmtMoney(totalTarget)}`} gold={totalTarget > 0 && totalSaved >= totalTarget} />
        <KpiTile label="Нужно в месяц" value={fmtMoney(Math.round(monthly))} hint="чтобы успеть ко всем срокам" />
        <KpiTile label="Осталось" value={fmtMoney(Math.max(0, totalTarget - totalSaved))} hint="до всех целей" />
      </section>

      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">Фонды накопления</h2>
        <Button variant="primary" size="sm" onClick={() => setEditing({ due: `${month}-28` })}><Plus className="size-4" /> Новый фонд</Button>
      </div>

      {editing && (
        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="surface grid gap-3 p-4 text-sm md:grid-cols-[1fr_140px_150px_auto]" aria-label={editing.id ? "Изменить фонд" : "Новый фонд"}>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Название<input value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Ноутбук, подушка, поездка…" className={inputCls} required /></label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Цель, ₽<input inputMode="numeric" value={editing.target ?? ""} onChange={(e) => setEditing({ ...editing, target: Number(e.target.value.replace(/\s/g, "")) || 0 })} className={cx(inputCls, "tnum")} required /></label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Срок<input type="date" value={editing.due ?? ""} onChange={(e) => setEditing({ ...editing, due: e.target.value })} className={cx(inputCls, "tnum")} required /></label>
          <div className="flex items-end gap-2"><Button type="submit" variant="primary" size="sm">Сохранить</Button><Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)}>Отмена</Button></div>
        </form>
      )}

      {rows.length === 0 ? <EmptyState icon={<PiggyBank className="size-6" />} title="Фондов пока нет" hint="Фонд — это цель с суммой и сроком: приложение считает, сколько откладывать в месяц." /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map(({ f, saved: sv, m }) => {
            const done = sv >= f.target;
            return (
              <li key={f.id} className={cx("surface flex gap-3 p-4", done && "border-plasma-fg/50")}>
                <ProgressRing ratio={Math.min(1, m.progress)} size={56} label={`${f.name}: накоплено ${Math.round(m.progress * 100)}%`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-semibold">{f.name}</h3>
                    <div className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => setEditing(f)} className="text-xs text-text-muted hover:text-text">изменить</button>
                      <button type="button" onClick={() => confirm(`Убрать фонд «${f.name}» в архив?`) && archiveFund(f.id)} aria-label={`В архив: ${f.name}`} className="text-text-subtle hover:text-danger-fg"><Archive className="size-3.5" /></button>
                    </div>
                  </div>
                  <p className="text-sm tnum"><span className={done ? "text-plasma-fg" : ""}>{fmtMoney(sv)}</span> <span className="text-text-muted">из {fmtMoney(f.target)}</span></p>
                  <p className="text-xs text-text-muted">{done ? "Цель достигнута ✓" : `осталось ${fmtMoney(m.remaining)} · по ${fmtMoney(Math.round(m.monthly))} в месяц · ${m.months} мес. до ${fmtDay(f.due, "d MMM yyyy")}`}</p>
                  {!done && (topUp?.fund.id === f.id ? (
                    <form onSubmit={async (e) => { e.preventDefault(); const a = Number(topUp.amount.replace(/\s/g, "")); if (!a || !savingsCat) return; await contributeToFund(f, a, todayISO(), f.categoryId ?? savingsCat.id); setTopUp(null); }} className="mt-2 flex items-center gap-2">
                      <input autoFocus inputMode="numeric" value={topUp.amount} onChange={(e) => setTopUp({ fund: f, amount: e.target.value })} placeholder={String(Math.round(m.monthly))} aria-label="Сумма пополнения" className={cx(inputCls, "w-28 tnum")} />
                      <Button type="submit" size="sm" variant="primary" disabled={!savingsCat}>Пополнить</Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setTopUp(null)}>Отмена</Button>
                    </form>
                  ) : (
                    <button type="button" onClick={() => setTopUp({ fund: f, amount: "" })} className="mt-2 text-xs font-medium text-accent-text underline underline-offset-2">Пополнить</button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-text-subtle">Пополнение создаёт операцию «Сбережение» с привязкой к фонду — она попадёт в бюджет месяца и норму сбережений.</p>
    </div>
  );
}
