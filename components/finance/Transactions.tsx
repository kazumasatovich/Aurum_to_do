"use client";
import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { EmptyState, cx } from "@/components/ui/primitives";
import { useFinance } from "@/components/finance/FinanceShell";
import { QuickTransaction } from "@/components/finance/QuickTransaction";
import { deleteTransaction } from "@/lib/db/actions";
import { useFinCategories, useTransactions } from "@/lib/db/hooks";
import type { FinGroup } from "@/lib/db/types";
import { fmtDay, fmtMoneyExact } from "@/lib/domain/dates";
import { GROUP_LABEL, METHOD_LABEL } from "@/lib/domain/finance";

const GROUP_TONE: Record<FinGroup, string> = { income: "text-chart-income", needs: "text-chart-needs", wants: "text-chart-wants", savings: "text-chart-savings" };

export function Transactions() {
  const { month, ready } = useFinance();
  const cats = useFinCategories();
  const all = useTransactions();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<FinGroup | "all">("all");
  const catMap = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);
  const rows = useMemo(() => all
    .filter((t) => t.date.startsWith(month))
    .filter((t) => group === "all" || catMap.get(t.categoryId)?.group === group)
    .filter((t) => !q || `${catMap.get(t.categoryId)?.name ?? ""} ${t.note ?? ""} ${t.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1)), [all, month, group, q, catMap]);
  const byDay = useMemo(() => { const m = new Map<string, typeof rows>(); for (const r of rows) m.set(r.date, [...(m.get(r.date) ?? []), r]); return [...m.entries()]; }, [rows]);
  const total = rows.reduce((s, t) => s + (t.type === "income" ? t.amount : -t.amount), 0);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  return (
    <div className="space-y-4">
      <QuickTransaction autoFocus />
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по категории, комментарию, #тегу" aria-label="Поиск" className="min-w-64 flex-1 rounded-md border border-border bg-surface-1 px-3 py-2 text-sm outline-none focus:border-accent" />
        <div role="tablist" className="flex max-w-full overflow-x-auto rounded-pill border border-border bg-surface-2 p-0.5 text-xs">
          {(["all", "income", "needs", "wants", "savings"] as const).map((g) => <button key={g} role="tab" aria-selected={group === g} onClick={() => setGroup(g)} className={cx("shrink-0 rounded-pill px-3 py-1 font-medium", group === g ? "bg-accent text-accent-fg" : "text-text-muted")}>{g === "all" ? "Все" : GROUP_LABEL[g]}</button>)}
        </div>
        <span className="ml-auto text-sm text-text-muted">{rows.length} операций · итог <span className={cx("font-semibold tnum", total < 0 ? "text-danger-fg" : "text-ok-fg")}>{fmtMoneyExact(total)}</span></span>
      </div>
      {rows.length === 0 ? <EmptyState title="Операций нет" hint="Внеси первую операцию в строке выше — лист «Бюджет» посчитает всё сам." /> : (
        <div className="surface divide-y divide-border">
          {byDay.map(([date, list]) => (
            <section key={date}>
              <h3 className="sticky top-16 bg-surface-1 px-4 py-1.5 text-xs font-medium text-text-muted">{(() => { const d = fmtDay(date, "EEEE, d MMMM"); return d[0].toUpperCase() + d.slice(1); })()}</h3>
              {list.map((t) => { const c = catMap.get(t.categoryId); return (
                <div key={t.id} className="group flex items-center gap-3 px-4 py-2 text-sm hover:bg-surface-2">
                  <span className={cx("w-32 shrink-0 truncate font-medium", c && GROUP_TONE[c.group])}>{c?.name ?? "—"}</span>
                  <span className="min-w-0 flex-1 truncate text-text-muted">{t.note}{t.tags.length > 0 && <span className="ml-1 text-xs text-text-subtle">{t.tags.map((x) => `#${x}`).join(" ")}</span>}</span>
                  <span className="hidden w-32 shrink-0 text-xs text-text-subtle md:inline">{METHOD_LABEL[t.method]}</span>
                  <span className={cx("w-28 shrink-0 text-right font-semibold tnum", t.type === "income" ? "text-ok-fg" : "text-text")}>{t.type === "income" ? "+" : "−"}{fmtMoneyExact(t.amount)}</span>
                  <button onClick={() => deleteTransaction(t.id)} aria-label="Удалить операцию" className="text-text-subtle opacity-0 hover:text-danger-fg focus:opacity-100 group-hover:opacity-100"><Trash2 className="size-3.5" /></button>
                </div>
              ); })}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
