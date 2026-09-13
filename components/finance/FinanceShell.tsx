"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Wallet } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { useNavHotkeys, useTheme } from "@/components/shell/Sidebar";
import { useDbReady, useFinCategories, useFinSettings, useBudgetPlans, useTransactions } from "@/lib/db/hooks";
import { ensureMonthPlan } from "@/lib/db/actions";
import { fmtDay, todayISO } from "@/lib/domain/dates";
import { monthSummary, type MonthSummary } from "@/lib/domain/finance";

const NAV = [
  { href: "/finance", label: "Обзор" },
  { href: "/finance/transactions", label: "Транзакции" },
  { href: "/finance/budget", label: "Бюджет" },
  { href: "/finance/year", label: "Год" },
  { href: "/finance/funds", label: "Фонды" },
  { href: "/finance/forecast", label: "Прогноз" },
  { href: "/finance/debts", label: "Рассрочка" },
  { href: "/finance/settings", label: "Настройки" },
];

interface Ctx { month: string; setMonth: (m: string) => void; summary: MonthSummary | null; ready: boolean }
const FinanceCtx = createContext<Ctx | null>(null);
export const useFinance = () => { const c = useContext(FinanceCtx); if (!c) throw new Error("useFinance outside FinanceShell"); return c; };

const shiftMonth = (m: string, d: number) => { const [y, mo] = m.split("-").map(Number); const t = new Date(Date.UTC(y, mo - 1 + d, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`; };
const monthTitle = (m: string) => { const s = fmtDay(`${m}-01`, "LLLL yyyy"); return s[0].toUpperCase() + s.slice(1); };

export function FinanceShell({ children }: { children: ReactNode }) {
  const ready = useDbReady();
  const path = usePathname();
  const [month, setMonth] = useState(() => todayISO().slice(0, 7));
  const categories = useFinCategories();
  const plans = useBudgetPlans(month);
  const txs = useTransactions();
  const settings = useFinSettings();
  useTheme();
  useNavHotkeys();
  useEffect(() => { if (ready) ensureMonthPlan(month); }, [ready, month]);
  const summary = useMemo(() => (settings ? monthSummary(month, categories, plans, txs, settings) : null), [month, categories, plans, txs, settings]);
  const ctx = useMemo(() => ({ month, setMonth, summary, ready }), [month, summary, ready]);
  return (
    <FinanceCtx.Provider value={ctx}>
      <div className="min-h-dvh">
        <header className="glass sticky top-3 z-[var(--z-sticky)] mx-3 mt-3 flex flex-wrap items-center gap-2 px-3 py-2.5 md:gap-3 md:px-4">
          <Link href="/today" aria-label="Назад в Aurum — Мой день" title="Мой день (G T)" className="grid size-9 shrink-0 place-items-center rounded-md border border-border-strong text-text-muted hover:bg-surface-2 hover:text-text"><ArrowLeft className="size-4" /></Link>
          <Link href="/finance" className="flex items-center gap-2 pr-2">
            <span className="grid size-8 place-items-center rounded-md bg-gold text-accent-fg shadow-glow"><Wallet className="size-4" /></span>
            <span className="font-display text-lg font-bold tracking-display">Финансы</span>
          </Link>
          <nav className="flex max-w-full gap-0.5 overflow-x-auto" aria-label="Разделы финансов">
            {NAV.map((n) => { const active = path === n.href; return <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={cx("shrink-0 rounded-md px-3 py-1.5 text-sm transition-colors", active ? "bg-accent-soft text-text" : "text-text-muted hover:bg-surface-2 hover:text-text")}>{n.label}</Link>; })}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Предыдущий месяц"><ChevronLeft className="size-4" /></Button>
            <span className="min-w-36 text-center font-display text-base font-semibold tnum">{monthTitle(month)}</span>
            <Button size="sm" variant="ghost" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Следующий месяц"><ChevronRight className="size-4" /></Button>
          </div>
        </header>
        <main className="mx-auto max-w-[var(--content-max)] overflow-x-clip px-4 py-5 md:px-6">{children}</main>
      </div>
    </FinanceCtx.Provider>
  );
}
