"use client";
import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Play, Timer } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { db } from "@/lib/db";
import type { Category, Task } from "@/lib/db/types";
import { addISODays, fmtDay } from "@/lib/domain/dates";
import { DEFAULT_FOCUS, startFocus, useFocus, type FocusSettings } from "@/lib/focus/store";

const DAYS = 14;

/** Карточка фокуса на «Моём дне»: сегодня, 14 дней столбиками (CSS), топ категорий за неделю, быстрый старт. */
export function FocusStats({ today, tasks, categories }: { today: string; tasks: Task[]; categories: Category[] }) {
  const from = addISODays(today, -(DAYS - 1));
  const rowsQ = useLiveQuery(() => db.pomodoros.where("date").between(from, today, true, true).and((p) => p.kind === "focus").toArray(), [from, today]);
  const rows = useMemo(() => rowsQ ?? [], [rowsQ]);
  const settings = useLiveQuery(async () => ({ ...DEFAULT_FOCUS, ...(((await db.settings.get("focus"))?.value as Partial<FocusSettings> | undefined) ?? {}) }), []) ?? DEFAULT_FOCUS;
  const focus = useFocus();
  const byDay = useMemo(() => { const m = new Map<string, number>(); for (const p of rows) m.set(p.date, (m.get(p.date) ?? 0) + p.minutes); return m; }, [rows]);
  const days = Array.from({ length: DAYS }, (_, i) => addISODays(from, i));
  const max = Math.max(settings.focusMin * 2, ...days.map((d) => byDay.get(d) ?? 0));
  const todayMin = byDay.get(today) ?? 0;
  const todayCount = rows.filter((p) => p.date === today && p.completed).length;
  const weekFrom = addISODays(today, -6);
  const byCat = useMemo(() => {
    const cat = new Map(tasks.map((t) => [t.id, t.categoryId]));
    const m = new Map<string, number>();
    for (const p of rows) if (p.date >= weekFrom) { const c = (p.taskId && cat.get(p.taskId)) || "—"; m.set(c, (m.get(c) ?? 0) + p.minutes); }
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, min]) => ({ name: categories.find((c) => c.id === id)?.name ?? "без категории", min }));
  }, [rows, tasks, categories, weekFrom]);
  const weekMin = rows.filter((p) => p.date >= weekFrom).reduce((s, p) => s + p.minutes, 0);
  return (
    <section className="surface space-y-3 p-4" aria-labelledby="focus-h">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="focus-h" className="font-display text-base font-semibold"><Timer className="mr-1.5 inline size-4 text-nebula-fg" aria-hidden />Фокус</h2>
        <Button size="sm" variant={focus.status === "idle" ? "primary" : "ghost"} disabled={focus.status !== "idle"} onClick={() => startFocus({ minutes: settings.focusMin })}><Play className="size-4" /> {settings.focusMin} мин</Button>
      </div>
      <p className="text-sm"><span className="font-display text-xl font-bold tnum">{Math.round(todayMin)} мин</span> <span className="text-text-muted">сегодня · {todayCount} {todayCount === 1 ? "помидор" : todayCount < 5 ? "помидора" : "помидоров"} · за неделю {Math.round(weekMin)} мин</span></p>
      <div className="flex h-16 items-end gap-1" role="img" aria-label={`Минуты фокуса за ${DAYS} дней: ${days.map((d) => `${fmtDay(d, "d.MM")} — ${Math.round(byDay.get(d) ?? 0)}`).join(", ")}`}>
        {days.map((d) => { const v = byDay.get(d) ?? 0; return <div key={d} title={`${fmtDay(d, "d MMM")}: ${Math.round(v)} мин`} className={cx("flex-1 rounded-t-sm", d === today ? "bg-accent" : v ? "bg-nebula-fg/70" : "bg-surface-3")} style={{ height: `${Math.max(4, (v / max) * 100)}%` }} />; })}
      </div>
      {byCat.length > 0 && <p className="text-xs text-text-muted">Неделя по категориям: {byCat.map((c) => `${c.name} ${Math.round(c.min)} мин`).join(" · ")}</p>}
    </section>
  );
}
