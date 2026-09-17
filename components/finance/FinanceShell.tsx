"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, BarChart3, ChevronLeft, ChevronRight, List, Percent, PieChart, PiggyBank, Settings, Table2, TrendingUp, type LucideIcon } from "lucide-react";
import { IconAvatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/primitives";
import { MobileNav, useNavHotkeys, useTheme } from "@/components/shell/Sidebar";
import { Rail } from "@/components/shell/Rail";
import { PaneHeader, Row, TwoPane } from "@/components/shell/TwoPane";
import { useDbReady, useFinCategories, useFinSettings, useBudgetPlans, useTransactions } from "@/lib/db/hooks";
import { ensureMonthPlan } from "@/lib/db/actions";
import { fmtDay, fmtMoney, todayISO } from "@/lib/domain/dates";
import { monthSummary, type MonthSummary } from "@/lib/domain/finance";

const NAV: { href: string; label: string; hint: string; icon: LucideIcon }[] = [
  { href: "/finance", label: "Обзор", hint: "KPI месяца, 50/30/20, диаграммы", icon: PieChart },
  { href: "/finance/transactions", label: "Транзакции", hint: "журнал, быстрый ввод, теги", icon: List },
  { href: "/finance/budget", label: "Бюджет", hint: "план / факт по категориям", icon: Table2 },
  { href: "/finance/year", label: "Год", hint: "динамика по месяцам", icon: BarChart3 },
  { href: "/finance/funds", label: "Фонды", hint: "цели накопления", icon: PiggyBank },
  { href: "/finance/forecast", label: "Прогноз", hint: "денежный поток на 10 месяцев", icon: TrendingUp },
  { href: "/finance/debts", label: "Рассрочка", hint: "три сценария закрытия", icon: Percent },
  { href: "/finance/settings", label: "Настройки", hint: "категории, норма сбережений, экспорт", icon: Settings },
];

interface Ctx { month: string; setMonth: (m: string) => void; summary: MonthSummary | null; ready: boolean }
const FinanceCtx = createContext<Ctx | null>(null);
export const useFinance = () => { const c = useContext(FinanceCtx); if (!c) throw new Error("useFinance outside FinanceShell"); return c; };

const shiftMonth = (m: string, d: number) => { const [y, mo] = m.split("-").map(Number); const t = new Date(Date.UTC(y, mo - 1 + d, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`; };
const monthTitle = (m: string) => { const s = fmtDay(`${m}-01`, "LLLL yyyy"); return s[0].toUpperCase() + s.slice(1); };

export function FinanceShell({ children }: { children: ReactNode }) {
  const ready = useDbReady();
  const path = usePathname();
  const router = useRouter();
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
  const list = (
    <>
      <PaneHeader title="Финансы" subtitle={summary ? `свободно ${fmtMoney(summary.free)} · норма ${Math.round(summary.savingsRate * 100)} %` : "загружаем…"} actions={<Link href="/today" aria-label="Мой день" title="Мой день (G T)" className="grid size-9 shrink-0 place-items-center rounded-md border border-border-strong text-text-muted hover:bg-surface-2 hover:text-text"><ArrowLeft className="size-4" /></Link>}>
        <div className="flex items-center justify-between gap-1">
          <Button size="sm" variant="ghost" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Предыдущий месяц"><ChevronLeft className="size-4" /></Button>
          <span className="font-display text-sm font-semibold tnum">{monthTitle(month)}</span>
          <Button size="sm" variant="ghost" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Следующий месяц"><ChevronRight className="size-4" /></Button>
        </div>
      </PaneHeader>
      <div className="list-scroll">
        {NAV.map((n) => <Row key={n.href} active={path === n.href} onClick={() => router.push(n.href)} avatar={<IconAvatar icon={n.icon} tone="accent" />} title={n.label} preview={n.hint} />)}
      </div>
    </>
  );
  return (
    <FinanceCtx.Provider value={ctx}>
      <div className="app-shell">
        <Rail />
        <div className="app-main"><TwoPane list={list} showDetail mobileBar={<nav className="flex gap-1 overflow-x-auto" aria-label="Разделы">{NAV.map((n) => <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined} className={path === n.href ? "shrink-0 rounded-pill bg-accent px-3 py-1 text-xs font-medium text-accent-fg" : "shrink-0 rounded-pill bg-surface-2 px-3 py-1 text-xs font-medium text-text-muted"}>{n.label}</Link>)}</nav>}>{children}</TwoPane></div>
        <MobileNav />
      </div>
    </FinanceCtx.Provider>
  );
}
