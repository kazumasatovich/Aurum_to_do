"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Plus, Sparkles } from "lucide-react";
import { ClassCard, type ClassState } from "@/components/calendar/ClassCard";
import { TaskCard } from "@/components/tasks/TaskCard";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import type { Task } from "@/lib/db/types";
import { Habits } from "@/components/today/Habits";
import { Button, EmptyState, KpiTile, cx } from "@/components/ui/primitives";
import { useDbReady, useTodayBundle } from "@/lib/db/hooks";
import { currentMinutes, fmtDay, hhmmToMinutes, todayISO, addISODays, mondayOf } from "@/lib/domain/dates";
import { expandRules, freeWindows, weekParity } from "@/lib/domain/schedule";
import { deadlineTone, tasksSummary } from "@/lib/domain/tasks";
import { WorkoutCard } from "@/components/today/WorkoutCard";
import { Hero } from "@/components/shell/Hero";
import { FocusStats } from "@/components/focus/FocusStats";
import { Review } from "@/components/today/Review";
import { Orbital } from "@/components/three/Orbital";
import { Tilt } from "@/components/three/Tilt";

const noop = () => () => {};
/** true только после гидратации — дата/приветствие не попадают в статический HTML (иначе mismatch). */
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(id); }, []);
  return now;
}

export function TodayView() {
  const ready = useDbReady();
  const mounted = useMounted();
  const now = useClock();
  const today = todayISO(now);
  const minutes = currentMinutes(now);
  const bundle = useTodayBundle(today);
  const semester = bundle?.semester;
  const rules = useMemo(() => bundle?.rules ?? [], [bundle]);
  const courses = useMemo(() => bundle?.courses ?? [], [bundle]);
  const attendance = useMemo(() => bundle?.attendance ?? [], [bundle]);
  const tasks = useMemo(() => bundle?.tasks ?? [], [bundle]);
  const categories = useMemo(() => bundle?.categories ?? [], [bundle]);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Task | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.key === "n" || e.key === "N") { e.preventDefault(); setAdding(true); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, []);

  const occ = useMemo(() => (semester ? expandRules(rules, today, today, semester.parityAnchor, { attendance }) : []), [rules, today, semester, attendance]);
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.code, c])), [courses]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const stateOf = (o: (typeof occ)[number]): ClassState => {
    const s = hhmmToMinutes(o.gridStart), e = hhmmToMinutes(o.end);
    if (minutes >= e) return "past";
    if (minutes >= s) return "now";
    return "future";
  };
  const states = occ.map(stateOf);
  const nextIdx = states.indexOf("future");
  if (nextIdx >= 0 && !states.includes("now")) states[nextIdx] = "next";
  const windows = useMemo(() => freeWindows(occ, "08:00", "23:00"), [occ]);
  const tops = tasks.filter((t) => !t.parentId);
  const weekEnd = addISODays(mondayOf(today), 6);
  const focusDay = tops.filter((t) => t.status !== "done" && t.focusDate === today);
  const focus = [...focusDay, ...tops.filter((t) => t.status !== "done" && t.due && t.due.date <= weekEnd && t.focusDate !== today).sort((a, b) => (a.due!.date < b.due!.date ? -1 : 1))];
  const overdue = focus.filter((t) => deadlineTone(t.due?.date, today) === "overdue");
  const summary = tasksSummary(tasks, today);
  const parity = semester ? weekParity(today, semester.parityAnchor) : 1;
  const greeting = minutes < 12 * 60 ? "Доброе утро" : minutes < 18 * 60 ? "Добрый день" : "Добрый вечер";

  const dateTitle = (() => { const d = fmtDay(today, "EEEE, d MMMM"); return d[0].toUpperCase() + d.slice(1); })();
  const hero = (
    <Hero art={<Orbital size={148} className="hidden sm:block" />}>
      <p className="text-sm text-text-muted">{mounted ? `${greeting}, Вячеслав` : "Aurum"}</p>
      <h1 className="font-display text-2xl font-bold md:text-3xl">{mounted ? dateTitle : "Мой день"}</h1>
      <p className="mt-1 text-sm text-text-muted">{ready ? `${semester?.parityLabels[String(parity) as "1" | "2"] ?? ""} · ${occ.length ? `${occ.length} ${occ.length === 1 ? "пара" : occ.length < 5 ? "пары" : "пар"}` : "пар нет"} · ${focus.length} ${focus.length === 1 ? "дедлайн" : "дедлайнов"} на неделе` : "Расписание, дедлайны и привычки — загружаем…"}</p>
      <div className="mt-3"><Button variant="primary" onClick={() => setAdding(true)} disabled={!ready}><Plus className="size-4" aria-hidden /> Новая задача <span className="kbd bg-accent-fg/10 text-accent-fg" aria-hidden>N</span></Button></div>
    </Hero>
  );

  if (!ready) return <div className="space-y-6">{hero}<div className="animate-pulse space-y-3"><div className="h-24 rounded-lg bg-surface-2" /><div className="h-40 rounded-lg bg-surface-2" /></div></div>;

  return (
    <div className="space-y-6">
      {hero}
      <Review today={today} minutes={minutes} tasks={tasks} windows={windows} classesCount={occ.length} onOpen={setOpen} />

      {adding && <QuickAdd onClose={() => setAdding(false)} categories={categories} today={today} />}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Показатели">
        <Tilt><KpiTile label="Всего дел" value={summary.total} hint="цели + задачи" /></Tilt>
        <Tilt><KpiTile label="Выполнено" value={`${summary.done} / ${summary.total}`} hint="закрытых дел" gold={summary.done > 0 && summary.done === summary.total} /></Tilt>
        <Tilt><KpiTile label="Средний прогресс" value={`${Math.round(summary.avgProgress * 100)}%`} hint="доля закрытых подзадач" /></Tilt>
        <Tilt><KpiTile label="Просрочено" value={summary.overdue} hint={summary.overdue ? "требует внимания сегодня" : "всё в срок"} className={summary.overdue ? "border-danger-fg/40" : undefined} /></Tilt>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section aria-labelledby="classes-h" className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 id="classes-h" className="font-display text-xl font-semibold">Пары</h2>
            <Link href="/calendar" className="text-sm text-text-muted hover:text-text">Неделя →</Link>
          </div>
          {occ.length === 0 ? (
            <EmptyState title="Сегодня пар нет" hint={today >= (semester?.end ?? "") ? "Семестр закончился — импортируй новое расписание в настройках." : "Свободный день: самое время закрыть дедлайны."} />
          ) : (
            <div className="space-y-2">
              {occ.map((o, i) => <ClassCard key={o.key} occ={o} state={states[i]} color={courseMap.get(o.courseCode)?.color ?? "study"} title={courseMap.get(o.courseCode)?.title} />)}
            </div>
          )}
          <WorkoutCard today={today} windows={windows} />
          {windows.length > 0 && (
            <div className="surface flex flex-wrap items-center gap-2 px-3.5 py-2.5 text-sm">
              <Sparkles className="size-4 text-comet-fg" aria-hidden />
              <span className="text-text-muted">Окна для дел:</span>
              {windows.map((w) => <span key={w.start} className="rounded-pill bg-comet-bg px-2 py-0.5 text-xs font-medium tnum text-comet-fg">{w.start}–{w.end} · {Math.round(w.minutes / 60 * 10) / 10} ч</span>)}
            </div>
          )}
        </section>

        <section aria-labelledby="tasks-h" className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 id="tasks-h" className="font-display text-xl font-semibold">{focusDay.length ? "Фокус дня и дедлайны" : "Дедлайны недели"}</h2>
            <Link href="/list" className="text-sm text-text-muted hover:text-text">Все задачи →</Link>
          </div>
          {overdue.length > 0 && <p className={cx("rounded-md bg-danger-bg px-3 py-2 text-sm text-danger-fg")}>Просрочено: {overdue.length}. Начни с самой старой — «{overdue[0].title}».</p>}
          {focus.length === 0 ? (
            <EmptyState title="На этой неделе дедлайнов нет" hint="Добавь задачу с датой — она появится здесь и в календаре." action={<Button variant="primary" size="sm" onClick={() => setAdding(true)}>Добавить</Button>} />
          ) : (
            <div className="space-y-2">{focus.map((t) => <TaskCard key={t.id} task={t} all={tasks} category={t.categoryId ? catMap.get(t.categoryId) : undefined} today={today} onOpen={setOpen} />)}</div>
          )}
          <Habits today={today} />
          <FocusStats today={today} tasks={tasks} categories={categories} />
        </section>
      </div>
      {open && <TaskDrawer task={tasks.find((t) => t.id === open.id) ?? open} all={tasks} categories={categories} today={today} onClose={() => setOpen(null)} />}
    </div>
  );
}
