"use client";
import { useMemo } from "react";
import { cx } from "@/components/ui/primitives";
import type { Category, Task } from "@/lib/db/types";
import { addISODays, fmtDay, mondayOf } from "@/lib/domain/dates";
import { taskProgress } from "@/lib/domain/tasks";

const WEEK_PX = 84;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** Таймлайн: цели и задачи с датами — полосы по неделям от старта до дедлайна, заливка = прогресс по подзадачам, маркер «сегодня». */
export function Timeline({ tasks, catMap, today, onOpen }: { tasks: Task[]; catMap: Map<string, Category>; today: string; onOpen: (t: Task) => void }) {
  const rows = useMemo(() => tasks.filter((t) => !t.parentId && (t.due || t.start)).map((t) => {
    const end = t.due?.date ?? t.start!;
    const start = t.periodStart ?? t.start ?? (t.createdAt ? t.createdAt.slice(0, 10) : end);
    return { t, start: start <= end ? start : end, end };
  }).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end)), [tasks]);
  const from = mondayOf(rows.length ? [today, ...rows.map((r) => r.start)].sort()[0] : today);
  const toRaw = rows.length ? [today, ...rows.map((r) => r.end)].sort().at(-1)! : today;
  const weeks = Math.max(6, Math.ceil((daysBetween(from, toRaw) + 7) / 7) + 1);
  const width = weeks * WEEK_PX;
  const x = (d: string) => (daysBetween(from, d) / 7) * WEEK_PX;
  const months: { label: string; x: number }[] = [];
  for (let i = 0; i < weeks; i++) { const d = addISODays(from, i * 7); if (i === 0 || d.slice(8, 10) <= "07") months.push({ label: fmtDay(d, "LLL"), x: i * WEEK_PX }); }
  if (rows.length === 0) return <p className="rounded-lg border border-dashed border-border-strong px-6 py-10 text-center text-sm text-text-muted">Дай задачам даты начала и дедлайны — появится лента.</p>;
  return (
    <div className="surface overflow-x-auto" tabIndex={0} aria-label="Таймлайн (прокручивается)">
      <div className="relative" style={{ width: width + 240 }}>
        <div className="sticky left-0 z-10 float-left w-60 border-r border-border bg-surface-1">
          <div className="h-10 border-b border-border px-3 py-2 caps text-text-muted">Дело</div>
          {rows.map(({ t }) => (
            <button key={t.id} type="button" onClick={() => onOpen(t)} className="flex h-11 w-full items-center gap-2 border-b border-border/60 px-3 text-left text-sm hover:bg-surface-2">
              <span className="size-2 shrink-0 rounded-full" style={{ background: t.categoryId && catMap.get(t.categoryId) ? `var(--color-cat-${catMap.get(t.categoryId)!.color}-fill)` : "var(--color-text-subtle)" }} aria-hidden />
              <span className={cx("min-w-0 flex-1 truncate", t.status === "done" && "text-text-subtle line-through")}>{t.title}</span>
              {t.kind === "goal" && <span className="rounded-sm bg-nebula-bg px-1 text-[10px] font-medium text-nebula-fg">цель</span>}
            </button>
          ))}
        </div>
        <div className="relative ml-60" style={{ width }}>
          <div className="relative h-10 border-b border-border">
            {months.map((m) => <span key={m.x} className="absolute top-1 text-xs font-medium text-text-muted" style={{ left: m.x + 4 }}>{m.label}</span>)}
            {Array.from({ length: weeks }, (_, i) => <span key={i} className="absolute bottom-1 text-[10px] tnum text-text-subtle" style={{ left: i * WEEK_PX + 4 }}>{fmtDay(addISODays(from, i * 7), "d.MM")}</span>)}
          </div>
          <div className="relative">
            {Array.from({ length: weeks }, (_, i) => <div key={i} className="absolute inset-y-0 border-l border-border/50" style={{ left: i * WEEK_PX }} aria-hidden />)}
            <div className="absolute inset-y-0 z-10 w-px bg-accent" style={{ left: x(today) }} aria-hidden><span className="absolute -top-1 -translate-x-1/2 rounded-pill bg-accent px-1 text-[10px] font-medium text-accent-fg">сегодня</span></div>
            {rows.map(({ t, start, end }) => {
              const p = taskProgress(t, tasks);
              const left = x(start), w = Math.max(10, x(addISODays(end, 1)) - left);
              const overdue = t.status !== "done" && end < today;
              return (
                <div key={t.id} className="relative h-11 border-b border-border/60">
                  <button type="button" onClick={() => onOpen(t)} aria-label={`${t.title}: ${fmtDay(start, "d MMM")} — ${fmtDay(end, "d MMM")}, ${Math.round(p.ratio * 100)}%`}
                    className={cx("absolute top-2.5 h-6 overflow-hidden rounded-pill border text-left text-[11px] leading-6", t.status === "done" ? "border-border bg-surface-3 text-text-subtle" : overdue ? "border-danger-fg/50 bg-danger-bg text-danger-fg" : t.kind === "goal" ? "border-nebula-fg/50 bg-nebula-bg text-nebula-fg" : "border-accent/50 bg-accent-soft text-text")}
                    style={{ left, width: w }}>
                    <span className="absolute inset-y-0 left-0 bg-current/20" style={{ width: `${Math.round(p.ratio * 100)}%` }} aria-hidden />
                    <span className="relative truncate px-2">{w > 60 ? `${Math.round(p.ratio * 100)} %` : ""}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
