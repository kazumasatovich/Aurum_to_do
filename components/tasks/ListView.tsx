"use client";
import { useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { TaskCard } from "@/components/tasks/TaskCard";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import { Timeline } from "@/components/tasks/Timeline";
import { Hero } from "@/components/shell/Hero";
import { PaneHeader, Row, TwoPane } from "@/components/shell/TwoPane";
import { Orbital } from "@/components/three/Orbital";
import { Button, DeadlineBadge, EmptyState, KpiTile, ProgressRing, cx } from "@/components/ui/primitives";
import { useCategories, useDbReady, useTasks } from "@/lib/db/hooks";
import type { Category } from "@/lib/db/types";
import { fmtDay, todayISO } from "@/lib/domain/dates";
import { deadlineLabel, deadlineTone, taskProgress, tasksSummary } from "@/lib/domain/tasks";

type Filter = "all" | "goals" | "today" | "overdue" | "done";
const FILTERS: { key: Filter; label: string }[] = [{ key: "all", label: "Все" }, { key: "goals", label: "Цели" }, { key: "today", label: "Сегодня" }, { key: "overdue", label: "Просрочено" }, { key: "done", label: "Готово" }];
type Mode = "overview" | "matrix" | "timeline";
const MODE_LABEL: Record<Mode, string> = { overview: "Обзор", matrix: "Матрица", timeline: "Таймлайн" };
const QUADRANTS = [
  { key: "A", title: "A · Срочно и важно", hint: "Делайте сейчас — кризисы и дедлайны", tone: "bg-danger-bg text-danger-fg" },
  { key: "B", title: "B · Важно, не срочно", hint: "Планируйте — здесь растёт ваша жизнь", tone: "bg-ok-bg text-ok-fg" },
  { key: "C", title: "C · Срочно, не важно", hint: "Делегируйте или ускорьте", tone: "bg-caution-bg text-caution-fg" },
  { key: "D", title: "D · Не срочно, не важно", hint: "Уберите — это шум", tone: "bg-surface-3 text-text-muted" },
] as const;

/** Аватар строки: инициал категории на её цвете (как аватар чата). */
export function CatAvatar({ category, done }: { category?: Category; done?: boolean }) {
  return <span className={cx("grid size-full place-items-center rounded-full text-sm font-bold", done && "opacity-60")} style={{ background: category ? `var(--color-cat-${category.color}-fill)` : "var(--color-surface-3)", color: "var(--color-ink-on-fill)" }} aria-hidden>{category ? category.name.slice(0, 1).toUpperCase() : "•"}</span>;
}

/** Список: слева лента задач (поиск, фильтры, строки как чаты), справа — выбранная задача или обзор (матрица / таймлайн). */
export function ListView() {
  const ready = useDbReady();
  const today = todayISO();
  const tasks = useTasks();
  const categories = useCategories();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<Mode>("overview");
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
      if (filter === "today" && !(t.due?.date === today || t.focusDate === today || t.slot?.start.startsWith(today))) return false;
      if (filter === "overdue" && deadlineTone(t.due?.date, today) !== "overdue") return false;
      if (ql && !t.title.toLowerCase().includes(ql) && !(t.notes ?? "").toLowerCase().includes(ql)) return false;
      return true;
    }).sort((a, b) => (a.kind === "goal" ? 0 : 1) - (b.kind === "goal" ? 0 : 1) || (a.due?.date ?? "9").localeCompare(b.due?.date ?? "9") || a.order - b.order);
  }, [tops, filter, q, today]);
  const summary = tasksSummary(tasks, today);
  const counts = { all: tops.filter((t) => t.status !== "done").length, goals: tops.filter((t) => t.kind === "goal" && t.status !== "done").length, today: tops.filter((t) => t.status !== "done" && (t.due?.date === today || t.focusDate === today)).length, overdue: summary.overdue, done: tops.filter((t) => t.status === "done").length };

  const list = (
    <>
      <PaneHeader title="Список" subtitle={ready ? `${counts.all} открытых · просрочено ${counts.overdue}` : "загружаем…"} actions={<Button variant="primary" size="sm" onClick={() => setAdding(true)} disabled={!ready} aria-label="Новое дело (N)"><Plus className="size-4" /></Button>}>
        <label className="pane-search"><Search className="size-4 shrink-0" aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по делам" aria-label="Поиск по делам" /></label>
        <div className="flex gap-1 overflow-x-auto" role="tablist" aria-label="Фильтр">
          {FILTERS.map((f) => <button key={f.key} role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)} className={cx("shrink-0 rounded-pill px-2.5 py-1 text-xs font-medium", filter === f.key ? "bg-accent text-accent-fg" : "bg-surface-2 text-text-muted hover:text-text")}>{f.label}{counts[f.key] ? <span className="ml-1 tnum opacity-80">{counts[f.key]}</span> : null}</button>)}
        </div>
      </PaneHeader>
      <div className="list-scroll">
        {!ready ? <div className="h-64 animate-pulse rounded-lg bg-surface-2" /> : visible.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-text-muted">{q ? "Ничего не найдено" : "Пусто — добавь дело (N)"}</p>
        ) : visible.map((t) => {
          const p = taskProgress(t, tasks); const cat = t.categoryId ? catMap.get(t.categoryId) : undefined; const done = t.status === "done";
          const tone = deadlineTone(t.due?.date, today, done);
          const kids = tasks.filter((k) => k.parentId === t.id && !k.deletedAt).length;
          return (
            <Row key={t.id} active={openId === t.id} onClick={() => setOpenId(t.id)} strike={done}
              avatar={<CatAvatar category={cat} done={done} />}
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
        <p className="text-sm text-text-muted">{ready ? `${summary.total} дел · выполнено ${summary.done} · средний прогресс ${Math.round(summary.avgProgress * 100)}% · просрочено ${summary.overdue}` : "Цели, задачи и подзадачи — загружаем…"}</p>
        <div role="tablist" className="mt-3 inline-flex rounded-pill border border-border bg-surface-2 p-0.5 text-xs">
          {(["overview", "matrix", "timeline"] as Mode[]).map((m) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cx("rounded-pill px-3 py-1 font-medium", mode === m ? "bg-accent text-accent-fg" : "text-text-muted")}>{MODE_LABEL[m]}</button>)}
        </div>
      </Hero>
      {!ready ? <div className="h-64 animate-pulse rounded-lg bg-surface-2" /> : mode === "overview" ? (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Показатели">
            <KpiTile label="Открыто" value={counts.all} hint="целей и задач" />
            <KpiTile label="Сегодня" value={counts.today} hint="дедлайн или фокус дня" />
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
        <Timeline tasks={tasks.filter((t) => t.status !== "done" || t.parentId)} catMap={catMap} today={today} onOpen={(x) => setOpenId(x.id)} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {QUADRANTS.map((qd) => {
            const items = tops.filter((t) => t.priority === qd.key && t.status !== "done");
            return (
              <section key={qd.key} className="surface space-y-2 p-3">
                <div className="flex items-center justify-between"><span className={cx("rounded-pill px-2 py-0.5 text-xs font-semibold", qd.tone)}>{qd.title}</span><span className="text-xs tnum text-text-muted">{items.length}</span></div>
                <p className="text-xs text-text-subtle">{qd.hint}</p>
                {items.map((t) => <TaskCard key={t.id} task={t} all={tasks} category={t.categoryId ? catMap.get(t.categoryId) : undefined} today={today} onOpen={(x) => setOpenId(x.id)} dense />)}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <>
      <TwoPane list={list} showDetail={open !== null} onBack={() => setOpenId(null)}>
        {open ? <div className="surface h-full min-h-[60dvh]"><TaskDrawer key={open.id} task={open} all={tasks} categories={categories} today={today} onClose={() => setOpenId(null)} mode="pane" /></div> : overview}
      </TwoPane>
      {adding && <QuickAdd onClose={() => setAdding(false)} categories={categories} today={today} />}
    </>
  );
}
