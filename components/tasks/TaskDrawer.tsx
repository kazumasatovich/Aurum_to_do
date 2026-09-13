"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Plus, Trash2, X } from "lucide-react";
import { Button, Checkbox, ProgressRing, cx } from "@/components/ui/primitives";
import { Attachments } from "@/components/tasks/Attachments";
import { CategoryPicker } from "@/components/tasks/CategoryPicker";
import { createTask, softDeleteTask, toggleTaskDone, updateTask } from "@/lib/db/actions";
import type { Category, Task, TaskStatus } from "@/lib/db/types";
import { taskProgress } from "@/lib/domain/tasks";
import { isoMinutes, minutesToIso } from "@/components/calendar/dnd";

const STATUS: { v: TaskStatus; l: string }[] = [{ v: "todo", l: "Не начато" }, { v: "doing", l: "В работе" }, { v: "done", l: "Готово" }, { v: "deferred", l: "Отложено" }];

/** Панель задачи (glass): статус, категория, приоритет, дедлайн, подзадачи — прогресс пересчитывается сам. */
export function TaskDrawer({ task, all, categories, today, onClose }: { task: Task; all: Task[]; categories: Category[]; today: string; onClose: () => void }) {
  const reduce = useReducedMotion();
  const [newSub, setNewSub] = useState("");
  const kids = all.filter((t) => t.parentId === task.id && !t.deletedAt).sort((a, b) => a.order - b.order);
  const progress = taskProgress(task, all);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const addSub = async () => { if (!newSub.trim()) return; await createTask({ title: newSub.trim(), parentId: task.id, categoryId: task.categoryId }); setNewSub(""); };
  return (
    <div className="fixed inset-0 z-[var(--z-dialog)] flex justify-end bg-bg-0/50" onClick={onClose} role="presentation">
      <motion.aside initial={reduce ? false : { x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={task.title}
        className="glass m-3 flex w-full max-w-md flex-col gap-4 overflow-y-auto p-5">
        <div className="relative flex items-start gap-3">
          <ProgressRing ratio={progress.ratio} size={48} />
          <div className="min-w-0 flex-1">
            <input defaultValue={task.title} onBlur={(e) => e.target.value.trim() && e.target.value !== task.title && updateTask(task.id, { title: e.target.value.trim() })} aria-label="Название" className="w-full bg-transparent font-display text-xl font-semibold outline-none focus:border-b focus:border-accent" />
            <p className="text-xs text-text-muted">{task.kind === "goal" ? "Долгосрочная цель" : "Задача"} · {progress.total ? `${progress.done} из ${progress.total} подзадач` : "без подзадач"}</p>
          </div>
          <button onClick={onClose} aria-label="Закрыть" className="rounded-md p-1 text-text-muted hover:bg-surface-2 hover:text-text"><X className="size-4" /></button>
        </div>
        <div className="relative grid grid-cols-2 gap-3 text-sm">
          <label className="flex flex-col gap-1 text-xs text-text-muted">Статус
            <select value={task.status} onChange={(e) => updateTask(task.id, { status: e.target.value as TaskStatus, completedAt: e.target.value === "done" ? new Date().toISOString() : undefined })} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text">
              {STATUS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Приоритет (Эйзенхауэр)
            <select value={task.priority ?? ""} onChange={(e) => updateTask(task.id, { priority: (e.target.value || null) as Task["priority"] })} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text">
              <option value="">—</option><option value="A">A · Срочно и важно</option><option value="B">B · Важно, не срочно</option><option value="C">C · Срочно, не важно</option><option value="D">D · Не срочно, не важно</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Дедлайн
            <input type="date" value={task.due?.date ?? ""} min={today} onChange={(e) => updateTask(task.id, { due: e.target.value ? { date: e.target.value } : undefined })} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text tnum" />
          </label>
        </div>
        <fieldset className="relative grid grid-cols-3 gap-2 text-xs text-text-muted">
          <legend className="mb-1">Запланировать в календаре</legend>
          <label className="flex flex-col gap-1">Дата
            <input type="date" value={task.slot?.start.slice(0, 10) ?? ""} onChange={(e) => { const d = e.target.value; if (!d) return updateTask(task.id, { slot: undefined }); const st = task.slot?.start.slice(11, 16) ?? "18:00"; const dur = task.slot ? isoMinutes(task.slot.end) - isoMinutes(task.slot.start) : 60; updateTask(task.id, { slot: { start: `${d}T${st}:00+03:00`, end: minutesToIso(d, isoMinutes(`${d}T${st}`) + dur) } }); }} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text tnum" />
          </label>
          <label className="flex flex-col gap-1">Начало
            <input type="time" step={900} disabled={!task.slot} value={task.slot?.start.slice(11, 16) ?? ""} onChange={(e) => { if (!task.slot || !e.target.value) return; const d = task.slot.start.slice(0, 10); const dur = isoMinutes(task.slot.end) - isoMinutes(task.slot.start); const st = isoMinutes(`${d}T${e.target.value}`); updateTask(task.id, { slot: { start: minutesToIso(d, st), end: minutesToIso(d, st + dur) } }); }} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text tnum disabled:opacity-50" />
          </label>
          <label className="flex flex-col gap-1">Длительность
            <select disabled={!task.slot} value={task.slot ? isoMinutes(task.slot.end) - isoMinutes(task.slot.start) : 60} onChange={(e) => { if (!task.slot) return; const d = task.slot.start.slice(0, 10); const st = isoMinutes(task.slot.start); updateTask(task.id, { slot: { start: task.slot.start, end: minutesToIso(d, st + Number(e.target.value)) } }); }} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text disabled:opacity-50">
              {[30, 45, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{m < 60 ? `${m} мин` : `${m / 60} ч`}</option>)}
            </select>
          </label>
        </fieldset>
        <div className="relative flex flex-col gap-1 text-xs text-text-muted">Сфера / категория
          <CategoryPicker categories={categories} value={task.categoryId} onChange={(id) => updateTask(task.id, { categoryId: id })} />
        </div>
        <label className="relative flex flex-col gap-1 text-xs text-text-muted">Заметки
          <textarea defaultValue={task.notes ?? ""} rows={2} onBlur={(e) => e.target.value !== (task.notes ?? "") && updateTask(task.id, { notes: e.target.value })} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text" />
        </label>
        <section className="relative space-y-2">
          <h3 className="font-display text-base font-semibold">Подзадачи · чек-лист</h3>
          {kids.map((k) => (
            <div key={k.id} className="flex items-center gap-2 rounded-md bg-surface-1 px-2.5 py-2 text-sm">
              <Checkbox checked={k.status === "done"} onChange={() => toggleTaskDone(k.id)} label={k.title} />
              <span className={cx("flex-1", k.status === "done" && "text-text-subtle line-through")}>{k.title}</span>
              {k.due && <span className="text-xs tnum text-text-muted">{k.due.date.slice(8, 10)}.{k.due.date.slice(5, 7)}</span>}
              <button onClick={() => softDeleteTask(k.id)} aria-label={`Удалить «${k.title}»`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button>
            </div>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); addSub(); }} className="flex gap-2">
            <input value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder="Новая подзадача" aria-label="Новая подзадача" className="flex-1 rounded-md border border-border bg-surface-1 px-2.5 py-1.5 text-sm outline-none focus:border-accent" />
            <Button type="submit" size="sm" variant="primary" disabled={!newSub.trim()}><Plus className="size-4" /></Button>
          </form>
        </section>
        <Attachments task={task} />
        <div className="relative mt-auto flex justify-between pt-2">
          <Button variant="danger" size="sm" onClick={() => { softDeleteTask(task.id); onClose(); }}><Trash2 className="size-4" /> Удалить</Button>
          <Button variant="primary" size="sm" onClick={onClose}>Готово</Button>
        </div>
      </motion.aside>
    </div>
  );
}
