"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { BookHeart, CheckCheck, Dumbbell, LayoutDashboard, Plus, Sparkles } from "lucide-react";
import { Reflection } from "@/components/today/Reflection";
import { ClassCard, type ClassState } from "@/components/calendar/ClassCard";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import type { Task } from "@/lib/db/types";
import { Habits } from "@/components/today/Habits";
import { Button, KpiTile, cx } from "@/components/ui/primitives";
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
import { PaneHeader, Row, TwoPane } from "@/components/shell/TwoPane";
import { CatAvatar, IconAvatar } from "@/components/ui/Avatar";
import { usePlannedWorkouts } from "@/lib/training/store";
import { DAY_BY_ID } from "@/lib/training/data/program";
import { deadlineLabel } from "@/lib/domain/tasks";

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
  // выбранный элемент ленты дня: пара / тренировка / привычки; задача — через open
  const [sel, setSel] = useState<{ kind: "class"; key: string } | { kind: "workout" } | { kind: "habits" } | { kind: "dashboard" } | { kind: "reflect" } | null>(null);
  const workout = usePlannedWorkouts(today, today)[0];
  // ?sel=reflect|habits — прямой переход (палитра, вечерний обзор)
  const [consumed, setConsumed] = useState(false);
  if (mounted && !consumed) {
    setConsumed(true);
    const v = new URLSearchParams(window.location.search).get("sel");
    if (v === "reflect" || v === "habits") setSel({ kind: v });
  }
  useEffect(() => { if (consumed && window.location.search) window.history.replaceState(null, "", "/today"); }, [consumed]);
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
  const focusDay = tops.filter((t) => t.status !== "done" && (t.focusDate === today || t.focus));
  const focus = [...focusDay, ...tops.filter((t) => t.status !== "done" && t.due && t.due.date <= weekEnd && t.focusDate !== today && !t.focus).sort((a, b) => (a.due!.date < b.due!.date ? -1 : 1))];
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

  const KIND: Record<string, string> = { lecture: "лекция", practice: "практика", lab: "лаба", pe: "физкультура", exam: "экзамен", other: "занятие" };
  const dashboard = (
    <div className="space-y-5">
      {hero}
      {ready && <Review today={today} minutes={minutes} tasks={tasks} windows={windows} classesCount={occ.length} onOpen={setOpen} />}
      {!ready ? <div className="animate-pulse space-y-3"><div className="h-24 rounded-lg bg-surface-2" /><div className="h-40 rounded-lg bg-surface-2" /></div> : (
        <>
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Показатели">
            <Tilt><KpiTile label="Всего дел" value={summary.total} hint="цели + задачи" /></Tilt>
            <Tilt><KpiTile label="Выполнено" value={`${summary.done} / ${summary.total}`} hint="закрытых дел" gold={summary.done > 0 && summary.done === summary.total} /></Tilt>
            <Tilt><KpiTile label="Средний прогресс" value={`${Math.round(summary.avgProgress * 100)}%`} hint="доля закрытых подзадач" /></Tilt>
            <Tilt><KpiTile label="Просрочено" value={summary.overdue} hint={summary.overdue ? "требует внимания сегодня" : "всё в срок"} className={summary.overdue ? "border-danger-fg/40" : undefined} /></Tilt>
          </section>
          {windows.length > 0 && (
            <div className="surface flex flex-wrap items-center gap-2 px-3.5 py-2.5 text-sm">
              <Sparkles className="size-4 text-comet-fg" aria-hidden />
              <span className="text-text-muted">Окна для дел:</span>
              {windows.map((w) => <span key={w.start} className="rounded-pill bg-comet-bg px-2 py-0.5 text-xs font-medium tnum text-comet-fg">{w.start}–{w.end} · {Math.round(w.minutes / 60 * 10) / 10} ч</span>)}
            </div>
          )}
          {overdue.length > 0 && <p className={cx("rounded-md bg-danger-bg px-3 py-2 text-sm text-danger-fg")}>Просрочено: {overdue.length}. Начни с самой старой — «{overdue[0].title}».</p>}
          <div className="grid gap-5 lg:grid-cols-2">
            <Habits today={today} />
            <FocusStats today={today} tasks={tasks} categories={categories} />
          </div>
        </>
      )}
    </div>
  );

  const selectedClass = sel?.kind === "class" ? occ.find((o) => o.key === sel.key) : undefined;
  const detail = open
    ? <div className="surface h-full min-h-[60dvh]"><TaskDrawer key={open.id} task={tasks.find((t) => t.id === open.id) ?? open} all={tasks} categories={categories} today={today} onClose={() => setOpen(null)} mode="pane" /></div>
    : selectedClass
      ? <div className="space-y-4"><h1 className="font-display text-2xl font-bold">{courseMap.get(selectedClass.courseCode)?.title ?? selectedClass.courseCode}</h1><ClassCard occ={selectedClass} state={states[occ.indexOf(selectedClass)]} color={courseMap.get(selectedClass.courseCode)?.color ?? "study"} title={courseMap.get(selectedClass.courseCode)?.title} /><p className="text-sm text-text-muted">Отметь «пойду / не пойду» — пропущенные пары не занимают окно в расписании и считаются в статистике посещаемости (Настройки → предмет).</p><Link href="/calendar" className="text-sm text-accent-text hover:underline">Открыть неделю →</Link></div>
      : sel?.kind === "workout"
        ? <div className="space-y-4"><h1 className="font-display text-2xl font-bold">Тренировка</h1><WorkoutCard today={today} windows={windows} /><Link href="/training" className="text-sm text-accent-text hover:underline">Открыть программу →</Link></div>
        : sel?.kind === "habits"
          ? <div className="space-y-4"><h1 className="font-display text-2xl font-bold">Привычки</h1><Habits today={today} /></div>
          : sel?.kind === "reflect"
            ? <Reflection today={today} />
            : dashboard;
  const showDetail = open !== null || sel !== null;
  const back = () => { setOpen(null); setSel(null); };

  const list = (
    <>
      <PaneHeader title={mounted ? dateTitle : "Мой день"} subtitle={ready ? `${occ.length ? `${occ.length} ${occ.length === 1 ? "пара" : occ.length < 5 ? "пары" : "пар"}` : "пар нет"} · ${focus.length} ${focus.length === 1 ? "дедлайн" : "дедлайнов"} · ${windows.length ? `окна ${windows.map((w) => w.start).join(", ")}` : "без окон"}` : "загружаем…"} actions={<Button variant="primary" size="sm" onClick={() => setAdding(true)} disabled={!ready} aria-label="Новая задача (N)"><Plus className="size-4" /></Button>} />
      <div className="list-scroll">
        {!ready ? <div className="h-64 animate-pulse rounded-lg bg-surface-2" /> : (
          <>
            <div className="row-sep">Пары</div>
            {occ.length === 0 && <p className="px-3 py-2 text-sm text-text-muted">Сегодня пар нет — свободный день.</p>}
            {occ.map((o, i) => { const c = courseMap.get(o.courseCode); const st = states[i]; const skip = o.attendance === "skipping"; return (
              <Row key={o.key} active={sel?.kind === "class" && sel.key === o.key} onClick={() => { setOpen(null); setSel({ kind: "class", key: o.key }); }} strike={skip}
                avatar={<span className="grid size-full place-items-center rounded-full text-[11px] font-bold tnum" style={{ background: `var(--color-cat-${c?.color ?? "study"}-fill)`, color: "var(--color-ink-on-fill)" }} aria-hidden>{o.start}</span>}
                title={c?.title ?? o.courseCode} meta={st === "now" ? "сейчас" : st === "next" ? "следующая" : st === "past" ? "прошла" : o.end}
                preview={`${KIND[o.kind] ?? o.kind}${o.room ? ` · ${o.room}` : ""}${o.teacher ? ` · ${o.teacher}` : ""}`}
                badge={skip ? <span className="rounded-pill bg-surface-3 px-1.5 text-[10px] text-text-muted">не пойду</span> : st === "now" ? <span className="rounded-pill bg-accent px-1.5 text-[10px] font-semibold text-accent-fg">идёт</span> : null} />
            ); })}
            {workout && (
              <Row active={sel?.kind === "workout"} onClick={() => { setOpen(null); setSel({ kind: "workout" }); }} strike={workout.done}
                avatar={<IconAvatar icon={Dumbbell} tone="health" />}
                title={`Тренировка · ${DAY_BY_ID[workout.day].title}`} meta={`${workout.durationMin} мин`} preview={`неделя ${workout.week} · ${DAY_BY_ID[workout.day].subtitle}`} badge={workout.done ? <span className="text-[10px] text-ok-fg">✓ сделано</span> : null} />
            )}
            <div className="row-sep">{focusDay.length ? "Фокус дня и дедлайны" : "Дедлайны недели"}</div>
            {focus.length === 0 && <p className="px-3 py-2 text-sm text-text-muted">На этой неделе дедлайнов нет.</p>}
            {focus.map((t) => { const cat = t.categoryId ? catMap.get(t.categoryId) : undefined; const tone = deadlineTone(t.due?.date, today); return (
              <Row key={t.id} active={open?.id === t.id} onClick={() => { setSel(null); setOpen(t); }}
                avatar={<CatAvatar category={cat} goal={t.kind === "goal"} />}
                title={<>{t.focusDate === today && <span className="mr-1 rounded-sm bg-plasma-bg px-1 text-[10px] font-semibold text-plasma-fg">фокус</span>}{t.title}</>}
                meta={t.due ? fmtDay(t.due.date, "d MMM") : null} preview={cat?.name ?? "без категории"}
                badge={t.due ? <span className={cx("text-[11px] font-medium", tone === "overdue" ? "text-danger-fg" : tone === "today" ? "text-accent-text" : "text-text-subtle")}>{deadlineLabel(t.due.date, today)}</span> : null} />
            ); })}
            <div className="row-sep">Ещё</div>
            <Row active={sel?.kind === "habits"} onClick={() => { setOpen(null); setSel({ kind: "habits" }); }} avatar={<IconAvatar icon={CheckCheck} tone="plasma" />} title="Привычки" preview="отметить за сегодня · изменить список" />
            <Row active={sel?.kind === "reflect"} onClick={() => { setOpen(null); setSel({ kind: "reflect" }); }} avatar={<IconAvatar icon={BookHeart} tone="plasma" />} title="Рефлексия" preview="дневник с мыслями: настроение, что получилось, что мешало" />
            <Row onClick={() => { setOpen(null); setSel({ kind: "dashboard" }); }} active={sel?.kind === "dashboard"} avatar={<IconAvatar icon={LayoutDashboard} />} title="Обзор дня" preview="показатели, подсказки, фокус" />
          </>
        )}
      </div>
    </>
  );

  return (
    <>
      <TwoPane list={list} showDetail={showDetail} onBack={back}>{detail}</TwoPane>
      {adding && <QuickAdd onClose={() => setAdding(false)} categories={categories} today={today} />}
    </>
  );
}
