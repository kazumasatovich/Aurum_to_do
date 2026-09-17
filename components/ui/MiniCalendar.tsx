"use client";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import { addISODays, fmtDay, mondayOf } from "@/lib/domain/dates";

const shiftMonth = (ym: string, n: number) => { const [y, m] = ym.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
const DOW = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

/** Встроенный календарь-месяц: клик по дню — выбор; точки под днями — отметки (дедлайны, тренировки). Клавиатура: стрелки внутри сетки. */
export function MiniCalendar({ value, onChange, today, min, max, marks, compact }: { value?: string | null; onChange: (d: string | undefined) => void; today: string; min?: string; max?: string; marks?: Map<string, string>; compact?: boolean }) {
  const [month, setMonth] = useState((value ?? today).slice(0, 7));
  const first = `${month}-01`;
  const start = mondayOf(first);
  const cells = Array.from({ length: 42 }, (_, i) => addISODays(start, i));
  const title = (() => { const s = fmtDay(first, "LLLL yyyy"); return s[0].toUpperCase() + s.slice(1); })();
  return (
    <div className={cx("select-none", compact ? "w-64" : "w-full max-w-xs")} role="group" aria-label="Календарь">
      <div className="mb-1 flex items-center justify-between">
        <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Предыдущий месяц" className="rounded-md p-1 text-text-muted hover:bg-surface-2 hover:text-text"><ChevronLeft className="size-4" /></button>
        <span className="font-display text-sm font-semibold">{title}</span>
        <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Следующий месяц" className="rounded-md p-1 text-text-muted hover:bg-surface-2 hover:text-text"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-medium text-text-subtle">{DOW.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-0.5" role="grid">
        {cells.map((d) => {
          const inMonth = d.startsWith(month); const sel = d === value; const isToday = d === today;
          const disabled = (min && d < min) || (max && d > max);
          const mark = marks?.get(d);
          return (
            <button key={d} type="button" role="gridcell" aria-selected={sel} disabled={!!disabled} onClick={() => onChange(sel ? undefined : d)} aria-label={fmtDay(d, "d MMMM yyyy")}
              className={cx("relative grid h-8 place-items-center rounded-md text-xs tnum transition-colors", !inMonth && "text-text-subtle/60", disabled && "opacity-30", sel ? "bg-accent font-semibold text-accent-fg" : isToday ? "font-semibold text-accent-text ring-1 ring-accent/50" : "hover:bg-surface-2")}>
              {d.slice(8, 10).replace(/^0/, "")}
              {mark && !sel && <span className="absolute bottom-0.5 size-1 rounded-full" style={{ background: mark }} aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
