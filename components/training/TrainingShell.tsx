"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { ArrowLeft, BookOpen, Compass, Dumbbell, Settings, TrendingUp, Utensils, type LucideIcon } from "lucide-react";
import { IconAvatar } from "@/components/ui/Avatar";
import { MobileNav, useNavHotkeys, useTheme } from "@/components/shell/Sidebar";
import { Rail } from "@/components/shell/Rail";
import { PaneHeader, Row, TwoPane } from "@/components/shell/TwoPane";
import { useDbReady, useSportEnabled } from "@/lib/db/hooks";
import type { TrainingSession, TrainingSet, TrainingSettings } from "@/lib/db/types";
import { MESOCYCLE_WEEKS, weekPlan, type WeekPlan } from "@/lib/training/data/mesocycle";
import { buildHistory } from "@/lib/training/history";
import { useSessions, useSets, useTrainingSettings } from "@/lib/training/store";
import { currentWeek, sessionsToNextWeek, type LastPerformance } from "@/lib/training/training";

const NAV: { href: string; label: string; hint: string; icon: LucideIcon }[] = [
  { href: "/training", label: "Сегодня", hint: "тренировка дня и план недели", icon: Dumbbell },
  { href: "/training/diary", label: "Дневник", hint: "история, вес, замеры, фото", icon: BookOpen },
  { href: "/training/progress", label: "Прогресс", hint: "объём, e1RM, вес тела", icon: TrendingUp },
  { href: "/training/nutrition", label: "Питание", hint: "рацион дня и энергобаланс", icon: Utensils },
  { href: "/training/guide", label: "Гид", hint: "мезоцикл, техника, принципы", icon: Compass },
  { href: "/training/settings", label: "Настройки", hint: "дни, веса, импорт", icon: Settings },
];

interface Ctx { ready: boolean; settings: TrainingSettings; sessions: TrainingSession[]; sets: TrainingSet[]; week: number; plan: WeekPlan; toNextWeek: number; history: Map<string, LastPerformance[]> }
const TrainingCtx = createContext<Ctx | null>(null);
export const useTraining = () => { const c = useContext(TrainingCtx); if (!c) throw new Error("useTraining outside TrainingShell"); return c; };

export function TrainingShell({ children }: { children: ReactNode }) {
  const enabled = useSportEnabled();
  useTheme();
  if (enabled === undefined) return null;
  if (!enabled) return <main className="mx-auto max-w-lg space-y-3 p-6"><h1 className="text-xl font-semibold">Спорт скрыт</h1><Link className="text-accent-text underline" href="/settings">Настройки → Оформление и разделы</Link></main>;
  return <EnabledTrainingShell>{children}</EnabledTrainingShell>;
}

function EnabledTrainingShell({ children }: { children: ReactNode }) {
  const ready = useDbReady();
  const path = usePathname();
  const router = useRouter();
  const settings = useTrainingSettings();
  const sessions = useSessions();
  const sets = useSets();
  const week = currentWeek(settings, sessions);
  useNavHotkeys();
  const ctx = useMemo<Ctx>(() => ({ ready, settings, sessions, sets, week, plan: weekPlan(week), toNextWeek: sessionsToNextWeek(settings, sessions), history: buildHistory(sessions, sets) }), [ready, settings, sessions, sets, week]);
  const list = (
    <>
      <PaneHeader title="Массанабор" subtitle={`Неделя ${week} / ${MESOCYCLE_WEEKS} · мезоцикл ${settings.mesocycle}`} actions={<Link href="/today" aria-label="Мой день" title="Мой день (G T)" className="grid size-9 shrink-0 place-items-center rounded-md border border-border-strong text-text-muted hover:bg-surface-2 hover:text-text"><ArrowLeft className="size-4" /></Link>} />
      <div className="list-scroll">
        {NAV.map((n) => <Row key={n.href} active={path === n.href} onClick={() => router.push(n.href)} avatar={<IconAvatar icon={n.icon} tone="health" />} title={n.label} preview={n.hint} />)}
      </div>
    </>
  );
  return (
    <TrainingCtx.Provider value={ctx}>
      <div className="app-shell">
        <Rail />
        <div className="app-main"><TwoPane list={list} showDetail mobileBar={<nav className="flex gap-1 overflow-x-auto" aria-label="Разделы">{NAV.map((n) => <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined} className={path === n.href ? "shrink-0 rounded-pill bg-accent px-3 py-1 text-xs font-medium text-accent-fg" : "shrink-0 rounded-pill bg-surface-2 px-3 py-1 text-xs font-medium text-text-muted"}>{n.label}</Link>)}</nav>}>{children}</TwoPane></div>
        <MobileNav />
      </div>
    </TrainingCtx.Provider>
  );
}
