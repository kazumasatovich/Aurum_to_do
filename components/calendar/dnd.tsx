"use client";
// dnd задач на слоты календаря (dnd-kit). Клавиатурный путь — поля «Запланировать» в панели задачи.
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { useState, type CSSProperties, type ReactNode } from "react";
import { GripVertical } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import { updateTask } from "@/lib/db/actions";
import { fmtDay } from "@/lib/domain/dates";
import { toast } from "@/lib/reminders/toast";
import type { Task } from "@/lib/db/types";

export const SLOT_MINUTES = 15;
let lastDragEnd = 0;
/** true, если только что завершилось перетаскивание — клик после drop игнорируем */
export const justDragged = () => Date.now() - lastDragEnd < 250;
export const DEFAULT_DURATION = 60;

export function minutesToIso(date: string, minutes: number) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return `${date}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+03:00`;
}
export const isoMinutes = (iso: string) => { const [h, m] = iso.slice(11, 16).split(":").map(Number); return h * 60 + m; };

export function CalendarDnd({ children, dayStart, hourHeight, tasks, onScheduled }: { children: ReactNode; dayStart: number; hourHeight: number; tasks: Task[]; onScheduled?: (t: Task) => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = tasks.find((t) => t.id === activeId);
  const onDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    lastDragEnd = Date.now();
    const over = e.over; const rect = e.active.rect.current.translated;
    if (!over || !rect) return;
    const date = String(over.id).replace("day:", "");
    const y = rect.top - over.rect.top;
    const raw = dayStart + (y / hourHeight) * 60;
    const start = Math.max(dayStart, Math.round(raw / SLOT_MINUTES) * SLOT_MINUTES);
    const task = tasks.find((t) => t.id === e.active.id);
    if (!task) return;
    const duration = task.slot ? isoMinutes(task.slot.end) - isoMinutes(task.slot.start) : DEFAULT_DURATION;
    const slot = { start: minutesToIso(date, start), end: minutesToIso(date, start + duration) };
    try {
      await updateTask(task.id, { slot });
      toast({ title: `Запланировано на ${fmtDay(date, "d MMM")}, ${slot.start.slice(11, 16)}`, body: task.title, tone: "ok" }, 3200);
      onScheduled?.(task);
    } catch {
      toast({ title: "Не удалось запланировать задачу", body: "Попробуй ещё раз или задай время в карточке.", tone: "warn" });
    }
  };
  return (
    <DndContext sensors={sensors} onDragStart={(e) => setActiveId(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
      {children}
      <DragOverlay dropAnimation={null}>{active ? <div className="rounded-md border border-accent bg-accent-soft px-2 py-1 text-xs font-medium shadow-3">{active.title}</div> : null}</DragOverlay>
    </DndContext>
  );
}

export function DroppableDay({ date, children, className }: { date: string; children: ReactNode; className?: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${date}` });
  return <div ref={setNodeRef} className={cx(className, isOver && "bg-accent-soft/60")}>{children}</div>;
}

export function DraggableTask({ task, children, className, handle, style }: { task: Task; children: ReactNode; className?: string; handle?: boolean; style?: CSSProperties }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  return (
    <div ref={setNodeRef} style={style} {...(handle ? {} : { ...listeners, ...attributes })} className={cx(className, isDragging && "opacity-40")} aria-roledescription="перетаскиваемая задача">
      {handle && <button type="button" {...listeners} {...attributes} aria-label={`Перетащить «${task.title}»`} className="cursor-grab touch-none text-text-subtle hover:text-text active:cursor-grabbing"><GripVertical className="size-4" /></button>}
      {children}
    </div>
  );
}
