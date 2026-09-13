"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Dumbbell, Settings2 } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import type { Window } from "@/lib/domain/schedule";
import { DAY_BY_ID } from "@/lib/training/data/program";
import { weekPlan } from "@/lib/training/data/mesocycle";
import { usePlannedWorkouts, useTrainingSettings } from "@/lib/training/store";
import { hhmmToMinutes, currentMinutes } from "@/lib/domain/dates";
import { notify } from "@/lib/reminders/notify";

/** Тренировка дня из мезоцикла: день ротации, длительность, предложенное окно между парами. */
export function WorkoutCard({ today, windows }: { today: string; windows: Window[] }) {
  const w = usePlannedWorkouts(today, today)[0];
  const settings = useTrainingSettings();
  const slot = w ? (windows.find((x) => x.minutes >= w.durationMin + 30) ?? windows[windows.length - 1]) : undefined;
  // Напоминание «в зал» за 15 минут до окна между парами — один раз в день, пока вкладка открыта.
  useEffect(() => {
    if (!w || w.done || !slot || !settings.gymReminder) return;
    const key = `aurum.gym-reminded:${today}`;
    try { if (localStorage.getItem(key)) return; } catch { return; }
    const fireAt = hhmmToMinutes(slot.start) - 15;
    const delay = Math.max(0, (fireAt - currentMinutes()) * 60_000);
    if (currentMinutes() > hhmmToMinutes(slot.end)) return; // окно уже прошло
    const id = setTimeout(() => {
      try { localStorage.setItem(key, "1"); } catch {}
      notify(`Зал через 15 минут · ${DAY_BY_ID[w.day].title}`, `Окно ${slot.start}–${slot.end}, ~${w.durationMin} мин`, { tag: "gym", href: "/training" });
    }, delay);
    return () => clearTimeout(id);
  }, [w, slot, settings.gymReminder, today]);
  if (!w) return null;
  const day = DAY_BY_ID[w.day];
  const plan = weekPlan(w.week);
  return (
    <Link href="/training" className={cx("surface lift flex items-center gap-3 px-3.5 py-3", w.done && "opacity-70")}>
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-cat-health-fill/20 text-cat-health"><Dumbbell className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><span className="font-display font-semibold">Тренировка · {day.title}</span><span className="rounded-sm bg-surface-3 px-1.5 py-px text-[11px] text-text-muted">неделя {w.week}{plan.isDeload ? " · разгрузка" : ""}</span>{w.done && <span className="text-[11px] font-medium text-ok-fg">✓ сделано</span>}</div>
        <div className="truncate text-xs text-text-muted">{day.subtitle} · ~{w.durationMin} мин{slot && !w.done ? ` · окно ${slot.start}–${slot.end}` : ""} · RIR {plan.rirBase}/{plan.rirIso}</div>
      </div>
      <span className="text-xs text-text-subtle"><Settings2 className="size-4" aria-hidden /></span>
    </Link>
  );
}
