"use client";
import { useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { SelectTask, TaskSelectionBar, useTaskSelection } from "@/components/tasks/TaskSelection";
import { readTimelineScale, taskOnDay, type TimelineMode, type TimelineScale } from "@/lib/domain/task-calendar";
import { TaskCard } from "@/components/tasks/TaskCard";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import { Timeline } from "@/components/tasks/Timeline";
import { EisenhowerMatrix } from "@/components/tasks/Matrix";
import { Hero } from "@/components/shell/Hero";
import { PaneHeader, Row, TwoPane } from "@/components/shell/TwoPane";
import { Orbital } from "@/components/three/Orbital";
import { CatAvatar } from "@/components/ui/Avatar";
import { Button, DeadlineBadge, EmptyState, KpiTile, ProgressRing, cx } from "@/components/ui/primitives";
import { useCategories, useDbReady, useTasks } from "@/lib/db/hooks";
import { fmtDay, todayISO } from "@/lib/domain/dates";
import { deadlineLabel, deadlineTone, taskProgress, tasksSummary } from "@/lib/domain/tasks";

type Filter = "all" | "goals" | "tasks" | "today" | "overdue" | "done";
const FILTERS: { key: Filter; label: string }[] = [{ key: "all", label: "Все" }, { key: "goals", label: "Цели" }, { key: "tasks", label: "Задачи" }, { key: "today", label: "Сегодня" }, { key: "overdue", label: "Просрочено" }, { key: "done", label: "Готово" }];
type Mode = "overview" | "matrix" | "timeline";
const MODE_LABEL: Record<Mode, string> = { overview: "Обзор", matrix: "Матрица", timeline: "Таймлайн" };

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
  if (ready && !consumed && tasks.length > 0) {
    setConsumed(true);
    const sp = new URLSearchParams(window.location.search);
    const id = sp.get("open"); if (id && tasks.some((x) => x.id === id)) setOpenId(id);
    if (sp.get("new")) setAdding(true);
  }
  useEffect(() => { if (consumed && window.location.search) window.history.replaceState(null, "", "/list"); }, [consumed]);
  useEffect(() => {
    const rows = () => [...document.querySelectorAll<HTMLElement>(".list-scroll .row")];
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (document.querySelector("[role=dialog]")) return;
      const k = e.key.toLowerCase();
      if (k === "n") { e.preventDefault(); setAdding(true); return; }
      const list = rows(); if (!list.length) return;
      const cur = list.findIndex((b) => b === document.activeElement);
      if (k === "j" || k === "k") { e.preventDefault(); const next = k === "j" ? Math.min(list.length - 1, cur + 1) : Math.max(0, cur - 1); list[next].focus(); list[next].scrollIntoView({ block: "nearest" }); }
      else if (k === "e" && cur >= 0) { e.preventDefault(); list[cur].click(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
        <button type="button" className="self-start rounded-pill bg-surface-2 px-3 py-1.5 text-xs font-medium md:hidden" onClick={() => { setMode("timeline"); setMobileOverview(true); }}>Таймлайн</button>
        <label className="pane-search"><Search className="size-4 shrink-0" aria-hidden /><input value={q} onChange={(e) => { setQ(e.target.value); if (selection.ids) selection.setIds([]); }} placeholder="Поиск по делам" aria-label="Поиск по делам" /></label>
        <div className="flex gap-1 overflow-x-auto" role="tablist" aria-label="Фильтр">
          {FILTERS.map((f) => <button key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => { setFilter(f.key); if (selection.ids) selection.setIds([]); }} className={cx("shrink-0 rounded-pill px-2.5 py-1 text-xs font-medium", filter === f.key ? "bg-accent text-accent-fg" : "bg-surface-2 text-text-muted hover:text-text")}>{f.label}{counts[f.key] ? <span className="ml-1 tnum opacity-80">{counts[f.key]}</span> : null}</button>)}
        </div>
        {ready && <TaskSelectionBar tasks={visible} selection={selection} />}
      </PaneHeader>
      <div className="list-scroll">
        {!ready ? <div className="h-64 animate-pulse rounded-lg bg-surface-2" /> : visible.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-text-muted">{q ? "Ничего не найдено" : "Пусто — добавь дело (N)"}</p>
        ) : visible.map((t) => {
          if (selection.ids !== null) return <SelectTask key={t.id} task={t} selection={selection} />;
          const p = taskProgress(t, tasks); const cat = t.categoryId ? catMap.get(t.categoryId) : undefined; const done = t.status === "done";
          const tone = deadlineTone(t.due?.date, today, done);
          const kids = tasks.filter((k) => k.parentId === t.id && !k.deletedAt).length;
          return (
            <Row key={t.id} active={openId === t.id} onClick={() => setOpenId(t.id)} strike={done}
              avatar={<CatAvatar category={cat} done={done} goal={t.kind === "goal"} />}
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
      <Hero art={<Orbital size={140} className="hidden sm:block" />}>
        <h1 className="font-display text-2xl font-bold md:text-3xl">Дела</h1>
        <p className="text-sm text-text-muted">{ready ? [`${summary.total} дел`, `выполнено ${summary.done}`, mode !== "timeline" && `средний прогресс ${Math.round(summary.avgProgress * 100)}%`, `просрочено ${summary.overdue}`].filter(Boolean).join(" · ") : "Цели, задачи и подзадачи — загружаем…"}</p>
        <div role="tablist" className="mt-3 inline-flex rounded-pill border border-border bg-surface-2 p-0.5 text-xs">
          {(["overview", "matrix", "timeline"] as Mode[]).map((m) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cx("rounded-pill px-3 py-1 font-medium", mode === m ? "bg-accent text-accent-fg" : "text-text-muted")}>{MODE_LABEL[m]}</button>)}
        </div>
      </Hero>
      {!ready ? <div className="h-64 animate-pulse rounded-lg bg-surface-2" /> : mode === "overview" ? (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Показатели">
            <KpiTile label="Открыто" value={counts.all} hint="целей и задач" />
            <KpiTile label="Сегодня" value={counts.today} hint="по плану или в фокусе дня" />
            <KpiTile label="Просрочено" value={counts.overdue} hint={counts.overdue ? "перенеси или закрой" : "всё в срок"} className={counts.overdue ? "border-danger-fg/40" : undefined} />
            <KpiTile label="Готово" value={counts.done} hint="за всё время" gold={counts.done > 0 && counts.all === 0} />
          </section>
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
