import { taskBackground, TaskColorMark } from "@/components/tasks/TaskColor";
import { useState } from "react";
import { Button } from "@/components/ui/primitives";
import { deleteSelectedTasks, moveSelectedTasks, restoreSelectedTasks } from "@/lib/db/actions";
import type { Task, TaskStatus } from "@/lib/db/types";
import { firstPlannedDay } from "@/lib/domain/task-calendar";
import { fmtDay } from "@/lib/domain/dates";
import { toast } from "@/lib/reminders/toast";

export function useTaskSelection() {
  const [ids, setIds] = useState<string[] | null>(null);
  const toggle = (id: string) => setIds((old) =>
    old?.includes(id) ? old.filter((x) => x !== id) : [...(old ?? []), id]);
  return { ids, setIds, toggle };
}

export function SelectTask({ task, selection }: { task: Task; selection: ReturnType<typeof useTaskSelection> }) {
  const checked = selection.ids?.includes(task.id) ?? false;
  return (
    <label style={taskBackground(task.color, task.colorMode)} className={`flex cursor-pointer items-center gap-3 rounded-md border p-2 text-sm ${checked ? "border-accent bg-accent-soft" : "border-border bg-surface-1"}`}>
      <input type="checkbox" checked={checked} onChange={() => selection.toggle(task.id)} className="size-4 shrink-0 accent-accent" />
      <span className="min-w-0 break-words"><TaskColorMark mode={task.colorMode} color={task.color} />{task.title}</span>
      {task.due && <span className="ml-auto shrink-0 text-xs text-text-muted">{fmtDay(task.due.date, "d MMM")}</span>}
    </label>
  );
}

export function TaskSelectionBar({ tasks, selection }: { tasks: Task[]; selection: ReturnType<typeof useTaskSelection> }) {
  const [action, setAction] = useState<"date" | "column" | null>(null);
  const [date, setDate] = useState("");
  const [status, setStatus] = useState<TaskStatus>("doing");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { ids, setIds } = selection;
  const selected = tasks.filter((t) => ids?.includes(t.id));
  const first = selected.map(firstPlannedDay).filter((d): d is string => !!d).sort()[0];

  async function apply(operation: "delete" | "date" | "column") {
    if (busy || !selected.length || (operation === "date" && !date)) return;
    setBusy(true);
    setError("");
    try {
      const keys = selected.map((t) => t.id);
      if (operation === "delete") {
        const { stamp, deleted, count } = await deleteSelectedTasks(keys);
        toast({ title: `Удалено задач: ${count}`, action: { label: "Вернуть", run: () => {
          restoreSelectedTasks(deleted, stamp).catch(() => toast({ title: "Не удалось вернуть задачи", tone: "warn" }));
        } } });
      } else {
        const count = await moveSelectedTasks(keys, operation === "date" ? { date } : { status });
        toast({ title: `Перенесено задач: ${count}`, tone: "ok" });
      }
      setIds(null);
    } catch {
      setError("Не удалось сохранить изменения. Попробуй ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  if (ids === null) return <Button size="sm" disabled={!tasks.length} onClick={() => {
    setAction(null); setError(""); setDate(""); setIds([]);
  }}>Выбрать задачи</Button>;

  return (
    <fieldset disabled={busy} className="space-y-2 rounded-md border border-border bg-surface-1 p-2 text-xs">
      <legend className="px-1 font-medium" aria-live="polite">Выбрано задач: {selected.length}</legend>
      <div className="flex flex-wrap gap-1">
        <Button size="sm" onClick={() => setIds(selected.length === tasks.length ? [] : tasks.map((t) => t.id))}>{selected.length && selected.length === tasks.length ? "Снять выбор" : "Выбрать все"}</Button>
        <Button size="sm" onClick={() => setIds(null)}>Отмена</Button>
      </div>
      <div className="flex flex-wrap gap-1">
        <Button size="sm" disabled={!selected.length} aria-pressed={action === "date"} onClick={() => setAction("date")}>На дату</Button>
        <Button size="sm" disabled={!selected.length} aria-pressed={action === "column"} onClick={() => setAction("column")}>В колонку</Button>
        <Button size="sm" disabled={!selected.length} onClick={() => apply("delete")}>Удалить</Button>
      </div>
      {action === "date" && <label className="flex flex-wrap items-center gap-2">Начало группы
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded border border-border bg-surface-2 p-1" />
        <span className="text-text-muted">{first ? `Первая дата сейчас — ${fmtDay(first, "d MMM yyyy")}. Интервалы между задачами сохранятся.` : "Задачи получат выбранную дату."}</span>
      </label>}
      {action === "column" && <label className="flex items-center gap-2">Колонка
        <select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)} className="rounded border border-border bg-surface-2 p-1">
          <option value="todo">Не начато</option><option value="doing">В работе</option>
          <option value="deferred">Отложено</option><option value="done">Готово</option>
        </select>
      </label>}
      {action && <Button size="sm" variant="primary" disabled={!selected.length || (action === "date" && !date)} onClick={() => apply(action)}>Перенести</Button>}
      {error && <p role="alert" className="text-danger-fg">{error}</p>}
    </fieldset>
  );
}
