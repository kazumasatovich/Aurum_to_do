"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Archive, ArchiveRestore, Check, Pencil, Plus, Trash2 } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { createHabit, deleteHabit, moveHabit, toggleHabit, updateHabit } from "@/lib/db/actions";
import { useHabitChecks, useHabits, useTasks } from "@/lib/db/hooks";
import { addISODays, mondayOf } from "@/lib/domain/dates";

const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

/** Трекер привычек: ✓ по дням недели, успех = ✓/7. Карандаш — режим редактирования: название, «зачем», порядок, архив, удаление, новая. */
export function Habits({ today }: { today: string }) {
  const all = useHabits();
  const tasks = useTasks();
  const goals = tasks.filter((t) => !t.parentId && t.status !== "done").sort((a, b) => (a.kind === "goal" ? 0 : 1) - (b.kind === "goal" ? 0 : 1));
  const taskOf = (id?: string) => (id ? tasks.find((t) => t.id === id) : undefined);
  const monday = mondayOf(today);
  const checks = useHabitChecks(monday, addISODays(monday, 6));
  const [edit, setEdit] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [draft, setDraft] = useState("");
  const habits = all.filter((h) => !h.archived);
  const archived = all.filter((h) => h.archived);
  const has = new Set(checks.map((c) => c.id));
  const add = async () => { await createHabit(draft); setDraft(""); };
  return (
    <section aria-labelledby="habits-h" className="surface px-3.5 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 id="habits-h" className="font-display text-base font-semibold">Привычки · неделя</h3>
        <div className="flex items-center gap-2">
          {!edit && <span className="hidden text-xs text-text-subtle sm:inline">маленькие шаги двигают большие цели</span>}
          <Button size="sm" variant={edit ? "primary" : "ghost"} onClick={() => setEdit(!edit)} aria-pressed={edit} aria-label={edit ? "Готово" : "Изменить привычки"}>{edit ? <><Check className="size-4" /> Готово</> : <><Pencil className="size-4" /> Изменить</>}</Button>
        </div>
      </div>

      {edit ? (
        <div className="space-y-2">
          <ul className="space-y-1">
            {habits.map((h, i) => (
              <li key={h.id} className="flex flex-wrap items-center gap-2 rounded-md bg-surface-1 px-2 py-1.5 text-sm">
                <span className="flex shrink-0 flex-col">
                  <button type="button" onClick={() => moveHabit(h.id, -1)} disabled={i === 0} aria-label={`«${h.name}» выше`} className="text-text-subtle hover:text-text disabled:opacity-30"><ArrowUp className="size-3.5" /></button>
                  <button type="button" onClick={() => moveHabit(h.id, 1)} disabled={i === habits.length - 1} aria-label={`«${h.name}» ниже`} className="text-text-subtle hover:text-text disabled:opacity-30"><ArrowDown className="size-3.5" /></button>
                </span>
                <input defaultValue={h.name} aria-label={`Название привычки ${h.name}`} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== h.name) updateHabit(h.id, { name: v }); }} className="min-w-40 flex-1 rounded-md border border-border bg-surface-2 px-2 py-1 outline-none focus:border-accent" />
                <input defaultValue={h.why ?? ""} placeholder="зачем (необязательно)" aria-label={`Зачем: ${h.name}`} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (h.why ?? "")) updateHabit(h.id, { why: v || undefined }); }} className="min-w-40 flex-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-xs outline-none focus:border-accent" />
                <select value={h.taskId ?? ""} onChange={(e) => updateHabit(h.id, { taskId: e.target.value || undefined })} aria-label={`Цель для «${h.name}»`} title="К какой цели ведёт привычка" className="max-w-44 rounded-md border border-border bg-surface-2 px-2 py-1 text-xs outline-none focus:border-accent">
                  <option value="">— без цели —</option>
                  {goals.map((g) => <option key={g.id} value={g.id}>{g.kind === "goal" ? "◎ " : ""}{g.title}</option>)}
                </select>
                {h.linked && <span className="rounded-sm bg-comet-bg px-1 text-[10px] text-comet-fg" title="Отмечается сама при вводе транзакции">авто</span>}
                <button type="button" onClick={() => updateHabit(h.id, { archived: true })} aria-label={`В архив: ${h.name}`} title="В архив (отметки сохранятся)" className="text-text-subtle hover:text-text"><Archive className="size-4" /></button>
                <button type="button" onClick={() => confirm(`Удалить «${h.name}» вместе с отметками?`) && deleteHabit(h.id)} aria-label={`Удалить: ${h.name}`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-4" /></button>
              </li>
            ))}
          </ul>
          <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex gap-2">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Новая привычка: «Читать 20 минут»" aria-label="Новая привычка" className="flex-1 rounded-md border border-border bg-surface-1 px-2.5 py-1.5 text-sm outline-none focus:border-accent" />
            <Button type="submit" size="sm" variant="primary" disabled={!draft.trim()}><Plus className="size-4" /> Добавить</Button>
          </form>
          {archived.length > 0 && (
            <div className="text-xs">
              <button type="button" onClick={() => setShowArchived(!showArchived)} className="text-text-muted hover:text-text">{showArchived ? "Скрыть архив" : `Архив · ${archived.length}`}</button>
              {showArchived && <ul className="mt-1 space-y-1">{archived.map((h) => <li key={h.id} className="flex items-center gap-2 rounded-md bg-surface-1 px-2 py-1 text-text-muted"><span className="flex-1 line-through">{h.name}</span><button type="button" onClick={() => updateHabit(h.id, { archived: false })} aria-label={`Вернуть: ${h.name}`} className="hover:text-text"><ArchiveRestore className="size-3.5" /></button><button type="button" onClick={() => confirm(`Удалить «${h.name}» вместе с отметками?`) && deleteHabit(h.id)} aria-label={`Удалить: ${h.name}`} className="hover:text-danger-fg"><Trash2 className="size-3.5" /></button></li>)}</ul>}
            </div>
          )}
        </div>
      ) : habits.length === 0 ? (
        <p className="py-4 text-center text-sm text-text-muted">Привычек нет — нажми «Изменить» и добавь первую.</p>
      ) : (
        <div className="overflow-x-auto" tabIndex={0} aria-label="Таблица привычек (прокручивается)">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-xs text-text-muted">
                <th className="w-1/2 py-1 text-left font-medium">Привычка</th>
                {DAYS.map((d, i) => <th key={d} className={cx("py-1 text-center font-medium", addISODays(monday, i) === today && "text-accent-text")}>{d}</th>)}
                <th className="py-1 text-right font-medium">Успех</th>
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => {
                const n = DAYS.filter((_, i) => has.has(`${h.id}:${addISODays(monday, i)}`)).length;
                return (
                  <tr key={h.id} className="border-t border-border">
                    <td className="py-1.5 pr-2"><div>{h.name}</div>{(h.why || taskOf(h.taskId)) && <div className="text-[11px] text-text-subtle">{h.why}{h.why && taskOf(h.taskId) ? " · " : ""}{taskOf(h.taskId) && <span className="text-plasma-fg">→ {taskOf(h.taskId)!.title}</span>}</div>}</td>
                    {DAYS.map((_, i) => {
                      const date = addISODays(monday, i); const on = has.has(`${h.id}:${date}`);
                      return (
                        <td key={i} className="py-1 text-center">
                          <button type="button" aria-label={`${h.name}, ${DAYS[i]}${on ? ": отмечено" : ""}`} aria-pressed={on} onClick={() => toggleHabit(h.id, date)}
                            className={cx("grid size-6 place-items-center rounded-md border transition-colors", on ? "border-accent bg-accent text-accent-fg" : "border-border hover:border-accent")}>
                            {on && <Check className="size-3.5" aria-hidden />}
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-1.5 text-right tnum text-text-muted">{Math.round((n / 7) * 100)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
