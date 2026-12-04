"use client";
import { TaskColorPicker } from "@/components/tasks/TaskColor";
import { useEffect, useState } from "react";
import { Bell, Play, Plus, Star, Trash2, X } from "lucide-react";
import { Button, Checkbox, ProgressRing, cx } from "@/components/ui/primitives";
import { Attachments } from "@/components/tasks/Attachments";
import { HabitsForTask } from "@/components/today/HabitsForTask";
import { CategoryPicker } from "@/components/tasks/CategoryPicker";
import { FOCUS_LIMIT, createTask, setTaskFocus, setTaskStatus, toggleTaskDone, updateTask } from "@/lib/db/actions";
import { deleteTaskWithUndo } from "@/components/tasks/undo";
import type { Category, Task, TaskStatus } from "@/lib/db/types";
import { taskProgress } from "@/lib/domain/tasks";
import { RRULE_PRESETS, formatRRule, parseRRule, presetKey, describeRRule } from "@/lib/domain/recurrence";
import { REMINDER_PRESETS, fmtReminder } from "@/lib/reminders/presets";
import { notificationState, requestNotifications } from "@/lib/reminders/notify";
import { startFocus, useFocus } from "@/lib/focus/store";
import { isoMinutes, minutesToIso } from "@/components/calendar/dnd";

const STATUS: { v: TaskStatus; l: string }[] = [{ v: "todo", l: "Не начато" }, { v: "doing", l: "В работе" }, { v: "done", l: "Готово" }, { v: "deferred", l: "Отложено" }];

/** Панель задачи: статус, категория, приоритет, дедлайн, подзадачи — прогресс пересчитывается сам.
    mode="overlay" — шит поверх экрана (доска, календарь); mode="pane" — правая колонка трёхпанельного шелла. */
export function TaskDrawer({ task, all, categories, today, onClose, mode = "overlay" }: { task: Task; all: Task[]; categories: Category[]; today: string; onClose: () => void; mode?: "overlay" | "pane" }) {
  const [newSub, setNewSub] = useState("");
  const kids = all.filter((t) => t.parentId === task.id && !t.deletedAt).sort((a, b) => a.order - b.order);
  const progress = taskProgress(task, all);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const addSub = async () => { if (!newSub.trim()) return; await createTask({ title: newSub.trim(), parentId: task.id, categoryId: task.categoryId }); setNewSub(""); };
  const rule = parseRRule(task.rrule);
  const focus = useFocus();
  const [customAt, setCustomAt] = useState("");
  const [notif, setNotif] = useState(notificationState);
  const addReminder = async (at: string | null) => {
    if (!at || task.reminders.some((r) => r.at === at)) return;
    await updateTask(task.id, { reminders: [...task.reminders, { at, fired: false }].sort((a, b) => (a.at < b.at ? -1 : 1)) });
    if (notif === "default") setNotif(await requestNotifications());
  };
  const body = (
    <>
        <div className="relative flex items-start gap-3">
          <ProgressRing ratio={progress.ratio} size={48} />
          <div className="min-w-0 flex-1">
            <input defaultValue={task.title} onBlur={(e) => e.target.value.trim() && e.target.value !== task.title && updateTask(task.id, { title: e.target.value.trim() })} aria-label="Название" className="w-full bg-transparent font-display text-xl font-semibold outline-none focus:border-b focus:border-accent" />
            <p className="text-xs text-text-muted">{task.status === "doing" && <button type="button" onClick={() => setTaskFocus(task.id, !task.focus)} aria-pressed={!!task.focus} className={cx("mr-1.5 inline-flex items-center gap-1 rounded-sm px-1 align-middle", task.focus ? "bg-accent-soft text-accent-text" : "bg-surface-3 text-text-muted hover:text-text")} title={`Фокус на доске (до ${FOCUS_LIMIT})`}><Star className="size-3" fill={task.focus ? "currentColor" : "none"} />{task.focus ? "в фокусе" : "в фокус"}</button>}{task.kind === "goal" ? "Долгосрочная цель" : "Задача"} · {progress.total ? `${progress.done} из ${progress.total} подзадач` : "без подзадач"}</p>
          </div>
          <button onClick={onClose} aria-label="Закрыть" className="rounded-md p-1 text-text-muted hover:bg-surface-2 hover:text-text"><X className="size-4" /></button>
        </div>
        <div className="relative grid grid-cols-2 gap-3 text-sm">
          <label className="flex flex-col gap-1 text-xs text-text-muted">Статус
            <select value={task.status} onChange={(e) => setTaskStatus(task.id, e.target.value as TaskStatus)} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text">
              {STATUS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Приоритет (Эйзенхауэр)
            <select value={task.priority ?? ""} onChange={(e) => updateTask(task.id, { priority: (e.target.value || null) as Task["priority"] })} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text">
              <option value="">—</option><option value="A">A · Срочно и важно</option><option value="B">B · Важно, не срочно</option><option value="C">C · Срочно, не важно</option><option value="D">D · Не срочно, не важно</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Начало периода
            <input type="date" max={task.due?.date} value={task.periodStart ?? ""} onChange={(e) => {
              if (!e.currentTarget.validity.valid) return e.currentTarget.reportValidity();
              const start = e.target.value || undefined;
              updateTask(task.id, { periodStart: start, due: task.due ?? (start ? { date: start } : undefined) });
            }} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text tnum" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">{task.periodStart ? "Конец периода" : "Дедлайн"}
            <input type="date" value={task.due?.date ?? ""} min={task.periodStart} onChange={(e) => {
              if (!e.currentTarget.validity.valid) return e.currentTarget.reportValidity();
              updateTask(task.id, { periodStart: e.target.value ? task.periodStart : undefined, due: e.target.value ? { date: e.target.value, time: task.due?.time } : undefined });
            }} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text tnum" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Время
            <input type="time" step={300} disabled={!task.due} value={task.due?.time ?? ""} onChange={(e) => task.due && updateTask(task.id, { due: { date: task.due.date, time: e.target.value || undefined } })} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text tnum disabled:opacity-50" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">Повтор
            <select value={presetKey(rule)} onChange={(e) => { const p = RRULE_PRESETS.find((x) => x.key === e.target.value); const r = p?.make(task.due?.date) ?? null; updateTask(task.id, { rrule: r ? formatRRule(r) : undefined, start: r ? task.start ?? task.due?.date ?? today : task.start }); }} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text">
              {RRULE_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              {presetKey(rule) === "custom" && <option value="custom">{describeRRule(rule)}</option>}
            </select>
          </label>
          <div className="col-span-2 flex flex-col gap-1 text-xs text-text-muted"><span className="flex items-center gap-1"><Bell className="size-3.5" /> Напоминания</span>
            {task.reminders.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {task.reminders.map((r) => (
                  <li key={r.at} className={cx("inline-flex items-center gap-1 rounded-pill border border-border px-2 py-0.5 tnum", r.fired ? "text-text-subtle line-through" : "bg-surface-1 text-text")}>
                    {fmtReminder(r.at)}
                    <button type="button" onClick={() => updateTask(task.id, { reminders: task.reminders.filter((x) => x.at !== r.at) })} aria-label={`Убрать напоминание ${fmtReminder(r.at)}`} className="text-text-subtle hover:text-danger-fg"><X className="size-3" /></button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_PRESETS.map((p) => { const at = p.at(task); return <button key={p.key} type="button" disabled={!at} onClick={() => addReminder(at)} className="rounded-pill border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text-muted hover:border-accent hover:text-text disabled:opacity-40">{p.label}</button>; })}
              <span className="inline-flex items-center gap-1">
                <input type="datetime-local" value={customAt} onChange={(e) => setCustomAt(e.target.value)} aria-label="Своё время напоминания" className="rounded-md border border-border bg-surface-1 px-1.5 py-0.5 text-[11px] text-text tnum" />
                <button type="button" disabled={!customAt} onClick={() => { addReminder(`${customAt}:00+03:00`); setCustomAt(""); }} className="rounded-pill border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text-muted hover:border-accent hover:text-text disabled:opacity-40">Добавить</button>
              </span>
            </div>
            {notif === "denied" && <p className="text-[11px] text-caution-fg">Системные уведомления запрещены в браузере — напоминания покажутся внутри приложения, пока оно открыто.</p>}
            {notif === "default" && task.reminders.length > 0 && <button type="button" onClick={async () => setNotif(await requestNotifications())} className="self-start text-[11px] font-medium text-accent-text underline underline-offset-2">Разрешить системные уведомления</button>}
          </div>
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
        <TaskColorPicker mode={task.colorMode} onModeChange={colorMode => void updateTask(task.id, { colorMode })} value={task.color} onChange={color => void updateTask(task.id, { color })} />
        <Attachments task={task} />
        <section className="relative space-y-2">
          <h3 className="font-display text-base font-semibold">Подзадачи · чек-лист</h3>
          {kids.map((k) => (
            <div key={k.id} className="flex items-center gap-2 rounded-md bg-surface-1 px-2.5 py-2 text-sm">
              <Checkbox checked={k.status === "done"} onChange={() => toggleTaskDone(k.id)} label={k.title} />
              <span className={cx("flex-1", k.status === "done" && "text-text-subtle line-through")}>{k.title}</span>
              <TaskColorPicker compact mode={k.colorMode} onModeChange={colorMode => void updateTask(k.id, { colorMode })} value={k.color} label={"Цвет подзадачи «" + k.title + "»"} onChange={color => void updateTask(k.id, { color })} />
              {k.due && <span className="text-xs tnum text-text-muted">{k.due.date.slice(8, 10)}.{k.due.date.slice(5, 7)}</span>}
              <button type="button" onClick={() => deleteTaskWithUndo(k)} aria-label={`Удалить «${k.title}»`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button>
            </div>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); addSub(); }} className="flex gap-2">
            <input value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder="Новая подзадача" aria-label="Новая подзадача" className="flex-1 rounded-md border border-border bg-surface-1 px-2.5 py-1.5 text-sm outline-none focus:border-accent" />
            <Button type="submit" size="sm" variant="primary" disabled={!newSub.trim()}><Plus className="size-4" /></Button>
          </form>
        </section>
        <HabitsForTask taskId={task.id} today={today} />
        <div className="relative mt-auto flex flex-wrap justify-between gap-2 pt-2">
          <Button variant="danger" size="sm" onClick={() => { deleteTaskWithUndo(task); onClose(); }}><Trash2 className="size-4" /> Удалить</Button>
          <Button size="sm" disabled={focus.status !== "idle"} onClick={() => { startFocus({ minutes: 25, taskId: task.id, taskTitle: task.title }); onClose(); }} title="Помидор 25 минут по этой задаче"><Play className="size-4" /> Фокус 25 мин</Button>
          <Button variant="primary" size="sm" onClick={onClose}>Готово</Button>
        </div>
    </>
  );
  if (mode === "pane") return <section aria-label={task.title} className="detail-arrive flex h-full flex-col gap-4 overflow-y-auto p-4 md:p-5">{body}</section>;
  return (
    <div className="fixed inset-0 z-[var(--z-dialog)] flex justify-end bg-bg-0/50" onClick={onClose} role="presentation">
      <aside onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={task.title} className="glass anim-drawer m-3 flex w-full max-w-md flex-col gap-4 overflow-y-auto p-5">{body}</aside>
    </div>
  );
}
