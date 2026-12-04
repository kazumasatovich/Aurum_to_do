"use client";
import type { TaskColorMode } from "@/lib/db/types";
import { taskBackground, TaskColorMark, TaskColorPicker } from "@/components/tasks/TaskColor";
import { useEffect, useMemo, useRef, useState } from "react";
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors, type DragEndEvent, type DragOverEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CircleHelp, Columns3, Grid2x2, GripVertical, Link2, Lock, MoreHorizontal, PanelRightOpen, Plus, Star, Trash2, Waypoints } from "lucide-react";
import { LinkEditor, LinkLayer, blockers, collectEdges, hubsOf, linkColorOf, visibleEdges } from "@/components/board/Links";
import { WorkspaceSkeleton } from "@/components/ui/WorkspaceSkeleton";
import { Checkbox } from "@/components/ui/primitives";
import { Hero } from "@/components/shell/Hero";
import { AttachmentBadge, useFileDrop } from "@/components/tasks/Attachments";
import { EisenhowerMatrix, PriorityChip, PRIORITY_TONE } from "@/components/tasks/Matrix";
import { SelectTask, TaskSelectionBar, useTaskSelection } from "@/components/tasks/TaskSelection";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskDrawer } from "@/components/tasks/TaskDrawer";
import { deleteTaskWithUndo } from "@/components/tasks/undo";
import { BlobImg } from "@/components/ui/BlobImg";
import { MenuChoice, MenuItem, MenuSep, PopMenu } from "@/components/ui/PopMenu";
import { Button, Chip, DeadlineBadge, ProgressRing, cx } from "@/components/ui/primitives";
import { FOCUS_LIMIT, createTask, moveTaskOnBoard, setTaskFocus, updateTask } from "@/lib/db/actions";
import { useCategories, useDbReady, useImageCovers, useTasks } from "@/lib/db/hooks";
import type { Category, Task, TaskStatus } from "@/lib/db/types";
import { todayISO } from "@/lib/domain/dates";
import { QUADRANTS } from "@/lib/domain/eisenhower";
import { deadlineLabel, deadlineTone, taskProgress } from "@/lib/domain/tasks";
import { setPref, usePref } from "@/lib/prefs";
import { toast } from "@/lib/reminders/toast";

const COLUMNS: { id: TaskStatus; title: string; hint: string }[] = [
  { id: "todo", title: "Не начато", hint: "бэклог" },
  { id: "doing", title: "В работе", hint: "звезда — фокус, до 3" },
  { id: "deferred", title: "Отложено", hint: "вернуться позже" },
  { id: "done", title: "Готово", hint: "последние 30" },
];
const COL_TITLE = Object.fromEntries(COLUMNS.map((c) => [c.id, c.title])) as Record<TaskStatus, string>;
const WIP_LIMIT = 3;
const COL_TONE: Record<TaskStatus, string> = { todo: "text-text-muted", doing: "text-accent-text", deferred: "text-caution-fg", done: "text-ok-fg" };
type View = "kanban" | "matrix";
const VIEW_KEY = "aurum.board.view";
type Cover = { blob: Blob; count: number; name: string };

export function BoardView() {
  const ready = useDbReady();
  const today = todayISO();
  const selection = useTaskSelection();
  const tasks = useTasks();
  const categories = useCategories();
  const [view, setView] = usePref<View>(VIEW_KEY, "kanban");
  const [showLinks, setShowLinks] = usePref<boolean>("aurum.board.links", true);
  const [showDoneLinks, setShowDoneLinks] = usePref<boolean>("aurum.board.linksDone", false);
  const [open, setOpen] = useState<Task | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<TaskStatus | null>(null);
  const [adding, setAdding] = useState<{ col: TaskStatus; title: string; color?: string; colorMode?: TaskColorMode } | null>(null);
  const [quickAdd, setQuickAdd] = useState(false);
  const [mobileCol, setMobileCol] = useState<TaskStatus | null>(null);
  const [linkFor, setLinkFor] = useState<Task | null>(null);
  const [tick, setTick] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  // /board?view=matrix — прямая ссылка на матрицу (и вход для gauntlet)
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    if (v === "matrix" || v === "kanban") { setPref(VIEW_KEY, v); window.history.replaceState(null, "", "/board"); }
  }, []);
  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const incomingLinks = useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of tasks) for (const dep of task.deps ?? []) counts.set(dep.taskId, (counts.get(dep.taskId) ?? 0) + 1);
    return counts;
  }, [tasks]);
  const allEdges = useMemo(() => collectEdges(tasks.filter((t) => !t.parentId)), [tasks]);
  const edges = useMemo(() => visibleEdges(allEdges, showDoneLinks), [allEdges, showDoneLinks]);
  const closedLinks = allEdges.length - visibleEdges(allEdges, false).length;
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
  const covers = useImageCovers(useMemo(() => tops.map((t) => t.id), [tops]));
  const mcol: TaskStatus = mobileCol ?? (byCol.doing.length ? "doing" : "todo");
  const focusCount = useMemo(() => tasks.filter((t) => !t.parentId && t.status === "doing" && t.focus).length, [tasks]);
  const [focusMsg, setFocusMsg] = useState<string | null>(null);
  const toggleFocus = async (t: Task) => { const ok = await setTaskFocus(t.id, !t.focus); setFocusMsg(ok ? null : `Фокус — не больше ${FOCUS_LIMIT}. Сними звезду с другого дела.`); if (!ok) setTimeout(() => setFocusMsg(null), 2500); };
  const moveTo = async (t: Task, to: TaskStatus) => {
    if (t.status === to) return;
    await moveTaskOnBoard(t.id, to, [...byCol[to].map((x) => x.id), t.id]);
    setTick((n) => n + 1);
    toast({ title: `→ ${COL_TITLE[to]}`, body: `«${t.title}»`, tone: "ok", action: { label: "Отменить", run: () => moveTaskOnBoard(t.id, t.status, byCol[t.status].map((x) => x.id)) } }, 5000);
  };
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
    try {
      await moveTaskOnBoard(id, toCol, list);
      setTick(n => n + 1);
      const task = byId.get(id);
      if (task && task.status !== toCol) toast({ title: `Перемещено в «${COL_TITLE[toCol]}»`, body: task.title, tone: "ok" }, 2800);
    } catch {
      toast({ title: "Не удалось переместить задачу", body: "Попробуй ещё раз или выбери статус в меню карточки.", tone: "warn" });
    }
  };
  const submitAdd = async () => { if (!adding?.title.trim()) return; await createTask({ title: adding.title.trim(), status: adding.col, color: adding.color, colorMode: adding.colorMode, categoryId: cat ?? undefined }); setAdding(null); };
  const completed = tops.filter((t) => t.status === "done").length;
  const openCount = tops.length - completed;

  const hero = (
    <Hero className="board-heading">
      <div className="board-titlebar">
        <div>
          <h1>Доска</h1>
          <p className="text-sm text-text-muted">{ready ? `Открытые дела · ${openCount}` : "Загружаем дела…"}</p>
        </div>
        {ready && tops.length > 0 && <div className="board-progress">
          <div><span>Выполнено</span><strong>{completed} / {tops.length}</strong></div>
          <progress value={completed} max={tops.length} aria-label="Выполнено дел" />
        </div>}
      </div>
      <div className="board-toolbar">
          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Вид доски" className="inline-flex rounded-pill border border-border bg-surface-2 p-0.5 text-xs">
              {([["kanban", "Канбан", Columns3], ["matrix", "Матрица", Grid2x2]] as const).map(([v, label, Icon]) => <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => { setView(v); selection.setIds(null); }} className={cx("inline-flex items-center gap-1 rounded-pill px-3 py-1 font-medium", view === v ? "bg-accent text-accent-fg" : "text-text-muted hover:text-text")}><Icon className="size-3.5" aria-hidden />{label}</button>)}
            </div>
            {view === "kanban" && <>
              <Button size="sm" variant={showLinks ? "primary" : "ghost"} onClick={() => setShowLinks(!showLinks)} aria-pressed={showLinks} title="Показать связи между делами"><Waypoints className="size-4" /> Связи{edges.length ? ` · ${edges.length}` : ""}</Button>
              {showLinks && closedLinks > 0 && <button type="button" onClick={() => setShowDoneLinks(!showDoneLinks)} aria-pressed={showDoneLinks} title="Связи, где одно из дел уже в «Готово»" className={cx("rounded-pill border px-2.5 py-1 text-xs font-medium", showDoneLinks ? "border-ok-fg/60 bg-ok-bg text-ok-fg" : "border-border bg-surface-2 text-text-muted hover:text-text")}>{showDoneLinks ? "скрыть" : "показать"} с готовыми · {closedLinks}</button>}
            </>}
            <Button size="sm" variant="primary" onClick={() => setQuickAdd(true)} disabled={!ready}><Plus className="size-4" /> Новое дело</Button>
          </div>
          <select className="board-category" aria-label="Фильтр по категории" value={cat ?? ""} onChange={(event) => {
            setCat(event.target.value || null);
            selection.setIds(null);
          }}>
            <option value="">Все категории</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
      </div>
    </Hero>
  );
  if (!ready) return <div className="space-y-4">{hero}<WorkspaceSkeleton label="Загружаем доску" /></div>;

  const cardFor = (t: Task, col: TaskStatus) => (
    <BoardCard key={t.id} task={t} all={tasks} category={t.categoryId ? catMap.get(t.categoryId) : undefined} today={today} cover={covers?.get(t.id)}
      onOpen={setOpen} onLink={setLinkFor} onMove={moveTo} onFocus={col === "doing" ? toggleFocus : undefined} focusFull={focusCount >= FOCUS_LIMIT}
      blocked={blockers(t, byId)} links={(t.deps?.length ?? 0) + (incomingLinks.get(t.id) ?? 0)} linkColor={showLinks && hubs.includes(t.id) ? linkColorOf(t.id, hubs) : undefined} />
  );

  return (
    <div className="space-y-4">
      {hero}
      {view === "matrix" ? (
        <EisenhowerMatrix tasks={tops} catMap={catMap} today={today} onOpen={setOpen} />
      ) : (
        <>
          <TaskSelectionBar tasks={Object.values(byCol).flat()} selection={selection} />
          <div role="tablist" aria-label="Колонка" className="flex gap-1 overflow-x-auto md:hidden">
            {COLUMNS.map((c) => <button key={c.id} type="button" role="tab" aria-selected={mcol === c.id} onClick={() => setMobileCol(c.id)} className={cx("shrink-0 rounded-pill px-3 py-1.5 text-xs font-medium", mcol === c.id ? "bg-accent text-accent-fg" : "bg-surface-2 text-text-muted")}>{c.title} <span className="tnum opacity-80">{byCol[c.id].length}</span></button>)}
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={(e) => setActiveId(String(e.active.id))} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={() => { setActiveId(null); setOverCol(null); }}>
            <div ref={boardRef} className="board-canvas relative grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {selection.ids === null && showLinks && edges.length > 0 && <LinkLayer container={boardRef} edges={edges} tick={tick * 4 + COLUMNS.findIndex((c) => c.id === mcol)} />}
              {COLUMNS.map((col) => {
                const items = byCol[col.id];
                const overWip = col.id === "doing" && items.length > WIP_LIMIT && focusCount === 0;
                return (
                  <Column key={col.id} id={col.id} title={col.title} className={col.id !== mcol ? "max-md:hidden" : undefined} hint={col.id === "doing" ? `фокус ${focusCount} / ${FOCUS_LIMIT}${items.length > WIP_LIMIT ? ` · ещё ${items.length - focusCount} без фокуса` : ""}` : col.hint} count={items.length} highlight={overCol === col.id} warn={overWip}
                    footer={adding?.col === col.id ? (
                      <form onSubmit={(e) => { e.preventDefault(); submitAdd(); }} className="flex gap-1.5">
                        <TaskColorPicker compact mode={adding.colorMode} onModeChange={colorMode => setAdding({ ...adding, colorMode })} value={adding.color} onChange={color => setAdding({ ...adding, color })} />
                        <input autoFocus value={adding.title} onChange={(e) => setAdding({ ...adding, title: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setAdding(null)} placeholder="Название" aria-label={`Новое дело в «${col.title}»`} className="min-w-0 flex-1 rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm outline-none focus:border-accent" />
                        <button type="submit" className="rounded-md bg-accent px-2.5 text-xs font-medium text-accent-fg">Добавить</button>
                      </form>
                    ) : (
                      <button type="button" onClick={() => setAdding({ col: col.id, title: "" })} className="flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-left text-xs text-text-muted hover:bg-surface-2 hover:text-text"><Plus className="size-3.5" /> Добавить</button>
                    )}>
                    <SortableContext items={items.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                      {items.map((t) => selection.ids === null ? cardFor(t, col.id) : <SelectTask key={t.id} task={t} selection={selection} />)}
                    </SortableContext>
                    {items.length === 0 && <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-text-subtle">Пусто — перетащи сюда</p>}
                  </Column>
                );
              })}
            </div>
            <DragOverlay dropAnimation={null}>{active ? <div className="surface rotate-1 px-3 py-2 text-sm font-medium shadow-3">{active.title}</div> : null}</DragOverlay>
          </DndContext>
          {focusMsg && <p role="status" className="rounded-md bg-caution-bg px-3 py-2 text-sm text-caution-fg">{focusMsg}</p>}
          <details className="group text-xs text-text-subtle">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md px-1 py-0.5 hover:text-text"><CircleHelp className="size-3.5" aria-hidden />Как читать доску</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Звезда в «В работе» — фокус (до {FOCUS_LIMIT}); остальное в работе — без фокуса и не считается перегрузом.</li>
              <li>Перетаскивание — за ручку мышью или с клавиатуры (фокус на ручке, пробел, стрелки, пробел). На телефоне — меню «⋯» → «Статус».</li>
              <li>«⋯» на карточке: открыть, связи, статус, приоритет, удалить (или клавиша Delete на карточке; удаление можно отменить в уведомлении).</li>
              <li>Связи: у каждой цели/предшественника свой цвет; ⇢ пунктир — ждёт предшественника, ●—● — части одного задания. Связи с готовыми делами скрыты — кнопка «показать с готовыми».</li>
              <li>Картинки: перетащи файл на карточку или открой дело и вставь скриншот Ctrl+V — первая картинка станет обложкой.</li>
            </ul>
          </details>
        </>
      )}
      {open && <TaskDrawer task={tasks.find((t) => t.id === open.id) ?? open} all={tasks} categories={categories} today={today} onClose={() => setOpen(null)} />}
      {linkFor && <LinkEditor task={tasks.find((t) => t.id === linkFor.id) ?? linkFor} all={tasks} onClose={() => { setLinkFor(null); setTick((n) => n + 1); }} />}
      {quickAdd && <QuickAdd onClose={() => setQuickAdd(false)} categories={categories} today={today} defaultCategoryId={cat ?? undefined} />}
    </div>
  );
}

function Column({ id, title, hint, count, highlight, warn, className, children, footer }: { id: TaskStatus; title: string; hint: string; count: number; highlight: boolean; warn: boolean; className?: string; children: React.ReactNode; footer: React.ReactNode }) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <section ref={setNodeRef} data-drop={highlight || undefined} aria-labelledby={`col-${id}`} className={cx("surface flex min-h-64 flex-col gap-2 overflow-hidden p-0 transition-colors", warn && "border-caution-fg/50", className)}>
      <div className={cx("board-column-heading", COL_TONE[id])}>
        <h2 id={`col-${id}`} className="font-display text-sm font-semibold"><span className="mr-1.5 inline-block size-2 rounded-full bg-current align-middle" aria-hidden />{title} <span className="ml-1 text-xs font-normal tnum opacity-70">{count}</span></h2>
        <span className={cx("text-[11px]", warn ? "text-caution-fg" : "opacity-70")}>{highlight ? "Отпусти здесь" : hint}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2 px-2.5 pb-2.5">
        <div className="flex flex-1 flex-col gap-2">{children}</div>
        {footer}
      </div>
    </section>
  );
}

function BoardCard({ task, all, category, today, cover, onOpen, onLink, onMove, onFocus, focusFull, blocked, links, linkColor }: { task: Task; all: Task[]; category?: Category; today: string; cover?: Cover; onOpen: (t: Task) => void; onLink: (t: Task) => void; onMove: (t: Task, to: TaskStatus) => void; onFocus?: (t: Task) => void; focusFull?: boolean; blocked: Task[]; links: number; linkColor?: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const { over, handlers } = useFileDrop(task.id);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [point, setPoint] = useState<{ x: number; y: number }>();
  const progress = taskProgress(task, all);
  const done = task.status === "done";
  const onKey = (e: React.KeyboardEvent) => { if (e.key === "Delete") { e.preventDefault(); deleteTaskWithUndo(task); } };
  const pick = (fn: () => void) => () => { setMenu(null); fn(); };
  return (
    <article ref={setNodeRef} data-task-id={task.id} data-done={done || undefined} {...handlers} onContextMenu={e => {
      if (!e.currentTarget.contains(e.target as Node)) return;
      e.preventDefault();
      setPoint(e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : undefined);
      setMenu(trigger.current);
    }} onKeyDown={e => {
      if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
        e.preventDefault(); setPoint(undefined); setMenu(trigger.current);
      }
    }} style={{ ...taskBackground(task.color, task.colorMode), transform: CSS.Translate.toString(transform), transition }}
      className={cx("group/card relative flex items-start gap-1.5 rounded-md border border-border bg-surface-1 px-2 py-2 text-sm shadow-1", isDragging && "opacity-40", blocked.length > 0 && !done && "border-nebula-fg/40", task.focus && task.status === "doing" && "border-accent/70 shadow-glow", over && "border-accent bg-accent-soft")}>
      <button type="button" {...listeners} {...attributes} onKeyDown={(e) => { onKey(e); listeners?.onKeyDown?.(e); }} aria-label={`Перетащить «${task.title}»`} className="mt-0.5 shrink-0 cursor-grab touch-none text-text-subtle hover:text-text active:cursor-grabbing"><GripVertical className="size-4" /></button>
      <button type="button" onClick={() => onOpen(task)} onKeyDown={onKey} className="min-w-0 flex-1 text-left">
        {cover && <span className="relative mb-1.5 block overflow-hidden rounded-sm border border-border"><BlobImg blob={cover.blob} alt="" loading="lazy" className="h-24 w-full object-cover" />{cover.count > 1 && <span className="absolute bottom-1 right-1 rounded-sm bg-surface-2 px-1 text-[10px] font-medium tnum text-text">+{cover.count - 1}</span>}</span>}
        <span className={cx("block font-medium leading-snug", done && "text-text-muted line-through decoration-text-subtle")}><TaskColorMark mode={task.colorMode} color={task.color} />{task.title}</span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted">
          {task.kind === "goal" && <span className="rounded-sm bg-plasma-bg px-1 font-medium text-plasma-fg">цель</span>}
          {task.priority && <PriorityChip p={task.priority} />}
          {category && <Chip color={category.color}>{category.name}</Chip>}
          {task.due && <DeadlineBadge tone={deadlineTone(task.due.date, today, done)} label={deadlineLabel(task.due.date, today, done)} />}
          {task.rrule && <span aria-label="повтор">↻</span>}
          {blocked.length > 0 && !done && <span className="inline-flex items-center gap-0.5 rounded-sm bg-nebula-bg px-1 font-medium text-nebula-fg" title={`Ждёт: ${blocked.map((b) => b.title).join(", ")}`}><Lock className="size-3" aria-hidden />ждёт {blocked.length}</span>}
          <AttachmentBadge task={task} files={task.attachmentIds.length} />
        </span>
      </button>
      <span className="flex shrink-0 flex-col items-center gap-1">
        <span className="board-card-tools flex items-center">
          <Checkbox checked={done} label={done ? `Вернуть в работу: ${task.title}` : `Выполнить: ${task.title}`} onChange={() => onMove(task, done ? "todo" : "done")} />
          {onFocus && <button type="button" onClick={() => onFocus(task)} aria-pressed={!!task.focus} disabled={!task.focus && focusFull} aria-label={task.focus ? `Снять фокус: ${task.title}` : `В фокус: ${task.title}`} title={task.focus ? "В фокусе" : focusFull ? `Фокус — не больше ${FOCUS_LIMIT}` : "В фокус"} className={cx("rounded-md p-0.5", task.focus ? "text-accent-text" : "text-text-subtle hover:text-text disabled:opacity-40")}><Star className="size-3.5" fill={task.focus ? "currentColor" : "none"} /></button>}
          {links > 0 && <button type="button" onClick={() => onLink(task)} aria-label={`Связи «${task.title}»: ${links}`} title="Связи" style={linkColor ? { color: linkColor } : undefined} className="rounded-md p-0.5 text-text-muted hover:bg-surface-2 hover:text-text"><Link2 className="size-3.5" /><span className="ml-0.5 align-middle text-[10px] tnum">{links}</span></button>}
          <button ref={trigger} type="button" onClick={(e) => { setPoint(undefined); setMenu(menu ? null : e.currentTarget); }} aria-haspopup="menu" aria-expanded={!!menu} aria-label={`Действия: ${task.title}`} title="Действия" className="rounded-md p-0.5 text-text-subtle hover:bg-surface-2 hover:text-text aria-expanded:bg-surface-2 aria-expanded:text-text"><MoreHorizontal className="size-4" /></button>
        </span>
        {progress.total > 0 && <ProgressRing ratio={progress.ratio} size={30} stroke={3} label={`${task.title}: ${progress.done} из ${progress.total} подзадач`} />}
      </span>
      {menu && (
        <PopMenu anchor={menu} point={point} label={`Действия: ${task.title}`} onClose={() => setMenu(null)}>
          <MenuItem icon={<PanelRightOpen />} onSelect={pick(() => onOpen(task))}>Открыть</MenuItem>
          <MenuItem icon={<Link2 />} onSelect={pick(() => onLink(task))} hint={links ? String(links) : undefined}>Связи…</MenuItem>
          {task.status === "doing" && onFocus && <MenuItem icon={<Star />} disabled={!task.focus && focusFull} onSelect={pick(() => onFocus(task))}>{task.focus ? "Снять фокус" : "В фокус"}</MenuItem>}
          <MenuSep />
          <MenuChoice label="Статус" value={task.status} options={COLUMNS.map((c) => ({ value: c.id, label: c.title }))} onSelect={(v) => { setMenu(null); if (v) onMove(task, v); }} />
          <MenuChoice label="Приоритет (Эйзенхауэр)" value={task.priority} options={[...QUADRANTS.map((q) => ({ value: q.key, label: q.key, title: q.title, tone: PRIORITY_TONE[q.key] })), { value: null, label: "—", title: "без оценки", tone: "bg-surface-3 text-text" }]} onSelect={(v) => { setMenu(null); updateTask(task.id, { priority: v }); }} />
          <MenuSep />
          <MenuItem icon={<Trash2 />} danger hint="Del" onSelect={pick(() => deleteTaskWithUndo(task))}>Удалить</MenuItem>
        </PopMenu>
      )}
    </article>
  );
}
