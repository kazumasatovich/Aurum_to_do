"use client";
import { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { TaskCard } from "@/components/tasks/TaskCard";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import { Timeline } from "@/components/tasks/Timeline";
import { Hero } from "@/components/shell/Hero";
import { Button, EmptyState, cx } from "@/components/ui/primitives";
import { useCategories, useDbReady, useTasks } from "@/lib/db/hooks";
import type { Category, Task } from "@/lib/db/types";
import { todayISO } from "@/lib/domain/dates";
import { tasksSummary } from "@/lib/domain/tasks";

type Mode = "list" | "matrix" | "timeline";
const MODE_LABEL: Record<Mode, string> = { list: "Список", matrix: "Матрица", timeline: "Таймлайн" };
const QUADRANTS = [
  { key: "A", title: "A · Срочно и важно", hint: "Делайте сейчас — кризисы и дедлайны", tone: "bg-danger-bg text-danger-fg" },
  { key: "B", title: "B · Важно, не срочно", hint: "Планируйте — здесь растёт ваша жизнь", tone: "bg-ok-bg text-ok-fg" },
  { key: "C", title: "C · Срочно, не важно", hint: "Делегируйте или ускорьте", tone: "bg-caution-bg text-caution-fg" },
  { key: "D", title: "D · Не срочно, не важно", hint: "Уберите — это шум", tone: "bg-surface-3 text-text-muted" },
] as const;

function Section({ title, items, hint, all, catMap, today, onOpen }: { title: string; items: Task[]; hint: string; all: Task[]; catMap: Map<string, Category>; today: string; onOpen: (t: Task) => void }) {
  return (
    <section className="space-y-2">
      <div className="flex items-baseline gap-2"><h2 className="font-display text-xl font-semibold">{title}</h2><span className="text-xs text-text-subtle">{hint}</span></div>
      {items.length === 0 ? <EmptyState title="Пусто" hint="Добавь дело через N или кнопку выше." /> : items.map((t) => <TaskCard key={t.id} task={t} all={all} category={t.categoryId ? catMap.get(t.categoryId) : undefined} today={today} onOpen={onOpen} />)}
    </section>
  );
}

export function ListView() {
  const ready = useDbReady();
  const today = todayISO();
  const tasks = useTasks();
  const categories = useCategories();
  const [mode, setMode] = useState<Mode>("list");
  const [showDone, setShowDone] = useState(false);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Task | null>(null);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  // ?open=<id> из палитры/уведомления, ?new=1 — быстрое добавление; N — новое дело; J/K — по карточкам, E — открыть, X — выполнить.
  const [consumed, setConsumed] = useState(false);
  if (ready && !consumed && tasks.length > 0) {
    setConsumed(true);
    const sp = new URLSearchParams(window.location.search);
    const id = sp.get("open"); const t = id ? tasks.find((x) => x.id === id) : undefined;
    if (t) setOpen(t);
    if (sp.get("new")) setAdding(true);
  }
  useEffect(() => { if (consumed && window.location.search) window.history.replaceState(null, "", "/list"); }, [consumed]);
  useEffect(() => {
    const rows = () => [...document.querySelectorAll<HTMLElement>("article button.min-w-0")];
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (document.querySelector("[role=dialog]")) return;
      const k = e.key.toLowerCase();
      if (k === "n") { e.preventDefault(); setAdding(true); return; }
      const list = rows(); if (!list.length) return;
      const cur = list.findIndex((b) => b === document.activeElement || b.contains(document.activeElement));
      if (k === "j" || k === "k") { e.preventDefault(); const next = k === "j" ? Math.min(list.length - 1, cur + 1) : Math.max(0, cur - 1); list[next].focus(); list[next].scrollIntoView({ block: "nearest" }); }
      else if (k === "e" && cur >= 0) { e.preventDefault(); list[cur].click(); }
      else if (k === "x" && cur >= 0) { e.preventDefault(); list[cur].closest("article")?.querySelector<HTMLElement>("[role=checkbox]")?.click(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const tops = tasks.filter((t) => !t.parentId && (showDone || t.status !== "done"));
  const goals = tops.filter((t) => t.kind === "goal");
  const plain = tops.filter((t) => t.kind !== "goal").sort((a, b) => (a.due?.date ?? "9") < (b.due?.date ?? "9") ? -1 : 1);
  const summary = tasksSummary(tasks, today);
  const total = tasks.filter((t) => !t.parentId).length;
  const hero = (
    <Hero>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold md:text-3xl">Список</h1>
          <p className="text-sm text-text-muted">{ready ? `${summary.total} дел · выполнено ${summary.done} · средний прогресс ${Math.round(summary.avgProgress * 100)}% · просрочено ${summary.overdue}` : "Цели, задачи и матрица приоритетов"}</p>
        </div>
        <div className="flex items-center gap-2">
          <div role="tablist" className="inline-flex rounded-pill border border-border bg-surface-2 p-0.5 text-xs">
            {(["list", "matrix", "timeline"] as Mode[]).map((m) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cx("rounded-pill px-3 py-1 font-medium", mode === m ? "bg-accent text-accent-fg" : "text-text-muted")}>{MODE_LABEL[m]}</button>)}
          </div>
          <label className="flex items-center gap-1.5 text-xs text-text-muted"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="accent-[var(--color-accent)]" /> показывать готовые</label>
          <Button variant="primary" onClick={() => setAdding(true)} disabled={!ready}><Plus className="size-4" /> Новое дело</Button>
        </div>
      </div>
    </Hero>
  );
  if (!ready) return <div className="space-y-5">{hero}<div className="h-96 animate-pulse rounded-lg bg-surface-2" /></div>;

  return (
    <div className="space-y-5">
      {hero}
      {adding && <QuickAdd onClose={() => setAdding(false)} categories={categories} today={today} />}
      {mode === "list" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Долгосрочные цели" items={goals} hint="горизонт квартал — год" all={tasks} catMap={catMap} today={today} onOpen={setOpen} />
          <Section title="Задачи" items={plain} hint="неделя — месяц" all={tasks} catMap={catMap} today={today} onOpen={setOpen} />
        </div>
      ) : mode === "timeline" ? (
        <Timeline tasks={showDone ? tasks : tasks.filter((t) => t.status !== "done" || t.parentId)} catMap={catMap} today={today} onOpen={setOpen} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {QUADRANTS.map((q) => {
            const items = tops.filter((t) => t.priority === q.key);
            return (
              <section key={q.key} className="surface space-y-2 p-3">
                <div className="flex items-center justify-between"><span className={cx("rounded-pill px-2 py-0.5 text-xs font-semibold", q.tone)}>{q.title}</span><span className="text-xs tnum text-text-muted">{items.length} · {total ? Math.round((items.length / total) * 100) : 0}%</span></div>
                <p className="text-xs text-text-subtle">{q.hint}</p>
                {items.map((t) => <TaskCard key={t.id} task={t} all={tasks} category={t.categoryId ? catMap.get(t.categoryId) : undefined} today={today} onOpen={setOpen} dense />)}
              </section>
            );
          })}
        </div>
      )}
      {open && <TaskDrawer task={tasks.find((t) => t.id === open.id) ?? open} all={tasks} categories={categories} today={today} onClose={() => setOpen(null)} />}
    </div>
  );
}
