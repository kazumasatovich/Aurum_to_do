"use client";
import { taskBackground, TaskColorMark } from "@/components/tasks/TaskColor";
import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, ClipboardList, Dumbbell, MapPin, Trash2, X } from "lucide-react";
import { CalendarPlus } from "lucide-react";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { WorkspaceSkeleton } from "@/components/ui/WorkspaceSkeleton";
import { Hero } from "@/components/shell/Hero";
import { PaneHeader, Row, TwoPane } from "@/components/shell/TwoPane";
import { Button, DeadlineBadge, cx } from "@/components/ui/primitives";
import { CalendarDnd, DraggableTask, DroppableDay, isoMinutes, justDragged } from "@/components/calendar/dnd";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import { Popover } from "@/components/calendar/Popover";
import { setAttendance, updateTask } from "@/lib/db/actions";
import { useAttendance, useCategories, useClassRules, useCourses, useDbReady, useSemester, useTasks } from "@/lib/db/hooks";
import type { Category, Course, Task } from "@/lib/db/types";
import { addISODays, fmtDay, hhmmToMinutes, mondayOf, todayISO, currentMinutes } from "@/lib/domain/dates";
import { expandRules, weekParity, type ClassOccurrence } from "@/lib/domain/schedule";
import { calendarDays } from "@/lib/domain/task-calendar";
import { deadlineLabel, deadlineTone } from "@/lib/domain/tasks";
import { deleteSession, logQuickSession, sessionHasSets, startSession, toggleSkipped, usePlannedWorkouts } from "@/lib/training/store";
import { DAY_BY_ID } from "@/lib/training/data/program";
import { useRouter } from "next/navigation";
import type { PlannedWorkout } from "@/lib/training/plan";

const DAY_START = 8 * 60, DAY_END = 22 * 60; // сетка 08:00–22:00
const HOUR_H = 56; // = --cal-hour-h
const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const MODES = [{ v: "day", l: "День" }, { v: "week", l: "Неделя" }, { v: "month", l: "Месяц" }, { v: "agenda", l: "Список" }] as const;
type Mode = (typeof MODES)[number]["v"];
const MODE_KEY = "aurum.cal-mode";

const monthStart = (d: string) => `${d.slice(0, 7)}-01`;
const shiftMonth = (d: string, n: number) => { const [y, m] = d.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); return t.toISOString().slice(0, 10); };


/** Диапазон дат, который нужен режиму (agenda — 14 дней от опорной даты, month — сетка 6 недель). */
function rangeOf(mode: Mode, anchor: string): [string, string] {
  if (mode === "day") return [anchor, anchor];
  if (mode === "week") { const m = mondayOf(anchor); return [m, addISODays(m, 6)]; }
  if (mode === "agenda") return [anchor, addISODays(anchor, 13)];
  const first = mondayOf(monthStart(anchor));
  return [first, addISODays(first, 41)];
}

export function WeekView() {
  const ready = useDbReady();
  const today = todayISO();
  const [mode, setMode] = useState<Mode>("week");
  const [anchor, setAnchor] = useState(today);
  const [open, setOpen] = useState<Task | null>(null);
  const [adding, setAdding] = useState(false);
  const [pop, setPop] = useState<{ kind: "class"; occ: ClassOccurrence; anchor: DOMRect } | { kind: "workout"; w: PlannedWorkout; anchor: DOMRect } | null>(null);
  const router = useRouter();
  const pick = (m: Mode) => { setMode(m); try { localStorage.setItem(MODE_KEY, m); } catch {} };
  // Сохранённый режим применяем один раз после готовности БД (контент ниже hero всё равно появляется только тогда).
  const [restored, setRestored] = useState(false);
  if (ready && !restored) { setRestored(true); try { const m = localStorage.getItem(MODE_KEY) as Mode | null; if (m && MODES.some((x) => x.v === m)) setMode(m); } catch {} }
  const [from, to] = rangeOf(mode, anchor);
  const semester = useSemester();
  const rules = useClassRules();
  const courses = useCourses();
  const categories = useCategories();
  const attendance = useAttendance(from, to);
  const tasks = useTasks();
  const workouts = usePlannedWorkouts(from, to);
  const occ = useMemo(() => (semester ? expandRules(rules, from, to, semester.parityAnchor, { attendance }) : []), [rules, from, to, semester, attendance]);
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.code, c])), [courses]);
  const byDay = useMemo(() => { const m = new Map<string, ClassOccurrence[]>(); for (const o of occ) m.set(o.date, [...(m.get(o.date) ?? []), o]); return m; }, [occ]);
  const tops = useMemo(() => tasks.filter((t) => !t.parentId), [tasks]);
  const allDayByDay = useMemo(() => calendarDays(tops, from, to), [tops, from, to]);
  const slotByDay = useMemo(() => { const m = new Map<string, Task[]>(); for (const t of tops) if (t.slot) { const d = t.slot.start.slice(0, 10); if (d >= from && d <= to) m.set(d, [...(m.get(d) ?? []), t]); } return m; }, [tops, from, to]);
  const unscheduled = useMemo(() => tops.filter((t) => t.status !== "done" && !t.slot).sort((a, b) => (a.due?.date ?? "9") < (b.due?.date ?? "9") ? -1 : 1), [tops]);
  const parity = semester ? weekParity(mode === "week" ? from : anchor, semester.parityAnchor) : 1;

  const step = (dir: 1 | -1) => setAnchor(mode === "day" ? addISODays(anchor, dir) : mode === "week" ? addISODays(anchor, 7 * dir) : mode === "agenda" ? addISODays(anchor, 7 * dir) : shiftMonth(monthStart(anchor), dir));
  const title = mode === "day" ? (() => { const s = fmtDay(anchor, "EEEE, d MMMM"); return s[0].toUpperCase() + s.slice(1); })()
    : mode === "week" ? `${fmtDay(from, "d MMM")} — ${fmtDay(to, "d MMM yyyy")}`
    : mode === "agenda" ? `${fmtDay(from, "d MMM")} — ${fmtDay(to, "d MMM")}`
    : (() => { const s = fmtDay(monthStart(anchor), "LLLL yyyy"); return s[0].toUpperCase() + s.slice(1); })();
  const parityLabel = ready && semester && mode !== "month" ? ` · ${semester.parityLabels[String(parity) as "1" | "2"]}` : "";
  const ctx: GridCtx = { today, courseMap, categories, byDay, allDayByDay, slotByDay, workouts, setOpen, openClass: (occ, anchor) => setPop({ kind: "class", occ, anchor }), openWorkout: (w, anchor) => setPop({ kind: "workout", w, anchor }) };

  const hero = (
    <Hero className="calendar-heading">
      <div className="calendar-titlebar">
        <div><p className="text-sm text-text-muted">Календарь{parityLabel}</p><h1>{title}</h1></div>
        <Button size="sm" variant="primary" disabled={!ready} onClick={() => setAdding(true)}><CalendarPlus size={16} aria-hidden />Новая задача</Button>
      </div>
    </Hero>
  );
  // Панель-список слева: дни диапазона (быстрый переход) и «не в календаре» — перетаскиваются на сетку.
  const days = mode === "month" ? [] : mode === "day" ? [anchor] : Array.from({ length: mode === "week" ? 7 : 14 }, (_, i) => addISODays(from, i));
  const list = (
    <>
      <PaneHeader title="Календарь" subtitle={ready ? `${title}${parityLabel}` : "загружаем…"} />
      <div className="list-scroll">
        {!ready ? <div className="h-64 animate-pulse rounded-lg bg-surface-2" /> : (
          <>
            {days.length > 0 && <div className="row-sep">Дни</div>}
            {days.map((d) => { const cls = byDay.get(d) ?? []; const due = allDayByDay.get(d) ?? []; const w = workouts.find((x) => x.date === d); const isToday = d === today; return (
              <Row key={d} active={mode === "day" && anchor === d} onClick={() => { setAnchor(d); pick("day"); }}
                avatar={<span className={cx("grid size-full place-items-center rounded-full text-sm font-bold tnum", isToday ? "bg-accent text-accent-fg" : "bg-surface-3 text-text")} aria-hidden>{d.slice(8, 10)}</span>}
                title={(() => { const s = fmtDay(d, "EEEE"); return s[0].toUpperCase() + s.slice(1); })()} meta={fmtDay(d, "d MMM")}
                preview={`${cls.length ? `${cls.length} ${cls.length === 1 ? "пара" : cls.length < 5 ? "пары" : "пар"}` : "пар нет"}${due.length ? ` · дел: ${due.length}` : ""}${w ? " · тренировка" : ""}`}
                badge={due.some((t) => t.status !== "done" && t.due && t.due.date < today) ? <span className="text-[10px] font-medium text-danger-fg">просрочено</span> : null} />
            ); })}
            <div className="row-sep">Без времени · {unscheduled.length}</div>
            <p className="px-3 pb-1 text-xs text-text-muted">Перетащи задачу на день и время. Без мыши: открой задачу → «Запланировать».</p>
            {unscheduled.map((t) => (
              <DraggableTask key={t.id} task={t} style={taskBackground(t.color, t.colorMode)} handle className="mx-1 my-0.5 flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm">
                <button type="button" onClick={() => setOpen(t)} className="min-w-0 flex-1 text-left">
                  <div className="truncate"><TaskColorMark mode={t.colorMode} color={t.color} />{t.title}</div>
                  {t.due && <DeadlineBadge tone={deadlineTone(t.due.date, today)} label={deadlineLabel(t.due.date, today)} />}
                </button>
              </DraggableTask>
            ))}
            {unscheduled.length === 0 && <p className="py-6 text-center text-sm text-text-muted">Всё запланировано ✓</p>}
          </>
        )}
      </div>
    </>
  );

  return (
    <CalendarDnd dayStart={DAY_START} hourHeight={HOUR_H} tasks={tops}>
      <TwoPane list={list} showDetail>
        <div className="space-y-4">
          {hero}
          <div className="calendar-toolbar">
            <div role="tablist" aria-label="Режим календаря" className="calendar-modes">
              {MODES.map((m) => <button key={m.v} role="tab" aria-selected={mode === m.v} onClick={() => pick(m.v)} className={cx("rounded-pill px-2.5 py-1 text-xs font-medium", mode === m.v ? "bg-accent text-accent-fg" : "bg-surface-2 text-text-muted hover:text-text")}>{m.l}</button>)}
            </div>
            <div className="calendar-stepper">
              <input aria-label="Перейти к дате" type="date" value={anchor} onChange={(event) => {
                if (event.target.value && event.target.validity.valid) setAnchor(event.target.value);
              }} />
              <Button size="sm" onClick={() => step(-1)} aria-label="Назад"><ChevronLeft className="size-4" /></Button>
              <Button size="sm" onClick={() => setAnchor(today)}>Сегодня</Button>
              <Button size="sm" onClick={() => step(1)} aria-label="Вперёд"><ChevronRight className="size-4" /></Button>
            </div>
          </div>
          {!ready ? <WorkspaceSkeleton label="Загружаем календарь" /> : mode === "month" ? (
            <MonthGrid ctx={ctx} first={from} month={anchor.slice(0, 7)} onPickDay={(d) => { setAnchor(d); pick("day"); }} />
          ) : mode === "agenda" ? (
            <Agenda ctx={ctx} from={from} to={to} />
          ) : (
            <TimeGrid ctx={ctx} days={mode === "day" ? [anchor] : Array.from({ length: 7 }, (_, i) => addISODays(from, i))} onPickDay={d => { setAnchor(d); pick("day"); }} />
          )}
          {ready && mode !== "month" && mode !== "agenda" && <p className="text-xs text-text-subtle">Клик по паре — «не пойду» (и обратно). Задачи в сетке можно перетаскивать; × — снять с календаря.</p>}
        </div>
      </TwoPane>
      {adding && <QuickAdd today={today} categories={categories} defaultDue={anchor} onClose={() => setAdding(false)} />}
      {open && <TaskDrawer task={tasks.find((t) => t.id === open.id) ?? open} all={tasks} categories={categories} today={today} onClose={() => setOpen(null)} />}
      {pop?.kind === "class" && <ClassPopover occ={occ.find((o) => o.key === pop.occ.key) ?? pop.occ} course={courseMap.get(pop.occ.courseCode)} anchor={pop.anchor} today={today} onClose={() => setPop(null)} />}
      {workouts.length > 0 && pop?.kind === "workout" && <WorkoutPopover w={workouts.find((x) => x.date === pop.w.date) ?? pop.w} anchor={pop.anchor} today={today} onClose={() => setPop(null)} onOpenSession={() => { setPop(null); router.push("/training"); }} />}
    </CalendarDnd>
  );
}

interface GridCtx {
  today: string; courseMap: Map<string, Course>; categories: Category[];
  byDay: Map<string, ClassOccurrence[]>; allDayByDay: Map<string, Task[]>; slotByDay: Map<string, Task[]>; workouts: PlannedWorkout[];
  setOpen: (t: Task) => void;
  openClass: (o: ClassOccurrence, anchor: DOMRect) => void;
  openWorkout: (w: PlannedWorkout, anchor: DOMRect) => void;
}

/** Временная сетка на N дней (1 — день, 7 — неделя): пары, слоты задач (dnd), дедлайны и тренировки в шапке. */
function TimeGrid({ ctx, days, onPickDay }: { ctx: GridCtx; days: string[]; onPickDay: (date: string) => void }) {
  const { today, courseMap, categories, byDay, allDayByDay, slotByDay, workouts, setOpen } = ctx;
  const hours = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START / 60 + i);
  const nowMin = currentMinutes();
  const top = (min: number) => ((min - DAY_START) / 60) * HOUR_H;
  const cols = `56px repeat(${days.length}, minmax(0, 1fr))`;
  return (
    <div className="calendar-grid surface overflow-x-auto" tabIndex={0} aria-label="Сетка календаря (прокручивается)">
      <div className={days.length > 1 ? "min-w-[860px]" : "min-w-[320px]"}>
        <div className="grid border-b border-border" style={{ gridTemplateColumns: cols }}>
          <div />
          {days.map((date) => {
            const isToday = date === today;
            return (
              <div key={date} className={cx("border-l border-border px-2 py-2 text-center", isToday && "bg-accent-soft")}>
                <button type="button" className="calendar-day-number" disabled={days.length === 1} aria-current={isToday ? "date" : undefined}
                  aria-label={`Открыть день, ${fmtDay(date, "d MMMM")}`} onClick={() => onPickDay(date)}>
                  <span>{fmtDay(date, "EEEEEE")}</span><strong>{fmtDay(date, "d")}</strong>
                </button>
                <div className="mt-1 flex flex-wrap justify-center gap-1">
                  {workouts.filter((w) => w.date === date).map((w) => <button type="button" key={w.date} onClick={(e) => ctx.openWorkout(w, e.currentTarget.getBoundingClientRect())} title={`Тренировка · день ${w.day} · ~${w.durationMin} мин${w.done ? " · выполнена" : w.skipped ? " · пропущена" : ""}`} className={cx("rounded-sm px-1 text-[10px] font-medium hover:underline", w.done ? "bg-ok-bg text-ok-fg" : w.skipped ? "bg-surface-3 text-text-subtle line-through" : "bg-cat-health-fill/25 text-cat-health")}>🏋 {w.day}{w.done ? " ✓" : w.skipped ? " ✗" : ""}</button>)}
                  {(allDayByDay.get(date) ?? []).map((t) => (
                    <button style={taskBackground(t.color, t.colorMode)} key={t.id} type="button" onClick={() => setOpen(t)} title={`${t.title} · ${calendarLabel(t, date)}`} className={cx("max-w-full cursor-pointer truncate rounded-sm px-1 text-[10px] font-medium underline-offset-2 hover:underline", t.status === "done" ? "bg-surface-3 text-text-subtle line-through" : t.due && t.due.date < today ? "bg-danger-bg text-danger-fg" : t.periodStart && t.due?.date !== date ? "bg-accent-soft text-accent-text" : "bg-warning-bg text-warning-fg")}><TaskColorMark mode={t.colorMode} color={t.color} />{t.title}</button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="relative grid" style={{ gridTemplateColumns: cols, height: ((DAY_END - DAY_START) / 60) * HOUR_H }}>
          <div className="relative">
            {hours.map((h) => <div key={h} className="absolute right-2 -translate-y-1/2 text-[11px] tnum text-text-subtle" style={{ top: (h - DAY_START / 60) * HOUR_H }}>{String(h).padStart(2, "0")}:00</div>)}
          </div>
          {days.map((date) => {
            const isToday = date === today;
            return (
              <DroppableDay key={date} date={date} className={cx("relative border-l border-border", isToday && "bg-accent-soft/40")}>
                {hours.map((h) => <div key={h} className="absolute inset-x-0 border-t border-border/60" style={{ top: (h - DAY_START / 60) * HOUR_H }} />)}
                {isToday && nowMin > DAY_START && nowMin < DAY_END && <div className="absolute inset-x-0 z-10 h-px bg-accent" style={{ top: top(nowMin) }}><span className="absolute -left-1 -top-1 size-2 rounded-full bg-accent" /></div>}
                {(byDay.get(date) ?? []).map((o) => {
                  const color = courseMap.get(o.courseCode)?.color ?? "study";
                  const skipping = o.attendance === "skipping";
                  const past = date < today || (date === today && hhmmToMinutes(o.end) <= nowMin);
                  return (
                    <button type="button" key={o.key} onClick={(e) => ctx.openClass(o, e.currentTarget.getBoundingClientRect())}
                      title={`${o.courseCode} ${o.kind} · ${o.start}–${o.end}${o.room ? ` · ауд. ${o.room}` : ""}${skipping ? " · не пойду" : ""} · подробнее`}
                      className={cx("absolute inset-x-1 overflow-hidden rounded-md border-l-[3px] px-1.5 py-1 text-left text-[11px] leading-tight transition-colors", skipping ? "bg-transparent text-text-subtle line-through" : past ? "bg-surface-1 text-text-muted" : "bg-surface-2 hover:bg-surface-3")}
                      style={{ top: top(hhmmToMinutes(o.gridStart)) + 1, height: top(hhmmToMinutes(o.end)) - top(hhmmToMinutes(o.gridStart)) - 2, borderColor: `var(--color-cat-${color}-fill)` }}>
                      <div className="truncate font-semibold">{o.courseCode} <span className={cx("font-normal", !past && !skipping && "text-text-muted")}>{o.kind}</span>{days.length === 1 && courseMap.get(o.courseCode)?.title ? <span className="font-normal text-text-muted"> · {courseMap.get(o.courseCode)!.title}</span> : null}</div>
                      <div className={cx("truncate tnum", !past && !skipping && "text-text-muted")}>{o.start}–{o.end}{o.room ? ` · ${o.room}` : o.online ? " · онлайн" : ""}</div>
                    </button>
                  );
                })}
                {(slotByDay.get(date) ?? []).map((t) => {
                  const s = isoMinutes(t.slot!.start), e = isoMinutes(t.slot!.end);
                  const cat = categories.find((c) => c.id === t.categoryId);
                  return (
                    <DraggableTask key={t.id} task={t} className="absolute inset-x-1.5 z-[5]" style={{ top: top(s) + 1, height: Math.max(22, top(e) - top(s) - 2) }}>
                      <div style={taskBackground(t.color, t.colorMode)} role="button" tabIndex={0} aria-label={`${t.title}, ${t.slot!.start.slice(11, 16)}–${t.slot!.end.slice(11, 16)}: открыть`}
                        onClick={() => { if (!justDragged()) setOpen(t); }} onKeyDown={(e) => { if (e.key === "Enter") setOpen(t); }}
                        className={cx("group flex h-full cursor-pointer flex-col overflow-hidden rounded-md border border-accent/60 bg-accent-soft px-1.5 py-1 text-[11px] leading-tight shadow-1 transition-colors hover:border-accent hover:bg-accent-soft/80 active:cursor-grabbing", t.status === "done" && "opacity-60 line-through")}>
                        <div className="flex items-start gap-1">
                          <span className="min-w-0 flex-1 truncate font-semibold"><TaskColorMark mode={t.colorMode} color={t.color} />{t.title}</span>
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
  );
}

function tasksForDate(date: string, allDay: Map<string, Task[]>, slots: Map<string, Task[]>) {
  return [...new Set([...(allDay.get(date) ?? []), ...(slots.get(date) ?? [])])];
}

function calendarLabel(t: Task, date: string) {
  return t.periodStart && t.due?.date !== date ? "весь день" : "дедлайн";
}

/** Месяц: 6 недель, в ячейке — число, пары (счётчик), дедлайны (до 2 названий), тренировка. Клик — режим «День». */
function MonthGrid({ ctx, first, month, onPickDay }: { ctx: GridCtx; first: string; month: string; onPickDay: (d: string) => void }) {
  const { today, byDay, allDayByDay, slotByDay, workouts } = ctx;
  const cells = Array.from({ length: 42 }, (_, i) => addISODays(first, i));
  return (
    <div className="surface overflow-x-auto" tabIndex={0} aria-label="Сетка месяца (прокручивается)">
      <div className="min-w-[640px]">
        <div className="grid grid-cols-7 border-b border-border">{DAYS.map((d) => <div key={d} className="caps px-2 py-1.5 text-center text-text-muted">{d}</div>)}</div>
        <div className="grid grid-cols-7">
          {cells.map((date, i) => {
            const inMonth = date.startsWith(month), isToday = date === today;
            const classes = (byDay.get(date) ?? []).filter((o) => o.attendance !== "skipping");
            const due = tasksForDate(date, allDayByDay, slotByDay);
            const w = workouts.find((x) => x.date === date);
            return (
              <div key={date} className={cx("flex min-h-24 flex-col gap-1 border-b border-border p-1.5 text-left", i % 7 !== 0 && "border-l", !inMonth && "opacity-45", isToday && "bg-accent-soft/50")}>
                <div className="flex items-center justify-between">
                  <button type="button" onClick={() => onPickDay(date)} aria-label={`${fmtDay(date, "d MMMM")}: ${classes.length} пар, ${due.length} дел${w ? ", тренировка" : ""} — открыть день`} className={cx("rounded-pill px-1.5 font-display text-sm font-semibold tnum hover:bg-surface-2", isToday && "bg-accent text-accent-fg hover:bg-accent-hover")}>{Number(date.slice(8, 10))}</button>
                  {w && <button type="button" onClick={(e) => ctx.openWorkout(w, e.currentTarget.getBoundingClientRect())} className="text-[10px]" title={`Тренировка · день ${w.day}${w.done ? " · сделано" : w.skipped ? " · пропущена" : ""}`} aria-label={`Тренировка, день ${w.day}`}>{w.done ? "🏋✓" : w.skipped ? "🏋✗" : "🏋"}</button>}
                </div>
                {classes.length > 0 && <button type="button" onClick={() => onPickDay(date)} className="text-left text-[10px] text-text-muted hover:underline">{classes.length} {classes.length === 1 ? "пара" : classes.length < 5 ? "пары" : "пар"} · {classes[0].start}–{classes[classes.length - 1].end}</button>}
                {due.slice(0, 2).map((t) => <button style={taskBackground(t.color, t.colorMode)} type="button" key={t.id} onClick={() => ctx.setOpen(t)} title={`${t.title} — открыть`} className={cx("truncate rounded-sm px-1 text-left text-[10px] font-medium hover:underline", t.status === "done" ? "bg-surface-3 text-text-subtle line-through" : t.due && t.due.date < today ? "bg-danger-bg text-danger-fg" : t.periodStart && t.due?.date !== date ? "bg-accent-soft text-accent-text" : "bg-warning-bg text-warning-fg")}><TaskColorMark mode={t.colorMode} color={t.color} />{t.title}</button>)}
                {due.length > 2 && <button type="button" onClick={() => onPickDay(date)} className="text-left text-[10px] text-text-subtle hover:underline">+{due.length - 2}</button>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Повестка: 14 дней списком — пары, задачи (дедлайн/слот), тренировки; пустые дни свёрнуты в одну строку. */
function Agenda({ ctx, from, to }: { ctx: GridCtx; from: string; to: string }) {
  const { today, courseMap, byDay, allDayByDay, slotByDay, workouts, setOpen } = ctx;
  const days: string[] = []; for (let d = from; d <= to; d = addISODays(d, 1)) days.push(d);
  return (
    <div className="space-y-2">
      {days.map((date) => {
        const classes = byDay.get(date) ?? [];
        const items = tasksForDate(date, allDayByDay, slotByDay).map((t) => ({
          t, time: t.slot?.start.slice(0, 10) === date ? t.slot.start.slice(11, 16) : t.due?.date === date ? t.due.time ?? "" : "",
        })).sort((a, b) => a.time.localeCompare(b.time));
        const w = workouts.find((x) => x.date === date);
        const isToday = date === today;
        const label = (() => { const s = fmtDay(date, "EEEE, d MMMM"); return s[0].toUpperCase() + s.slice(1); })();
        if (!classes.length && !items.length && !w) return <div key={date} className="flex items-center gap-2 px-3 py-1 text-xs text-text-subtle"><span className={cx("w-44 shrink-0", isToday && "text-accent-text")}>{label}</span><span>— свободно</span></div>;
        return (
          <section key={date} className={cx("surface p-3", isToday && "border-accent/50")} aria-label={label}>
            <h2 className={cx("mb-2 font-display text-sm font-semibold", isToday && "text-accent-text")}>{label}{isToday ? " · сегодня" : ""}</h2>
            <ul className="space-y-1 text-sm">
              {classes.map((o) => (
                <li key={o.key} className={cx("flex items-center gap-2", o.attendance === "skipping" && "text-text-subtle line-through")}>
                  <span className="w-24 shrink-0 tnum text-text-muted">{o.start}–{o.end}</span>
                  <span className="size-2 shrink-0 rounded-full" style={{ background: `var(--color-cat-${courseMap.get(o.courseCode)?.color ?? "study"}-fill)` }} aria-hidden />
                  <button type="button" onClick={(e) => ctx.openClass(o, e.currentTarget.getBoundingClientRect())} className="min-w-0 flex-1 truncate text-left hover:underline">{courseMap.get(o.courseCode)?.title ?? o.courseCode} <span className="text-text-muted">· {o.kind}{o.room ? ` · ${o.room}` : o.online ? " · онлайн" : ""}</span></button>
                  {date >= today && <button type="button" onClick={() => setAttendance(o.ruleId, o.date, o.attendance === "skipping" ? null : "skipping")} className="text-xs text-text-subtle hover:text-text">{o.attendance === "skipping" ? "пойду" : "не пойду"}</button>}
                </li>
              ))}
              {w && <li className="flex items-center gap-2"><span className="w-24 shrink-0 tnum text-text-muted">~{w.durationMin} мин</span><span>🏋</span><button type="button" onClick={(e) => ctx.openWorkout(w, e.currentTarget.getBoundingClientRect())} className="min-w-0 flex-1 truncate text-left hover:underline">Тренировка · день {w.day}{w.done ? " · сделано" : w.skipped ? " · пропущена" : ""}</button></li>}
              {items.map(({ t, time }) => (
                <li style={taskBackground(t.color, t.colorMode)} key={t.id} className="flex items-center gap-2">
                  <span className="w-24 shrink-0 tnum text-text-muted">{time || calendarLabel(t, date)}</span>
                  <span className={cx("size-2 shrink-0 rounded-full", t.status === "done" ? "bg-surface-3" : t.due && t.due.date < today ? "bg-danger-fg" : "bg-accent")} aria-hidden />
                  <button type="button" onClick={() => setOpen(t)} className={cx("min-w-0 flex-1 truncate text-left hover:underline", t.status === "done" && "text-text-subtle line-through")}><TaskColorMark mode={t.colorMode} color={t.color} />{t.title}</button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}


/** Пара: подробности и явная кнопка «Иду / Не иду» (для прошедших — только справка). */
function ClassPopover({ occ, course, anchor, today, onClose }: { occ: ClassOccurrence; course?: Course; anchor: DOMRect; today: string; onClose: () => void }) {
  const skipping = occ.attendance === "skipping";
  const past = occ.date < today || (occ.date === today && hhmmToMinutes(occ.end) <= currentMinutes(new Date()));
  return (
    <Popover anchor={anchor} onClose={onClose} title={<><span className="mr-1.5 inline-block size-2.5 rounded-full align-middle" style={{ background: `var(--color-cat-${course?.color ?? "study"}-fill)` }} aria-hidden />{course?.title ?? occ.courseCode}</>}>
      <div className="text-text-muted">{occ.kind} · {fmtDay(occ.date, "EEEEEE, d MMM")} · <span className="tnum">{occ.start}–{occ.end}</span>{occ.moved ? " · перенос" : ""}</div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
        {occ.room && <span><MapPin className="mr-1 inline size-3" aria-hidden />ауд. {occ.room}</span>}
        {occ.online && <span>онлайн: {occ.online}</span>}
        {occ.teacher && <span>{occ.teacher}</span>}
      </div>
      {past ? (
        <p className="text-xs text-text-subtle">{skipping ? "Отмечено: не был(а)." : "Пара прошла."} Статистика — в Настройках → предмет.</p>
      ) : (
        <div role="radiogroup" aria-label="Посещение" className="inline-flex rounded-pill border border-border bg-surface-2 p-0.5 text-xs">
          <button type="button" role="radio" aria-checked={!skipping} onClick={() => setAttendance(occ.ruleId, occ.date, null)} className={cx("rounded-pill px-3 py-1.5 font-medium", !skipping ? "bg-ok-bg text-ok-fg" : "text-text-muted")}><Check className="mr-1 inline size-3.5" aria-hidden />Иду</button>
          <button type="button" role="radio" aria-checked={skipping} onClick={() => setAttendance(occ.ruleId, occ.date, "skipping")} className={cx("rounded-pill px-3 py-1.5 font-medium", skipping ? "bg-danger-bg text-danger-fg" : "text-text-muted")}><X className="mr-1 inline size-3.5" aria-hidden />Не иду</button>
        </div>
      )}
      {!past && skipping && <p className="text-xs text-text-subtle">Окно освобождается под дела; пропуск попадёт в статистику посещаемости.</p>}
    </Popover>
  );
}

/** Тренировка в календаре: выполнена / пропущена / записать подходы; задним числом — тоже. */
function WorkoutPopover({ w, anchor, today, onClose, onOpenSession }: { w: PlannedWorkout; anchor: DOMRect; today: string; onClose: () => void; onOpenSession: () => void }) {
  const [hasSets, setHasSets] = useState<boolean | null>(null);
  const day = DAY_BY_ID[w.day];
  const future = w.date > today;
  if (w.sessionId && hasSets === null) sessionHasSets(w.sessionId).then(setHasSets);
  return (
    <Popover anchor={anchor} onClose={onClose} title={<><Dumbbell className="mr-1.5 inline size-4 text-cat-health-fill" aria-hidden />{day.title}</>}>
      <div className="text-text-muted">{day.subtitle} · неделя {w.week} · ~{w.durationMin} мин · {fmtDay(w.date, "EEEEEE, d MMM")}</div>
      <div className="flex flex-wrap gap-2">
        {w.done ? (
          <>
            <span className="rounded-pill bg-ok-bg px-2.5 py-1 text-xs font-medium text-ok-fg"><Check className="mr-1 inline size-3.5" aria-hidden />Выполнена{hasSets === false ? " (без подходов)" : ""}</span>
            <Button size="sm" variant="ghost" onClick={onOpenSession}><ClipboardList className="size-4" /> Дневник</Button>
            {hasSets === false && w.sessionId && <Button size="sm" variant="ghost" onClick={async () => { await deleteSession(w.sessionId!); onClose(); }}><Trash2 className="size-4" /> Снять отметку</Button>}
          </>
        ) : future ? (
          <p className="text-xs text-text-subtle">Запланирована. Отметить можно в день тренировки или позже.</p>
        ) : (
          <>
            <Button size="sm" variant="primary" onClick={async () => { await logQuickSession(w.date, w.day, w.week); onClose(); }}><Check className="size-4" /> Выполнена</Button>
            <Button size="sm" variant={w.skipped ? "primary" : "ghost"} onClick={async () => { await toggleSkipped(w.date); onClose(); }}><X className="size-4" /> {w.skipped ? "Пропущена ✓" : "Пропущена"}</Button>
            <Button size="sm" variant="ghost" onClick={async () => { await startSession(w.day, w.week, w.date); onOpenSession(); }}><ClipboardList className="size-4" /> Записать подходы</Button>
          </>
        )}
      </div>
      {!w.done && !future && <p className="text-xs text-text-subtle">«Выполнена» — быстрая отметка без подходов; «Записать подходы» откроет тренировку этой датой в разделе Спорт.</p>}
    </Popover>
  );
}
