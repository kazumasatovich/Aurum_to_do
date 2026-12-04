"use client";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, CheckCheck, ChartNoAxesColumn, Grid2x2, LayoutDashboard, ListChecks, ListTree, Plus, Search, X } from "lucide-react";
import { SelectTask, TaskSelectionBar, useTaskSelection } from "@/components/tasks/TaskSelection";
import { readTimelineScale, taskOnDay, type TimelineMode, type TimelineScale } from "@/lib/domain/task-calendar";
import { TaskCard } from "@/components/tasks/TaskCard";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import { Timeline } from "@/components/tasks/Timeline";
import { EisenhowerMatrix } from "@/components/tasks/Matrix";
import { WorkspaceSkeleton } from "@/components/ui/WorkspaceSkeleton";
import { MetricStrip } from "@/components/ui/MetricStrip";
import { PaneHeader, Row, TwoPane } from "@/components/shell/TwoPane";
import { CatAvatar } from "@/components/ui/Avatar";
import { Button, DeadlineBadge, EmptyState, ProgressRing, cx } from "@/components/ui/primitives";
import { useCategories, useDbReady, useTasks } from "@/lib/db/hooks";
import { fmtDay, todayISO } from "@/lib/domain/dates";
import { deadlineLabel, deadlineTone, taskProgress, tasksSummary } from "@/lib/domain/tasks";

type Filter = "all" | "goals" | "tasks" | "today" | "overdue" | "done";
const FILTERS: { key: Filter; label: string }[] = [{ key: "all", label: "Все" }, { key: "goals", label: "Цели" }, { key: "tasks", label: "Задачи" }, { key: "today", label: "Сегодня" }, { key: "overdue", label: "Просрочено" }, { key: "done", label: "Готово" }];
type Mode = "overview" | "matrix" | "timeline";
const VIEWS = [
  { mode: "overview", label: "Обзор", icon: LayoutDashboard },
  { mode: "matrix", label: "Матрица", icon: Grid2x2 },
  { mode: "timeline", label: "Таймлайн", icon: ListTree },
] as const;

/** Список: слева лента задач (поиск, фильтры, строки как чаты), справа — выбранная задача или обзор (матрица / таймлайн). */
export function ListView() {
  const ready = useDbReady();
  const [today, setToday] = useState(() => todayISO());
  useEffect(() => {
    const refresh = () => setToday(todayISO());
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const selection = useTaskSelection();
  const tasks = useTasks();
  const categories = useCategories();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<Mode>("overview");
  const [timelineMode, setTimelineMode] = useState<TimelineMode>("period");
  const [timelineAnchor, setTimelineAnchor] = useState<string | null>(null);
  const [timelineScale, setTimelineScale] = useState<TimelineScale>(() => {
    try { return readTimelineScale(window.localStorage.getItem("aurum.timeline-scale"), today); }
    catch { return "month"; }
  });
  const changeTimelineScale = (scale: TimelineScale) => {
    setTimelineScale(scale);
    try { window.localStorage.setItem("aurum.timeline-scale", typeof scale === "string" ? scale : JSON.stringify(scale)); } catch {}
  };
  const [mobileOverview, setMobileOverview] = useState(false);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const open = openId ? tasks.find((t) => t.id === openId) ?? null : null;
  // ?open=<id> из палитры/уведомления, ?new=1 — быстрое добавление; N — новое дело; J/K — по строкам, E — открыть, X — выполнить.
  const [consumed, setConsumed] = useState(false);
  if (ready && !consumed) {
    const sp = new URLSearchParams(window.location.search);
    const id = sp.get("open");
    if (!id || tasks.length > 0) {
      setConsumed(true);
      if (id && tasks.some(t => t.id === id)) setOpenId(id);
      if (sp.get("new")) setAdding(true);
    }
  }
  useEffect(() => { if (consumed && window.location.search) window.history.replaceState(null, "", "/list"); }, [consumed]);
  useEffect(() => {
    const rows = () => [...document.querySelectorAll<HTMLElement>(".list-scroll .row")];
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("[role=dialog]")) return;
      const k = e.key.toLowerCase();
      if (k === "n") { e.preventDefault(); setAdding(true); return; }
      const list = rows(); if (!list.length) return;
      const cur = list.findIndex((b) => b === document.activeElement);
      if (k === "j" || k === "k") { e.preventDefault(); const next = k === "j" ? Math.min(list.length - 1, cur + 1) : Math.max(0, cur - 1); list[next].focus(); list[next].scrollIntoView({ block: "nearest" }); }
      else if (k === "e" && cur >= 0) { e.preventDefault(); list[cur].click(); }
    };
    const showTask = (event: Event) => setOpenId((event as CustomEvent<string>).detail);
    window.addEventListener("aurum:open-task", showTask);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("aurum:open-task", showTask); };
  }, []);

  const tops = useMemo(() => tasks.filter((t) => !t.parentId), [tasks]);
  const visible = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return tops.filter((t) => {
      if (filter === "done") { if (t.status !== "done") return false; }
      else if (t.status === "done") return false;
      if (filter === "goals" && t.kind !== "goal") return false;
      if (filter === "tasks" && t.kind === "goal") return false;
      if (filter === "today" && !taskOnDay(t, today)) return false;
      if (filter === "overdue" && deadlineTone(t.due?.date, today) !== "overdue") return false;
      if (ql && !t.title.toLowerCase().includes(ql) && !(t.notes ?? "").toLowerCase().includes(ql)) return false;
      return true;
    }).sort((a, b) => (a.kind === "goal" ? 0 : 1) - (b.kind === "goal" ? 0 : 1) || (a.due?.date ?? "9").localeCompare(b.due?.date ?? "9") || a.order - b.order);
  }, [tops, filter, q, today]);
  const summary = tasksSummary(tasks, today);
  const counts = { all: tops.filter((t) => t.status !== "done").length, goals: tops.filter((t) => t.kind === "goal" && t.status !== "done").length, tasks: tops.filter((t) => t.kind !== "goal" && t.status !== "done").length, today: tops.filter((t) => t.status !== "done" && taskOnDay(t, today)).length, overdue: summary.overdue, done: tops.filter((t) => t.status === "done").length };

  const list = (
    <>
      <PaneHeader title="Список" subtitle={ready ? `${counts.all} открытых · просрочено ${counts.overdue}` : "загружаем…"} actions={<Button variant="primary" size="sm" onClick={() => setAdding(true)} disabled={!ready} aria-label="Новое дело (N)"><Plus className="size-4" /></Button>}>
        <div className="mobile-task-views md:hidden">
          {VIEWS.map(({ mode: value, label, icon: Icon }) => <button key={value} type="button" onClick={() => { setMode(value); setMobileOverview(true); }}>
            <Icon size={15} aria-hidden />{label}
          </button>)}
        </div>
        <div className="pane-search"><Search className="size-4 shrink-0" aria-hidden /><input value={q} onChange={(e) => { setQ(e.target.value); if (selection.ids) selection.setIds([]); }} placeholder="Поиск по делам" aria-label="Поиск по делам" />
          {q && <button type="button" className="search-clear" aria-label="Очистить поиск" onClick={(event) => {
            setQ(""); if (selection.ids) selection.setIds([]);
            event.currentTarget.parentElement?.querySelector("input")?.focus();
          }}><X size={15} aria-hidden /></button>}
        </div>
        <div className="flex gap-1 overflow-x-auto" role="tablist" aria-label="Фильтр">
          {FILTERS.map((f) => <button key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => { setFilter(f.key); if (selection.ids) selection.setIds([]); }} className={cx("shrink-0 rounded-pill px-2.5 py-1 text-xs font-medium", filter === f.key ? "bg-accent text-accent-fg" : "bg-surface-2 text-text-muted hover:text-text")}>{f.label}{counts[f.key] ? <span className="ml-1 tnum opacity-80">{counts[f.key]}</span> : null}</button>)}
        </div>
        {ready && <TaskSelectionBar tasks={visible} selection={selection} />}
      </PaneHeader>
      <div className="list-scroll">
        {!ready ? <WorkspaceSkeleton label="Загружаем дела" /> : visible.length === 0 ? (
          <EmptyState icon={<Search size={22} aria-hidden />} title={q ? "Ничего не найдено" : "Здесь пока нет дел"}
            action={q || filter !== "all"
              ? <Button size="sm" onClick={() => { setQ(""); setFilter("all"); selection.setIds(null); }}>Сбросить фильтры</Button>
              : <Button size="sm" onClick={() => setAdding(true)}>Добавить дело</Button>} />
        ) : visible.map((t) => {
          if (selection.ids !== null) return <SelectTask key={t.id} task={t} selection={selection} />;
          const p = taskProgress(t, tasks); const cat = t.categoryId ? catMap.get(t.categoryId) : undefined; const done = t.status === "done";
          const tone = deadlineTone(t.due?.date, today, done);
          const kids = tasks.filter((k) => k.parentId === t.id && !k.deletedAt).length;
          return (
            <Row key={t.id} active={openId === t.id} onClick={() => setOpenId(t.id)} strike={done}
              taskColor={t.colorMode === "background" ? t.color : undefined} avatar={<CatAvatar mode={t.colorMode} color={t.color} category={cat} done={done} goal={t.kind === "goal"} />}
              title={<>{t.kind === "goal" && <span className="mr-1 rounded-sm bg-plasma-bg px-1 text-[10px] font-semibold text-plasma-fg">цель</span>}{t.title}</>}
              meta={t.due ? fmtDay(t.due.date, "d MMM") : t.slot ? fmtDay(t.slot.start.slice(0, 10), "d MMM") : null}
              preview={<>{cat?.name ?? "без категории"}{kids ? ` · ${p.done}/${p.total} подзадач` : ""}{t.notes ? ` · ${t.notes}` : ""}</>}
              badge={t.due && tone !== "none" && !done ? <DeadlineBadge tone={tone} label={deadlineLabel(t.due.date, today, done)} /> : p.total > 0 ? <ProgressRing ratio={p.ratio} size={26} stroke={3} label={`${p.done} из ${p.total}`} /> : null}
            />
          );
        })}
      </div>
    </>
  );

  const overview = (
    <div className="space-y-4">
      <header className="tasks-heading">
        <h1>Дела</h1>
        {ready && <p>{counts.all} открыто · {counts.overdue} просрочено</p>}
        <div role="tablist" aria-label="Представление дел" className="task-views">
          {VIEWS.map(({ mode: value, label, icon: Icon }) => <button key={value} role="tab" aria-selected={mode === value} onClick={() => setMode(value)}>
            <Icon size={16} aria-hidden />{label}
          </button>)}
        </div>
      </header>
      {!ready ? <WorkspaceSkeleton label="Загружаем обзор" /> : mode === "overview" ? (
        <>
          <MetricStrip items={[
            { label: "Сегодня", value: counts.today, icon: CalendarDays },
            { label: "Открыто", value: counts.all, icon: ListChecks },
            { label: "Готово", value: counts.done, icon: CheckCheck },
            { label: "Средний прогресс", value: Math.round(summary.avgProgress * 100) + "%", icon: ChartNoAxesColumn },
          ]} />
          <section className="space-y-2" aria-labelledby="soon-h">
            <h2 id="soon-h" className="font-display text-base font-semibold">Ближайшие дедлайны</h2>
            {tops.filter((t) => t.status !== "done" && t.due).sort((a, b) => a.due!.date.localeCompare(b.due!.date)).slice(0, 6).map((t) => <TaskCard key={t.id} task={t} all={tasks} category={t.categoryId ? catMap.get(t.categoryId) : undefined} today={today} onOpen={(x) => setOpenId(x.id)} dense />)}
            {tops.every((t) => t.status === "done" || !t.due) && <EmptyState title="Дедлайнов нет" hint="Добавь дату задаче — она появится здесь и в календаре." />}
          </section>
        </>
      ) : mode === "timeline" ? (
        <Timeline tasks={tasks} catMap={catMap} today={today} mode={timelineMode} onMode={setTimelineMode}
          scale={timelineScale} onScale={changeTimelineScale} anchor={timelineAnchor} onAnchor={setTimelineAnchor} onOpen={(x) => setOpenId(x.id)} />
      ) : (
        <EisenhowerMatrix tasks={tops} catMap={catMap} today={today} onOpen={(x) => setOpenId(x.id)} />
      )}
    </div>
  );

  return (
    <>
      <TwoPane list={list} showDetail={open !== null || mobileOverview} onBack={() => open ? setOpenId(null) : setMobileOverview(false)}>
        {open ? <div className="surface h-full min-h-[60dvh]"><TaskDrawer key={open.id} task={open} all={tasks} categories={categories} today={today} onClose={() => setOpenId(null)} mode="pane" /></div> : overview}
      </TwoPane>
      {adding && <QuickAdd onClose={() => setAdding(false)} categories={categories} today={today} />}
    </>
  );
}
