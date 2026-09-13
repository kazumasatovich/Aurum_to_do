"use client";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Hero } from "@/components/shell/Hero";
import { Button, DeadlineBadge, cx } from "@/components/ui/primitives";
import { CalendarDnd, DraggableTask, DroppableDay, isoMinutes, justDragged } from "@/components/calendar/dnd";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import { setAttendance, updateTask } from "@/lib/db/actions";
import { useAttendance, useCategories, useClassRules, useCourses, useDbReady, useSemester, useTasks } from "@/lib/db/hooks";
import type { Task } from "@/lib/db/types";
import { addISODays, fmtDay, hhmmToMinutes, mondayOf, todayISO, currentMinutes } from "@/lib/domain/dates";
import { expandRules, weekParity, type ClassOccurrence } from "@/lib/domain/schedule";
import { deadlineLabel, deadlineTone } from "@/lib/domain/tasks";
import { usePlannedWorkouts } from "@/lib/training/store";
import Link from "next/link";

const DAY_START = 8 * 60, DAY_END = 22 * 60; // сетка 08:00–22:00
const HOUR_H = 56; // = --cal-hour-h
const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export function WeekView() {
  const ready = useDbReady();
  const today = todayISO();
  const [monday, setMonday] = useState(() => mondayOf(today));
  const [open, setOpen] = useState<Task | null>(null);
  const sunday = addISODays(monday, 6);
  const semester = useSemester();
  const rules = useClassRules();
  const courses = useCourses();
  const categories = useCategories();
  const attendance = useAttendance(monday, sunday);
  const tasks = useTasks();
  const workouts = usePlannedWorkouts(monday, sunday);
  const occ = useMemo(() => (semester ? expandRules(rules, monday, sunday, semester.parityAnchor, { attendance }) : []), [rules, monday, sunday, semester, attendance]);
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.code, c])), [courses]);
  const byDay = useMemo(() => { const m = new Map<string, ClassOccurrence[]>(); for (const o of occ) m.set(o.date, [...(m.get(o.date) ?? []), o]); return m; }, [occ]);
  const tops = useMemo(() => tasks.filter((t) => !t.parentId), [tasks]);
  const dueByDay = useMemo(() => { const m = new Map<string, Task[]>(); for (const t of tops) if (t.due && !t.slot && t.due.date >= monday && t.due.date <= sunday) m.set(t.due.date, [...(m.get(t.due.date) ?? []), t]); return m; }, [tops, monday, sunday]);
  const slotByDay = useMemo(() => { const m = new Map<string, Task[]>(); for (const t of tops) if (t.slot) { const d = t.slot.start.slice(0, 10); if (d >= monday && d <= sunday) m.set(d, [...(m.get(d) ?? []), t]); } return m; }, [tops, monday, sunday]);
  const unscheduled = useMemo(() => tops.filter((t) => t.status !== "done" && !t.slot).sort((a, b) => (a.due?.date ?? "9") < (b.due?.date ?? "9") ? -1 : 1), [tops]);
  const parity = semester ? weekParity(monday, semester.parityAnchor) : 1;
  const hours = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START / 60 + i);
  const nowMin = currentMinutes();
  const top = (min: number) => ((min - DAY_START) / 60) * HOUR_H;

  const hero = (
    <Hero>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold md:text-3xl">Календарь</h1>
          <p className="text-sm text-text-muted">{fmtDay(monday, "d MMM")} — {fmtDay(sunday, "d MMM yyyy")}{ready && semester ? ` · ${semester.parityLabels[String(parity) as "1" | "2"]}` : ""}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => setMonday(addISODays(monday, -7))} aria-label="Предыдущая неделя"><ChevronLeft className="size-4" /></Button>
          <Button size="sm" onClick={() => setMonday(mondayOf(today))}>Сегодня</Button>
          <Button size="sm" onClick={() => setMonday(addISODays(monday, 7))} aria-label="Следующая неделя"><ChevronRight className="size-4" /></Button>
        </div>
      </div>
    </Hero>
  );
  if (!ready) return <div className="space-y-4">{hero}<div className="h-96 animate-pulse rounded-lg bg-surface-2" /></div>;

  return (
    <div className="space-y-4">
      {hero}
      <CalendarDnd dayStart={DAY_START} hourHeight={HOUR_H} tasks={tops}>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="surface overflow-x-auto" tabIndex={0} aria-label="Сетка недели (прокручивается)">
            <div className="min-w-[860px]">
              <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-border">
                <div />
                {DAYS.map((d, i) => {
                  const date = addISODays(monday, i); const isToday = date === today;
                  return (
                    <div key={d} className={cx("border-l border-border px-2 py-2 text-center", isToday && "bg-accent-soft")}>
                      <div className={cx("caps", isToday ? "text-accent-text" : "text-text-muted")}>{d}</div>
                      <div className={cx("font-display text-lg font-semibold tnum", isToday && "text-accent-text")}>{fmtDay(date, "d")}</div>
                      <div className="mt-1 flex flex-wrap justify-center gap-1">
                        {workouts.filter((w) => w.date === date).map((w) => <Link key={w.date} href="/training" title={`Тренировка · день ${w.day} · ~${w.durationMin} мин`} className={cx("rounded-sm px-1 text-[10px] font-medium hover:underline", w.done ? "bg-ok-bg text-ok-fg" : "bg-cat-health-fill/25 text-cat-health")}>🏋 {w.day}</Link>)}
                        {(dueByDay.get(date) ?? []).slice(0, 3).map((t) => (
                          <button key={t.id} type="button" onClick={() => setOpen(t)} title={`${t.title} — дедлайн`} className={cx("max-w-full cursor-pointer truncate rounded-sm px-1 text-[10px] font-medium underline-offset-2 hover:underline", t.status === "done" ? "bg-surface-3 text-text-subtle line-through" : date < today ? "bg-danger-bg text-danger-fg" : "bg-warning-bg text-warning-fg")}>{t.title}</button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]" style={{ height: ((DAY_END - DAY_START) / 60) * HOUR_H }}>
                <div className="relative">
                  {hours.map((h) => <div key={h} className="absolute right-2 -translate-y-1/2 text-[11px] tnum text-text-subtle" style={{ top: (h - DAY_START / 60) * HOUR_H }}>{String(h).padStart(2, "0")}:00</div>)}
                </div>
                {DAYS.map((_, i) => {
                  const date = addISODays(monday, i); const isToday = date === today;
                  return (
                    <DroppableDay key={i} date={date} className={cx("relative border-l border-border", isToday && "bg-accent-soft/40")}>
                      {hours.map((h) => <div key={h} className="absolute inset-x-0 border-t border-border/60" style={{ top: (h - DAY_START / 60) * HOUR_H }} />)}
                      {isToday && nowMin > DAY_START && nowMin < DAY_END && <div className="absolute inset-x-0 z-10 h-px bg-accent" style={{ top: top(nowMin) }}><span className="absolute -left-1 -top-1 size-2 rounded-full bg-accent" /></div>}
                      {(byDay.get(date) ?? []).map((o) => {
                        const color = courseMap.get(o.courseCode)?.color ?? "study";
                        const skipping = o.attendance === "skipping";
                        const past = date < today || (date === today && hhmmToMinutes(o.end) <= nowMin);
                        return (
                          <button type="button" key={o.key} onClick={() => !past && setAttendance(o.ruleId, o.date, skipping ? null : "skipping")}
                            title={`${o.courseCode} ${o.kind} · ${o.start}–${o.end}${o.room ? ` · ауд. ${o.room}` : ""}${skipping ? " · не пойду (нажми, чтобы вернуть)" : past ? "" : " · нажми: не пойду"}`}
                            className={cx("absolute inset-x-1 overflow-hidden rounded-md border-l-[3px] px-1.5 py-1 text-left text-[11px] leading-tight transition-colors", skipping ? "bg-transparent text-text-subtle line-through" : past ? "bg-surface-1 text-text-muted" : "bg-surface-2 hover:bg-surface-3")}
                            style={{ top: top(hhmmToMinutes(o.gridStart)) + 1, height: top(hhmmToMinutes(o.end)) - top(hhmmToMinutes(o.gridStart)) - 2, borderColor: `var(--color-cat-${color}-fill)` }}>
                            <div className="truncate font-semibold">{o.courseCode} <span className={cx("font-normal", !past && !skipping && "text-text-muted")}>{o.kind}</span></div>
                            <div className={cx("truncate tnum", !past && !skipping && "text-text-muted")}>{o.start}–{o.end}{o.room ? ` · ${o.room}` : o.online ? " · онлайн" : ""}</div>
                          </button>
                        );
                      })}
                      {(slotByDay.get(date) ?? []).map((t) => {
                        const s = isoMinutes(t.slot!.start), e = isoMinutes(t.slot!.end);
                        const cat = categories.find((c) => c.id === t.categoryId);
                        return (
                          <DraggableTask key={t.id} task={t} className="absolute inset-x-1.5 z-[5]" style={{ top: top(s) + 1, height: Math.max(22, top(e) - top(s) - 2) }}>
                            <div role="button" tabIndex={0} aria-label={`${t.title}, ${t.slot!.start.slice(11, 16)}–${t.slot!.end.slice(11, 16)}: открыть`}
                              onClick={() => { if (!justDragged()) setOpen(t); }} onKeyDown={(e) => { if (e.key === "Enter") setOpen(t); }}
                              className={cx("group flex h-full cursor-pointer flex-col overflow-hidden rounded-md border border-accent/60 bg-accent-soft px-1.5 py-1 text-[11px] leading-tight shadow-1 transition-colors hover:border-accent hover:bg-accent-soft/80 active:cursor-grabbing", t.status === "done" && "opacity-60 line-through")}>
                              <div className="flex items-start gap-1">
                                <span className="min-w-0 flex-1 truncate font-semibold">{t.title}</span>
                                <button type="button" onClick={(e) => { e.stopPropagation(); updateTask(t.id, { slot: undefined }); }} onPointerDown={(e) => e.stopPropagation()} aria-label="Снять с календаря" className="opacity-0 group-hover:opacity-100 focus:opacity-100"><X className="size-3" /></button>
                              </div>
                              <div className="truncate tnum text-text-muted">{t.slot!.start.slice(11, 16)}–{t.slot!.end.slice(11, 16)}{cat ? ` · ${cat.name}` : ""}</div>
                            </div>
                          </DraggableTask>
                        );
                      })}
                    </DroppableDay>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="surface flex max-h-[640px] flex-col gap-2 overflow-y-auto p-3" aria-labelledby="unsched-h">
            <div className="flex items-baseline justify-between"><h2 id="unsched-h" className="font-display text-base font-semibold">Не в календаре</h2><span className="text-xs text-text-subtle">{unscheduled.length}</span></div>
            <p className="text-xs text-text-muted">Перетащи задачу на день и время. Без мыши: открой задачу → «Запланировать».</p>
            {unscheduled.map((t) => (
              <DraggableTask key={t.id} task={t} handle className="flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm">
                <button type="button" onClick={() => setOpen(t)} className="min-w-0 flex-1 text-left">
                  <div className="truncate">{t.title}</div>
                  {t.due && <DeadlineBadge tone={deadlineTone(t.due.date, today)} label={deadlineLabel(t.due.date, today)} />}
                </button>
              </DraggableTask>
            ))}
            {unscheduled.length === 0 && <p className="py-6 text-center text-sm text-text-muted">Всё запланировано ✓</p>}
          </aside>
        </div>
        <p className="text-xs text-text-subtle">Клик по паре — «не пойду» (и обратно). Задачи в сетке можно перетаскивать; × — снять с календаря.</p>
        {open && <TaskDrawer task={tasks.find((t) => t.id === open.id) ?? open} all={tasks} categories={categories} today={today} onClose={() => setOpen(null)} />}
      </CalendarDnd>
    </div>
  );
}
