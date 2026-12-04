"use client";
import { taskBackground, TaskColorMark } from "@/components/tasks/TaskColor";
import { useMemo, useState, type ReactNode } from "react";
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { GripVertical, Sparkles } from "lucide-react";
import { Button, Chip, DeadlineBadge, cx } from "@/components/ui/primitives";
import { updateTask } from "@/lib/db/actions";
import type { Category, Task } from "@/lib/db/types";
import { QUADRANTS, QUADRANT_LABEL, matrixBuckets, suggestQuadrant, type Quadrant } from "@/lib/domain/eisenhower";
import { deadlineLabel, deadlineTone } from "@/lib/domain/tasks";
import { toast } from "@/lib/reminders/toast";

/** Цвета квадрантов — те же, что у чипа приоритета на карточках и в «Новом деле». */
export const PRIORITY_TONE: Record<Quadrant, string> = { A: "bg-danger-bg text-danger-fg", B: "bg-ok-bg text-ok-fg", C: "bg-caution-bg text-caution-fg", D: "bg-surface-3 text-text-muted" };
export function PriorityChip({ p, className }: { p: Quadrant; className?: string }) {
  return <span title={QUADRANT_LABEL[p]} aria-label={`Приоритет ${QUADRANT_LABEL[p]}`} className={cx("rounded-sm px-1 text-[10px] font-semibold", PRIORITY_TONE[p], className)}>{p}</span>;
}

type Zone = Quadrant | "none";
const STATUS_NOTE: Partial<Record<Task["status"], string>> = { doing: "в работе", deferred: "отложено" };

/** Матрица Эйзенхауэра над делами доски: перетаскивание между квадрантами и буквы A–D меняют приоритет,
    «Без оценки» — лоток для разбора, подсказка срочности — когда дедлайн разошёлся с выбранным квадрантом. */
export function EisenhowerMatrix({ tasks, catMap, today, onOpen }: { tasks: Task[]; catMap: Map<string, Category>; today: string; onOpen: (t: Task) => void }) {
  const buckets = useMemo(() => matrixBuckets(tasks), [tasks]);
  const suggestions = useMemo(() => {
    const m = new Map<string, { to: Quadrant; reason: string }>();
    for (const t of tasks) { const s = suggestQuadrant(t, today); if (s) m.set(t.id, s); }
    return m;
  }, [tasks, today]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const active = activeId ? tasks.find((t) => t.id === activeId) : undefined;
  const setPriority = (t: Task, z: Zone) => { const p = z === "none" ? null : z; if (t.priority !== p) updateTask(t.id, { priority: p }); };
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const t = tasks.find((x) => x.id === String(e.active.id));
    if (t && e.over) setPriority(t, String(e.over.id) as Zone);
  };
  const applyAll = async () => {
    for (const [id, s] of suggestions) await updateTask(id, { priority: s.to });
    toast({ title: `Квадранты обновлены: ${suggestions.size}`, body: "по срокам дедлайнов", tone: "ok" }, 4000);
  };
  const open = tasks.filter((t) => t.status !== "done").length;
  const card = (t: Task, tray = false) => <MatrixCard key={t.id} task={t} category={t.categoryId ? catMap.get(t.categoryId) : undefined} today={today} tray={tray} suggestion={suggestions.get(t.id)} onOpen={onOpen} onPriority={(z) => setPriority(t, z)} />;

  if (open === 0) return <p className="surface px-4 py-10 text-center text-sm text-text-muted">Открытых дел нет — матрице нечего раскладывать.</p>;

  return (
    <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={(e) => setActiveId(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
      <div className="space-y-3">
        <div className="surface flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 text-xs text-text-muted">
          {QUADRANTS.map((q) => <span key={q.key} className="inline-flex items-center gap-1"><PriorityChip p={q.key} /><span className="tnum">{buckets[q.key].length}</span></span>)}
          <span className="tnum">без оценки {buckets.none.length}</span>
          {suggestions.size > 0 && <Button size="sm" className="ml-auto" onClick={applyAll} title="Срочность по дедлайнам разошлась с квадрантом"><Sparkles className="size-4" /> Сроки сдвинули {suggestions.size} — применить</Button>}
        </div>

        {buckets.none.length > 0 && (
          <Drop id="none" title="Без оценки" hint="перетащи в квадрант или нажми букву" tone="bg-surface-3 text-text" count={buckets.none.length}>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{buckets.none.map((t) => card(t, true))}</div>
          </Drop>
        )}

        <div className="grid gap-3 md:grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)]">
          <span className="hidden md:block" aria-hidden />
          <span className="caps hidden text-center text-text-muted md:block">Срочно</span>
          <span className="caps hidden text-center text-text-muted md:block">Не срочно</span>
          <span className="caps hidden self-center text-center text-text-muted [writing-mode:vertical-rl] md:block md:rotate-180">Важно</span>
          {QUADRANTS.slice(0, 2).map((q) => <Drop key={q.key} id={q.key} title={`${q.key} · ${q.title}`} hint={`${q.short} — ${q.hint}`} tone={PRIORITY_TONE[q.key]} count={buckets[q.key].length}>{buckets[q.key].map((t) => card(t))}</Drop>)}
          <span className="caps hidden self-center text-center text-text-muted [writing-mode:vertical-rl] md:block md:rotate-180">Не важно</span>
          {QUADRANTS.slice(2).map((q) => <Drop key={q.key} id={q.key} title={`${q.key} · ${q.title}`} hint={`${q.short} — ${q.hint}`} tone={PRIORITY_TONE[q.key]} count={buckets[q.key].length}>{buckets[q.key].map((t) => card(t))}</Drop>)}
        </div>
        <p className="text-xs text-text-subtle">Срочность — дедлайн в ближайшие 3 дня или фокус на сегодня; важность решаешь ты. Готовые дела в матрицу не попадают. Перетаскивай за ручку или нажимай буквы на карточке.</p>
      </div>
      <DragOverlay dropAnimation={null}>{active ? <div className="surface rotate-1 px-3 py-2 text-sm font-medium shadow-3">{active.title}</div> : null}</DragOverlay>
    </DndContext>
  );
}

function Drop({ id, title, hint, tone, count, children }: { id: Zone; title: string; hint: string; tone: string; count: number; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section ref={setNodeRef} aria-label={`${title}: ${count}`} className={cx("surface flex min-h-40 flex-col gap-2 p-3 transition-colors", isOver && "border-accent bg-accent-soft/40")}>
      <div className="flex items-center gap-2">
        <span className={cx("rounded-pill px-2 py-0.5 text-xs font-semibold", tone)}>{title}</span>
        <span className="ml-auto text-xs tnum text-text-muted">{count}</span>
      </div>
      <p className="text-[11px] text-text-subtle">{hint}</p>
      <div className="flex flex-1 flex-col gap-2">
        {children}
        {count === 0 && <p className="flex flex-1 items-center justify-center rounded-md border border-dashed border-border px-3 py-5 text-center text-xs text-text-subtle">Пусто — перетащи сюда</p>}
      </div>
    </section>
  );
}

function MatrixCard({ task, category, today, tray, suggestion, onOpen, onPriority }: { task: Task; category?: Category; today: string; tray: boolean; suggestion?: { to: Quadrant; reason: string }; onOpen: (t: Task) => void; onPriority: (z: Zone) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  const note = STATUS_NOTE[task.status];
  return (
    <article style={taskBackground(task.color, task.colorMode)} ref={setNodeRef} className={cx("group/m flex items-start gap-1.5 rounded-md border border-border bg-surface-1 px-2 py-2 text-sm shadow-1", isDragging && "opacity-40")}>
      <button type="button" {...listeners} {...attributes} aria-label={`Перетащить «${task.title}»`} className="mt-0.5 shrink-0 cursor-grab touch-none text-text-subtle hover:text-text active:cursor-grabbing"><GripVertical className="size-4" /></button>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onOpen(task)} className="block w-full text-left font-medium leading-snug hover:text-accent-text"><TaskColorMark mode={task.colorMode} color={task.color} />{task.title}</button>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted">
          {task.kind === "goal" && <span className="rounded-sm bg-plasma-bg px-1 font-medium text-plasma-fg">цель</span>}
          {category && <Chip color={category.color}>{category.name}</Chip>}
          {task.due && <DeadlineBadge tone={deadlineTone(task.due.date, today)} label={deadlineLabel(task.due.date, today)} />}
          {note && <span className="rounded-sm bg-surface-3 px-1">{note}</span>}
          {suggestion && <button type="button" onClick={() => onPriority(suggestion.to)} title={`Перенести в ${QUADRANT_LABEL[suggestion.to]}`} className="inline-flex items-center gap-1 rounded-sm bg-nebula-bg px-1 font-medium text-nebula-fg hover:underline"><Sparkles className="size-3" aria-hidden />{suggestion.reason} → {suggestion.to}?</button>}
        </div>
      </div>
      <div role="group" aria-label={`Квадрант «${task.title}»`} className={cx("flex shrink-0 gap-0.5", !tray && "opacity-0 focus-within:opacity-100 group-hover/m:opacity-100 [@media(hover:none)]:opacity-100")}>
        {QUADRANTS.map((q) => <button key={q.key} type="button" aria-pressed={task.priority === q.key} onClick={() => onPriority(q.key)} title={QUADRANT_LABEL[q.key]} className={cx("grid size-6 place-items-center rounded-md text-[11px] font-semibold", task.priority === q.key ? PRIORITY_TONE[q.key] : "text-text-subtle hover:bg-surface-2 hover:text-text")}>{q.key}</button>)}
      </div>
    </article>
  );
}
