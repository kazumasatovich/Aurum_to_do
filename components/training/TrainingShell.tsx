"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { ArrowLeft, Dumbbell } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import { MobileNav, useNavHotkeys, useTheme } from "@/components/shell/Sidebar";
import { useDbReady } from "@/lib/db/hooks";
import type { TrainingSession, TrainingSet, TrainingSettings } from "@/lib/db/types";
import { MESOCYCLE_WEEKS, weekPlan, type WeekPlan } from "@/lib/training/data/mesocycle";
import { buildHistory } from "@/lib/training/history";
import { useSessions, useSets, useTrainingSettings } from "@/lib/training/store";
import { currentWeek, sessionsToNextWeek, type LastPerformance } from "@/lib/training/training";

const NAV = [
  { href: "/training", label: "Сегодня" },
  { href: "/training/diary", label: "Дневник" },
  { href: "/training/progress", label: "Прогресс" },
  { href: "/training/nutrition", label: "Питание" },
  { href: "/training/guide", label: "Гид" },
  { href: "/training/settings", label: "Настройки" },
];

interface Ctx { ready: boolean; settings: TrainingSettings; sessions: TrainingSession[]; sets: TrainingSet[]; week: number; plan: WeekPlan; toNextWeek: number; history: Map<string, LastPerformance[]> }
const TrainingCtx = createContext<Ctx | null>(null);
export const useTraining = () => { const c = useContext(TrainingCtx); if (!c) throw new Error("useTraining outside TrainingShell"); return c; };

export function TrainingShell({ children }: { children: ReactNode }) {
  const ready = useDbReady();
  const path = usePathname();
  const settings = useTrainingSettings();
  const sessions = useSessions();
  const sets = useSets();
  useTheme();
  const week = currentWeek(settings, sessions);
  useNavHotkeys();
  const ctx = useMemo<Ctx>(() => ({ ready, settings, sessions, sets, week, plan: weekPlan(week), toNextWeek: sessionsToNextWeek(settings, sessions), history: buildHistory(sessions, sets) }), [ready, settings, sessions, sets, week]);
  return (
    <TrainingCtx.Provider value={ctx}>
      <div className="min-h-dvh">
        <header className="glass sticky top-3 z-[var(--z-sticky)] mx-3 mt-3 flex flex-wrap items-center gap-2 px-3 py-2.5 md:gap-3 md:px-4">
          <Link href="/today" aria-label="Назад в Aurum — Мой день" title="Мой день (G T)" className="grid size-9 shrink-0 place-items-center rounded-md border border-border-strong text-text-muted hover:bg-surface-2 hover:text-text"><ArrowLeft className="size-4" /></Link>
          <Link href="/training" className="flex items-center gap-2 pr-2">
            <span className="grid size-8 place-items-center rounded-md bg-cat-health-fill text-accent-fg shadow-glow"><Dumbbell className="size-4" /></span>
            <span className="font-display text-lg font-bold tracking-display">Массанабор</span>
          </Link>
          <nav className="flex max-w-full gap-0.5 overflow-x-auto" aria-label="Разделы тренировок">
            {NAV.map((n) => { const active = path === n.href; return <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} className={cx("shrink-0 rounded-md px-3 py-1.5 text-sm transition-colors", active ? "bg-accent-soft text-text" : "text-text-muted hover:bg-surface-2 hover:text-text")}>{n.label}</Link>; })}
          </nav>
          <div className="ml-auto text-sm text-text-muted"><span className="font-display font-semibold text-text tnum">Неделя {week}</span> / {MESOCYCLE_WEEKS} · мезоцикл {settings.mesocycle}</div>
        </header>
        <main className="mx-auto max-w-[var(--content-max)] overflow-x-clip px-4 pb-24 pt-5 md:px-6 md:pb-8">{children}</main>
        <MobileNav />
      </div>
    </TrainingCtx.Provider>
  );
}
