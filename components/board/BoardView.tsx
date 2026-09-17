"use client";
import { useMemo, useRef, useState } from "react";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors, type DragEndEvent, type DragOverEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Link2, Lock, Plus, Star, Waypoints } from "lucide-react";
import { LinkEditor, LinkLayer, blockers, collectEdges, hubsOf, linkColorOf } from "@/components/board/Links";
import { Hero } from "@/components/shell/Hero";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import { Button, Chip, DeadlineBadge, ProgressRing, cx } from "@/components/ui/primitives";
import { FOCUS_LIMIT, createTask, moveTaskOnBoard, setTaskFocus } from "@/lib/db/actions";
import { useCategories, useDbReady, useTasks } from "@/lib/db/hooks";
import type { Category, Task, TaskStatus } from "@/lib/db/types";
import { todayISO } from "@/lib/domain/dates";
import { deadlineLabel, deadlineTone, taskProgress } from "@/lib/domain/tasks";

const COLUMNS: { id: TaskStatus; title: string; hint: string }[] = [
  { id: "todo", title: "Не начато", hint: "бэклог" },
  { id: "doing", title: "В работе", hint: "звезда — фокус, до 3" },
  { id: "deferred", title: "Отложено", hint: "вернуться позже" },
  { id: "done", title: "Готово", hint: "последние 30" },
];
const WIP_LIMIT = 3;
const COL_TONE: Record<TaskStatus, string> = { todo: "text-text-muted", doing: "text-accent-text", deferred: "text-caution-fg", done: "text-ok-fg" };

export function BoardView() {
  const ready = useDbReady();
  const today = todayISO();
  const tasks = useTasks();
  const categories = useCategories();
  const [open, setOpen] = useState<Task | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<TaskStatus | null>(null);
  const [adding, setAdding] = useState<{ col: TaskStatus; title: string } | null>(null);
  const [showLinks, setShowLinks] = useState(true);
  const [linkFor, setLinkFor] = useState<Task | null>(null);
  const [tick, setTick] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const edges = useMemo(() => collectEdges(tasks.filter((t) => !t.parentId)), [tasks]);
  const hubs = useMemo(() => hubsOf(edges), [edges]);
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const tops = useMemo(() => tasks.filter((t) => !t.parentId && (!cat || t.categoryId === cat)), [tasks, cat]);
  const byCol = useMemo(() => {
    const m: Record<TaskStatus, Task[]> = { todo: [], doing: [], deferred: [], done: [] };
    for (const t of tops) m[t.status].push(t);
    for (const k of Object.keys(m) as TaskStatus[]) m[k].sort((a, b) => a.order - b.order || (a.due?.date ?? "9").localeCompare(b.due?.date ?? "9"));
    m.done = m.done.sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")).slice(0, 30);
    return m;
  }, [tops]);
  const focusCount = useMemo(() => tasks.filter((t) => !t.parentId && t.status === "doing" && t.focus).length, [tasks]);
  const [focusMsg, setFocusMsg] = useState<string | null>(null);
  const toggleFocus = async (t: Task) => { const ok = await setTaskFocus(t.id, !t.focus); setFocusMsg(ok ? null : `Фокус — не больше ${FOCUS_LIMIT}. Сними звезду с другого дела.`); if (!ok) setTimeout(() => setFocusMsg(null), 2500); };
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const active = activeId ? tasks.find((t) => t.id === activeId) : undefined;
  const colOf = (id: string): TaskStatus | null => (COLUMNS.some((c) => c.id === id) ? (id as TaskStatus) : tasks.find((t) => t.id === id)?.status ?? null);

  const onDragOver = (e: DragOverEvent) => setOverCol(e.over ? colOf(String(e.over.id)) : null);
  const onDragEnd = async (e: DragEndEvent) => {
    setActiveId(null); setOverCol(null);
    if (!e.over) return;
    const id = String(e.active.id), overId = String(e.over.id);
    const toCol = colOf(overId); if (!toCol) return;
    const list = byCol[toCol].filter((t) => t.id !== id).map((t) => t.id);
    const idx = COLUMNS.some((c) => c.id === overId) ? list.length : Math.max(0, list.indexOf(overId));
    list.splice(idx, 0, id);
    await moveTaskOnBoard(id, toCol, list);
    setTick((n) => n + 1);
  };
  const submitAdd = async () => { if (!adding?.title.trim()) return; await createTask({ title: adding.title.trim(), status: adding.col, categoryId: cat ?? undefined }); setAdding(null); };

  const hero = (
    <Hero>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold md:text-3xl">Доска</h1>
          <p className="text-sm text-text-muted">{ready ? `${byCol.todo.length} в бэклоге · ${byCol.doing.length} в работе · ${byCol.deferred.length} отложено · ${tops.filter((t) => t.status === "done").length} готово` : "Kanban по статусам — загружаем…"}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button size="sm" variant={showLinks ? "primary" : "ghost"} onClick={() => setShowLinks(!showLinks)} aria-pressed={showLinks} title="Показать связи между делами"><Waypoints className="size-4" /> Связи{edges.length ? ` · ${edges.length}` : ""}</Button>
            <Button size="sm" variant="primary" onClick={() => setAdding({ col: "todo", title: "" })} disabled={!ready}><Plus className="size-4" /> Новое дело</Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 md:justify-end" role="group" aria-label="Фильтр по категории">
          <button type="button" onClick={() => setCat(null)} aria-pressed={cat === null} className={cx("rounded-pill border px-2.5 py-1 text-xs font-medium", cat === null ? "border-accent bg-accent text-accent-fg" : "border-border bg-surface-2 text-text-muted hover:text-text")}>Все</button>
          {categories.map((c) => <button key={c.id} type="button" onClick={() => setCat(cat === c.id ? null : c.id)} aria-pressed={cat === c.id} className={cx("rounded-pill border px-2.5 py-1 text-xs font-medium", cat === c.id ? "border-accent bg-accent text-accent-fg" : "border-border bg-surface-2 text-text-muted hover:text-text")}>{c.name}</button>)}
        </div>
      </div>
    </Hero>
  );
  if (!ready) return <div className="space-y-4">{hero}<div className="h-96 animate-pulse rounded-lg bg-surface-2" /></div>;

  return (
    <div className="space-y-4">
      {hero}
      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={(e) => setActiveId(String(e.active.id))} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => { setActiveId(null); setOverCol(null); }}>
        <div ref={boardRef} className="relative grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {showLinks && <LinkLayer container={boardRef} edges={edges} tick={tick} />}
          {COLUMNS.map((col) => {
            const items = byCol[col.id];
            const overWip = col.id === "doing" && items.length > WIP_LIMIT && focusCount === 0;
            return (
              <Column key={col.id} id={col.id} title={col.title} hint={col.id === "doing" ? `фокус ${focusCount} / ${FOCUS_LIMIT}${items.length > WIP_LIMIT ? ` · ещё ${items.length - focusCount} без фокуса` : ""}` : col.hint} count={items.length} highlight={overCol === col.id} warn={overWip}
                footer={adding?.col === col.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); submitAdd(); }} className="flex gap-1.5">
                    <input autoFocus value={adding.title} onChange={(e) => setAdding({ ...adding, title: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setAdding(null)} placeholder="Название" aria-label={`Новое дело в «${col.title}»`} className="min-w-0 flex-1 rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm outline-none focus:border-accent" />
                    <button type="submit" className="rounded-md bg-accent px-2.5 text-xs font-medium text-accent-fg">Добавить</button>
                  </form>
                ) : (
                  <button type="button" onClick={() => setAdding({ col: col.id, title: "" })} className="flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-left text-xs text-text-muted hover:bg-surface-2 hover:text-text"><Plus className="size-3.5" /> Добавить</button>
                )}>
                <SortableContext items={items.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                  {items.map((t) => <BoardCard key={t.id} task={t} all={tasks} category={t.categoryId ? catMap.get(t.categoryId) : undefined} today={today} onOpen={setOpen} onLink={setLinkFor} onFocus={col.id === "doing" ? toggleFocus : undefined} focusFull={focusCount >= FOCUS_LIMIT} blocked={blockers(t, byId)} links={(t.deps?.length ?? 0) + tasks.filter((x) => x.deps?.some((d) => d.taskId === t.id)).length} linkColor={hubs.includes(t.id) ? linkColorOf(t.id, hubs) : undefined} />)}
                </SortableContext>
                {items.length === 0 && <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-text-subtle">Пусто — перетащи сюда</p>}
              </Column>
            );
          })}
        </div>
        <DragOverlay dropAnimation={null}>{active ? <div className="surface rotate-1 px-3 py-2 text-sm font-medium shadow-3">{active.title}</div> : null}</DragOverlay>
      </DndContext>
      {focusMsg && <p role="status" className="rounded-md bg-caution-bg px-3 py-2 text-sm text-caution-fg">{focusMsg}</p>}
      <p className="text-xs text-text-subtle">Звезда в «В работе» — фокус (до {FOCUS_LIMIT}); остальное в работе — без фокуса и не считается перегрузом. Перетаскивание — мышью или с клавиатуры (фокус на ручке, пробел, стрелки, пробел). Статус меняется по колонке, порядок сохраняется. Связи: у каждой цели/предшественника свой цвет (иконка 🔗 на карточке — того же цвета); ⇢ пунктир — ждёт предшественника, → сплошная — предшественник закрыт, ●—● — части одного задания.</p>
      {open && <TaskDrawer task={tasks.find((t) => t.id === open.id) ?? open} all={tasks} categories={categories} today={today} onClose={() => setOpen(null)} />}
      {linkFor && <LinkEditor task={tasks.find((t) => t.id === linkFor.id) ?? linkFor} all={tasks} onClose={() => { setLinkFor(null); setTick((n) => n + 1); }} />}
    </div>
  );
}

function Column({ id, title, hint, count, highlight, warn, children, footer }: { id: TaskStatus; title: string; hint: string; count: number; highlight: boolean; warn: boolean; children: React.ReactNode; footer: React.ReactNode }) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <section ref={setNodeRef} aria-labelledby={`col-${id}`} className={cx("surface flex min-h-64 flex-col gap-2 overflow-hidden p-0 transition-colors", highlight && "border-accent bg-accent-soft/40", warn && "border-caution-fg/50")}>
      <div className={cx("flex items-baseline justify-between border-b border-border px-3 py-2", COL_TONE[id])}>
        <h2 id={`col-${id}`} className="font-display text-sm font-semibold"><span className="mr-1.5 inline-block size-2 rounded-full bg-current align-middle" aria-hidden />{title} <span className="ml-1 text-xs font-normal tnum opacity-70">{count}</span></h2>
        <span className={cx("text-[11px]", warn ? "text-caution-fg" : "opacity-70")}>{hint}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2 px-2.5 pb-2.5">
      <div className="flex flex-1 flex-col gap-2">{children}</div>
      {footer}
      </div>
    </section>
  );
}

function BoardCard({ task, all, category, today, onOpen, onLink, onFocus, focusFull, blocked, links, linkColor }: { task: Task; all: Task[]; category?: Category; today: string; onOpen: (t: Task) => void; onLink: (t: Task) => void; onFocus?: (t: Task) => void; focusFull?: boolean; blocked: Task[]; links: number; linkColor?: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const progress = taskProgress(task, all);
  const done = task.status === "done";
  return (
    <article ref={setNodeRef} data-task-id={task.id} style={{ transform: CSS.Translate.toString(transform), transition }} className={cx("group/card relative flex items-start gap-1.5 rounded-md border border-border bg-surface-1 px-2 py-2 text-sm shadow-1", isDragging && "opacity-40", blocked.length > 0 && !done && "border-nebula-fg/40", task.focus && task.status === "doing" && "border-accent/70 shadow-glow")}>
      <button type="button" {...listeners} {...attributes} aria-label={`Перетащить «${task.title}»`} className="mt-0.5 shrink-0 cursor-grab touch-none text-text-subtle hover:text-text active:cursor-grabbing"><GripVertical className="size-4" /></button>
      <button type="button" onClick={() => onOpen(task)} className="min-w-0 flex-1 text-left">
        <div className={cx("font-medium leading-snug", done && "text-text-muted line-through decoration-text-subtle")}>{task.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted">
          {task.kind === "goal" && <span className="rounded-sm bg-nebula-bg px-1 font-medium text-nebula-fg">цель</span>}
          {category && <Chip color={category.color}>{category.name}</Chip>}
          {task.due && <DeadlineBadge tone={deadlineTone(task.due.date, today, done)} label={deadlineLabel(task.due.date, today, done)} />}
          {task.priority && <span className="font-medium text-text-subtle">{task.priority}</span>}
          {task.rrule && <span aria-label="повтор">↻</span>}
          {blocked.length > 0 && !done && <span className="inline-flex items-center gap-0.5 rounded-sm bg-nebula-bg px-1 font-medium text-nebula-fg" title={`Ждёт: ${blocked.map((b) => b.title).join(", ")}`}><Lock className="size-3" aria-hidden />ждёт {blocked.length}</span>}
        </div>
      </button>
      {onFocus && <button type="button" onClick={() => onFocus(task)} aria-pressed={!!task.focus} disabled={!task.focus && focusFull} aria-label={task.focus ? `Снять фокус: ${task.title}` : `В фокус: ${task.title}`} title={task.focus ? "В фокусе" : focusFull ? `Фокус — не больше ${FOCUS_LIMIT}` : "В фокус"} className={cx("mt-0.5 shrink-0 rounded-md p-0.5", task.focus ? "text-accent-text" : "text-text-subtle hover:text-text disabled:opacity-40")}><Star className="size-3.5" fill={task.focus ? "currentColor" : "none"} /></button>}
      <button type="button" onClick={() => onLink(task)} aria-label={`Связи «${task.title}»${links ? `: ${links}` : ""}`} title="Связать с другим делом" style={linkColor ? { color: linkColor } : undefined} className={cx("mt-0.5 shrink-0 rounded-md p-0.5 text-text-subtle hover:bg-surface-2 hover:text-text", links && !linkColor ? "text-text-muted" : "", !links && "opacity-0 group-hover/card:opacity-100 focus:opacity-100")}><Link2 className="size-3.5" />{links ? <span className="ml-0.5 align-middle text-[10px] tnum">{links}</span> : null}</button>
      {progress.total > 0 && <ProgressRing ratio={progress.ratio} size={30} stroke={3} label={`${task.title}: ${progress.done} из ${progress.total} подзадач`} />}
    </article>
  );
}
