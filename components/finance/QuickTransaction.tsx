"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { addTransaction } from "@/lib/db/actions";
import { useFinCategories } from "@/lib/db/hooks";
import type { FinCategory, PayMethod } from "@/lib/db/types";
import { todayISO } from "@/lib/domain/dates";
import { GROUP_LABEL, METHOD_LABEL, TYPE_OF_GROUP, tagsFromNote } from "@/lib/domain/finance";

/** Одна строка ввода: сумма · категория · способ · комментарий · дата. Enter — сохранить; F — фокус. */
export function QuickTransaction({ autoFocus }: { autoFocus?: boolean }) {
  const cats = useFinCategories();
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [method, setMethod] = useState<PayMethod>("card");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayISO());
  const [saved, setSaved] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const grouped = useMemo(() => { const g = new Map<string, FinCategory[]>(); for (const c of cats.filter((c) => !c.archived)) g.set(c.group, [...(g.get(c.group) ?? []), c]); return g; }, [cats]);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
    const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA") return; if (e.key === "f" || e.key === "F") { e.preventDefault(); ref.current?.focus(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [autoFocus]);
  // категория по умолчанию — «Продукты» (самая частая), пока пользователь не выбрал свою
  const effectiveCategory = categoryId ?? cats.find((c) => c.name === "Продукты")?.id ?? cats[0]?.id ?? "";
  const submit = async () => {
    const value = parseFloat(amount.replace(",", "."));
    const cat = cats.find((c) => c.id === effectiveCategory);
    if (!value || !cat) return;
    await addTransaction({ date, type: TYPE_OF_GROUP[cat.group], categoryId: cat.id, amount: value, method, note: note || undefined, tags: tagsFromNote(note) });
    setAmount(""); setNote(""); setSaved(true); setTimeout(() => setSaved(false), 1500); ref.current?.focus();
  };
  const cls = "rounded-md border border-border bg-surface-1 px-2.5 py-2 text-sm text-text outline-none focus:border-accent";
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="glass flex flex-wrap items-center gap-2 p-3" aria-label="Новая операция">
      <input ref={ref} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Сумма, ₽" aria-label="Сумма" className={cx(cls, "relative w-28 font-display text-base font-semibold tnum")} />
      <select value={effectiveCategory} onChange={(e) => setCategoryId(e.target.value)} aria-label="Категория" className={cx(cls, "relative max-w-56")}>
        {[...grouped.entries()].map(([g, list]) => <optgroup key={g} label={GROUP_LABEL[g as keyof typeof GROUP_LABEL]}>{list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}
      </select>
      <select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)} aria-label="Способ оплаты" className={cx(cls, "relative")}>
        {Object.entries(METHOD_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Комментарий, #теги" aria-label="Комментарий" className={cx(cls, "relative min-w-40 flex-1")} />
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Дата" className={cx(cls, "relative tnum")} />
      <Button type="submit" variant="primary" disabled={!amount} className="relative">{saved ? <><Check className="size-4" /> Записано</> : <>Внести <span className="kbd bg-accent-fg/10 text-accent-fg">↵</span></>}</Button>
    </form>
  );
}
