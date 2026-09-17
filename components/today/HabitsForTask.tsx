"use client";
import { Check } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import { toggleHabit } from "@/lib/db/actions";
import { useHabitChecks, useHabits } from "@/lib/db/hooks";
import { addISODays, mondayOf } from "@/lib/domain/dates";

const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

/** Привычки, привязанные к цели: неделя ✓ прямо в карточке цели («Прочитать „Чёрный лебедь“» ← «Чтение 20 страниц»). */
export function HabitsForTask({ taskId, today }: { taskId: string; today: string }) {
  const habits = useHabits().filter((h) => h.taskId === taskId && !h.archived);
  const monday = mondayOf(today);
  const checks = useHabitChecks(monday, addISODays(monday, 6));
  if (habits.length === 0) return null;
  const has = new Set(checks.map((c) => c.id));
  return (
    <section className="relative space-y-2" aria-labelledby="task-habits-h">
      <h3 id="task-habits-h" className="caps text-text-muted">Привычки к этой цели</h3>
      {habits.map((h) => {
        const n = DAYS.filter((_, i) => has.has(`${h.id}:${addISODays(monday, i)}`)).length;
        return (
          <div key={h.id} className="flex flex-wrap items-center gap-2 rounded-md bg-surface-1 px-2.5 py-1.5 text-sm">
            <span className="min-w-0 flex-1 truncate">{h.name}{h.why && <span className="text-xs text-text-subtle"> · {h.why}</span>}</span>
            <span className="flex gap-1">{DAYS.map((d, i) => { const date = addISODays(monday, i); const on = has.has(`${h.id}:${date}`); return <button key={d} type="button" aria-label={`${h.name}, ${d}${on ? ": отмечено" : ""}`} aria-pressed={on} onClick={() => toggleHabit(h.id, date)} className={cx("grid size-6 place-items-center rounded-md border text-[10px]", on ? "border-accent bg-accent text-accent-fg" : date === today ? "border-accent/60 text-text-muted" : "border-border text-text-subtle hover:border-accent")}>{on ? <Check className="size-3" aria-hidden /> : d[0]}</button>; })}</span>
            <span className="text-xs tnum text-text-muted">{n}/7</span>
          </div>
        );
      })}
    </section>
  );
}
