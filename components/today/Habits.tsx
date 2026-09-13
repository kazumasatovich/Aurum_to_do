"use client";
import { Check } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import { toggleHabit } from "@/lib/db/actions";
import { useHabitChecks, useHabits } from "@/lib/db/hooks";
import { addISODays, mondayOf } from "@/lib/domain/dates";

const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

/** Трекер привычек из «Планера дел»: ✓ по дням недели, успех = ✓/7. */
export function Habits({ today }: { today: string }) {
  const habits = useHabits();
  const monday = mondayOf(today);
  const checks = useHabitChecks(monday, addISODays(monday, 6));
  if (habits.length === 0) return null;
  const has = new Set(checks.map((c) => c.id));
  return (
    <section aria-labelledby="habits-h" className="surface overflow-x-auto px-3.5 py-3" tabIndex={0}>
      <div className="mb-2 flex items-baseline justify-between">
        <h3 id="habits-h" className="font-display text-base font-semibold">Привычки · неделя</h3>
        <span className="text-xs text-text-subtle">маленькие шаги двигают большие цели</span>
      </div>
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
                <td className="py-1.5 pr-2">{h.name}</td>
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
    </section>
  );
}
