import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { addMonths, getDaysInMonth } from "date-fns";
import { CalendarDays, CalendarRange, ChevronLeft, ChevronRight, MoveHorizontal } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import type { Category, Task } from "@/lib/db/types";
import { addISODays, daysBetween, fmtDay, fromISODate, mondayOf, monthKey, toISODate, weekdayOf } from "@/lib/domain/dates";
import { earliestTimelineDay, timelineSpan, type TimelineMode, type TimelinePreset, type TimelineRange, type TimelineScale } from "@/lib/domain/task-calendar";
import { validTaskColor } from "@/lib/domain/task-color";
import { taskBackground, TaskColorMark } from "./TaskColor";
import styles from "./Timeline.module.css";

export type { TimelineScale } from "@/lib/domain/task-calendar";

interface TimelineProps {
  tasks: Task[];
  catMap: Map<string, Category>;
  today: string;
  mode: TimelineMode;
  onMode: (mode: TimelineMode) => void;
  scale: TimelineScale;
  onScale: (scale: TimelineScale) => void;
  anchor: string | null;
  onAnchor: (date: string | null) => void;
  onOpen: (task: Task) => void;
}

function startOfPage(date: string, scale: TimelineScale) {
  if (typeof scale === "object") return date;
  return scale === "month" ? monthKey(date) + "-01" : mondayOf(date);
}
const clamp = (n: number, min: number, max: number) => Math.min(Math.max(min, n), max);
const presets = { week: "Неделя", fortnight: "2 недели", month: "Месяц" } as const;

export function Timeline({ tasks, catMap, today, mode, onMode, scale, onScale, anchor, onAnchor, onOpen }: TimelineProps) {
  const port = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [width, setWidth] = useState(800);
  const [draft, setDraft] = useState<TimelineRange | null>(null);
  const custom = typeof scale === "object" ? scale : null;
  const monthly = scale === "month";
  const earliest = earliestTimelineDay(today);
  const rows = useMemo(() => tasks.flatMap(task => {
    if (task.parentId || task.status === "done") return [];
    const span = timelineSpan(task, mode, today);
    return span && span.end >= earliest ? [{ task, ...span }] : [];
  }).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.task.order - b.task.order), [tasks, mode, today, earliest]);
  const horizon = addISODays(today, 365);
  const latest = rows.reduce((date, row) => row.end > date ? row.end : date, custom && custom.end > horizon ? custom.end : horizon);
  const bound = (date: string) => date < earliest ? earliest : date > latest ? latest : date;
  const first = bound(anchor ?? custom?.start ?? startOfPage(today, scale));
  const count = custom ? Math.max(1, daysBetween(bound(custom.start), custom.end) + 1)
    : monthly ? getDaysInMonth(fromISODate(first)) : scale === "fortnight" ? 14 : 7;
  const last = addISODays(first, count - 1);
  const firstIndex = daysBetween(earliest, first);
  const maxIndex = daysBetween(earliest, latest);
  const labelWidth = clamp(Math.round(width * 0.28), 96, 210);
  const dayWidth = Math.max(1, width - labelWidth) / count;
  const sheetWidth = labelWidth + (maxIndex + count) * dayWidth;
  const todayX = (daysBetween(earliest, today) + 0.5) * dayWidth;
  const visible = rows.filter(row => row.start <= last && row.end >= first);
  // Keep long custom ranges readable without mounting one DOM node per day.
  const tickStep = count <= 62 ? 1 : Math.max(1, Math.ceil(54 / dayWidth));
  const ticks = Array.from({ length: Math.ceil(count / tickStep) }, (_, i) => i * tickStep);
  if (ticks[ticks.length - 1] !== count - 1) ticks.push(count - 1);
  const previous = rows.reduce<string | null>((d, row) => row.end < first && (!d || row.end > d) ? row.end : d, null);
  const next = rows.find(row => row.start > last)?.start;

  useLayoutEffect(() => {
    const el = port.current!;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // Keep the date fixed when resizing or zooming. Let the native scroller move freely between day ticks.
  useLayoutEffect(() => {
    const el = port.current!;
    if (!width || el.clientWidth !== width) return;
    if (Math.abs(el.scrollLeft - firstIndex * dayWidth) > dayWidth / 2 + 0.5) el.scrollLeft = firstIndex * dayWidth;
  }, [dayWidth, firstIndex, width]);

  const step = (direction: number) => {
    const start = startOfPage(first, scale);
    const date = monthly ? toISODate(addMonths(fromISODate(start), direction)) : addISODays(start, count * direction);
    onAnchor(bound(date));
  };
  const zoom = (next: TimelinePreset) => {
    setDraft(null);
    if (next === scale) return;
    onAnchor(bound(startOfPage(first <= today && today <= last ? today : first, next)));
    onScale(next);
  };
  const rangeLabel = monthly && first.endsWith("-01")
    ? fmtDay(first, "LLLL yyyy")
    : first === last ? fmtDay(first, "d MMMM yyyy")
    : `${fmtDay(first, first.slice(0, 4) === last.slice(0, 4) ? "d MMM" : "d MMM yyyy")} – ${fmtDay(last, "d MMM yyyy")}`;
  const rangeError = draft?.start && draft.start < earliest ? `История доступна с ${fmtDay(earliest, "d MMM yyyy")}.`
    : draft?.start && draft.end && draft.end < draft.start ? "Конец периода раньше начала." : "";

  return (
    <section aria-label="Таймлайн задач" className={styles.chart}>
      <div className={styles.toolbar}>
        <div className={styles.period}><CalendarDays size={18} aria-hidden /><h2>{rangeLabel}</h2></div>
        <div className={styles.controls}>
          <div className={styles.segment} role="group" aria-label="Видимый период таймлайна">
            {(Object.keys(presets) as TimelinePreset[]).map(preset => <button key={preset} type="button"
              aria-pressed={scale === preset} onClick={() => zoom(preset)}>{presets[preset]}</button>)}
            <button type="button" aria-pressed={!!custom} aria-expanded={!!draft} aria-controls="timeline-range"
              onClick={() => setDraft(draft ? null : { start: first, end: last })}><CalendarRange size={14} aria-hidden />Свой период</button>
          </div>
          <div className={styles.nav}>
            <Button size="sm" disabled={first === earliest} aria-label={monthly ? "Предыдущий месяц" : scale === "week" ? "Предыдущая неделя" : "Предыдущий период"} onClick={() => step(-1)}><ChevronLeft size={16} /></Button>
            <Button size="sm" onClick={() => onAnchor(custom ? today : null)}>Сегодня</Button>
            <Button size="sm" disabled={first === latest} aria-label={monthly ? "Следующий месяц" : scale === "week" ? "Следующая неделя" : "Следующий период"} onClick={() => step(1)}><ChevronRight size={16} /></Button>
          </div>
        </div>
      </div>
      {draft && <form id="timeline-range" aria-label="Выбор дат таймлайна" className={styles.rangeForm}
        onSubmit={e => {
          e.preventDefault();
          if (!draft.start || !draft.end || rangeError) return;
          onScale(draft);
          onAnchor(draft.start);
          setDraft(null);
        }} onKeyDown={e => { if (e.key === "Escape") setDraft(null); }}>
        <label>С<input type="date" required min={earliest} max="9999-12-31" value={draft.start}
          onChange={e => setDraft({ ...draft, start: e.target.value })} /></label>
        <label>По<input type="date" required min={draft.start || earliest} max="9999-12-31" value={draft.end}
          onChange={e => setDraft({ ...draft, end: e.target.value })} /></label>
        <Button type="submit" size="sm" variant="primary" disabled={!draft.start || !draft.end || !!rangeError}>Применить</Button>
        {rangeError && <p role="alert">{rangeError}</p>}
      </form>}
      <div className={styles.modes} role="group" aria-label="Отображение полос">
        <button type="button" aria-pressed={mode === "period"} onClick={() => onMode("period")}>Период задачи</button>
        <button type="button" aria-pressed={mode === "deadline"} onClick={() => onMode("deadline")}>До дедлайна</button>
      </div>
      <div ref={port} className={styles.port} role="region" aria-label="Прокрутка шкалы дат" tabIndex={0}
        onScroll={e => {
          if (!width || e.currentTarget.clientWidth !== width) return;
          if (Math.abs(e.currentTarget.scrollLeft - firstIndex * dayWidth) <= 0.5) return;
          const index = clamp(Math.round(e.currentTarget.scrollLeft / dayWidth), 0, maxIndex);
          if (index !== firstIndex) onAnchor(addISODays(earliest, index));
        }}
        onKeyDown={e => {
          if (e.target !== e.currentTarget) return;
          switch (e.key) {
            case "ArrowLeft": onAnchor(bound(addISODays(first, -1))); break;
            case "ArrowRight": onAnchor(bound(addISODays(first, 1))); break;
            case "Home": onAnchor(earliest); break;
            case "End": onAnchor(latest); break;
            case "PageUp": step(-1); break;
            case "PageDown": step(1); break;
            default: return;
          }
          e.preventDefault();
        }}
        onPointerDown={e => {
          drag.current = null;
          if (e.pointerType === "mouse" && e.button === 0 && (e.target as Element).closest("[data-pan]"))
            drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false };
        }}
        onPointerMove={e => {
          const d = drag.current;
          if (!d || e.buttons !== 1) return;
          const dx = e.clientX - d.x;
          if (!d.moved && Math.abs(dx) < 4) return;
          d.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.scrollLeft = d.left - dx;
        }}
        onClickCapture={e => {
          if (drag.current?.moved) { e.preventDefault(); e.stopPropagation(); }
          drag.current = null;
        }}>
        <div className={styles.sheet} style={{ width: sheetWidth, "--names": labelWidth + "px", "--day": dayWidth * tickStep + "px", "--now": todayX + "px" } as CSSProperties}>
          <div className={styles.header}>
            <div className={styles.columnTitle}>Дело</div>
            <div className={styles.ruler} data-pan title="Потяните шкалу по горизонтали">
              {ticks.map(i => {
                const date = addISODays(first, i);
                const short = count <= 14;
                const labelled = tickStep > 1 ? i % tickStep === 0
                  : dayWidth >= (monthly ? 22 : 36) || weekdayOf(date) === 0 || count === 1;
                return <time key={date} dateTime={date} aria-current={date === today ? "date" : undefined} aria-label={fmtDay(date, "EEEE, d MMMM yyyy")}
                  style={{ left: (firstIndex + i + 0.5) * dayWidth }} className={styles.tick}>
                  {labelled && <>{short && <small>{fmtDay(date, "EEEEEE")}</small>}{fmtDay(date, monthly && dayWidth >= 22 ? "d" : "d.MM")}</>}
                </time>;
              })}
              {first <= today && today <= last && <span className={styles.todayTag}
                style={{ left: clamp(todayX, firstIndex * dayWidth + 26, (firstIndex + count) * dayWidth - 26) }}>сегодня</span>}
            </div>
          </div>
          {visible.map(({ task, start, end }) => {
            const single = start === end;
            const overdue = !!task.due && task.due.date < today;
            const category = task.categoryId && catMap.get(task.categoryId);
            const color = validTaskColor(task.color) ?? (overdue ? "var(--color-danger-fg)" : task.kind === "goal" ? "var(--color-nebula-fg)" : category ? `var(--color-cat-${category.color}-fill)` : "var(--color-star-fg)");
            const startIndex = Math.max(0, daysBetween(earliest, start));
            const endIndex = daysBetween(earliest, end);
            const barWidth = single ? Math.max(2, Math.min(16, dayWidth * 0.6)) : Math.max(2, (endIndex - startIndex + 1) * dayWidth - 2);
            const left = startIndex * dayWidth + (single ? (dayWidth - barWidth) / 2 : 1);
            const dates = single ? fmtDay(start, "d MMM") : `${fmtDay(start, "d MMM")} – ${fmtDay(end, "d MMM")}`;
            const detail = mode === "deadline" && task.due ? fmtDay(task.due.date, "d MMM") : dates;
            const label = `${task.title} · ${dates}${overdue ? " · Просрочено" : ""}`;
            return <button type="button" key={task.id} className={styles.row} title={label} aria-label={label}
              style={{ "--ink": color } as CSSProperties} onClick={() => onOpen(task)}>
              <span className={styles.name} style={taskBackground(task.color, task.colorMode)}>
                {validTaskColor(task.color) ? <TaskColorMark color={task.color} mode={task.colorMode} /> : <span className={styles.dot} />}
                <span className={styles.nameText}><strong>{task.title}</strong><small>{overdue ? "Просрочено · " : task.kind === "goal" ? "Цель · " : ""}{detail}</small></span>
              </span>
              <span className={styles.track} aria-hidden data-pan>
                <span className={single ? styles.mark : styles.bar} data-start={start} data-end={end} style={{ left, width: barWidth }} />
              </span>
            </button>;
          })}
        </div>
      </div>
      {visible.length === 0 && <div className={styles.empty}>
        <p>{rows.length ? "В этом интервале задач нет." : mode === "deadline" ? "Нет задач с дедлайном в пределах шкалы." : "Нет задач с датами в пределах шкалы."}</p>
        {(previous || next) && <div>
          {previous && <Button size="sm" onClick={() => onAnchor(bound(startOfPage(previous, scale)))}>← {fmtDay(previous, "d MMM yyyy")}</Button>}
          {next && <Button size="sm" onClick={() => onAnchor(bound(startOfPage(next, scale)))}>{fmtDay(next, "d MMM yyyy")} →</Button>}
        </div>}
      </div>}
      <footer className={styles.footer}>
        <input type="range" className={styles.scrubber} aria-label="Положение шкалы дат" aria-valuetext={rangeLabel}
          min={0} max={maxIndex} step={1} value={firstIndex}
          style={{ "--thumb": Math.max(5, 100 * count / (maxIndex + count)) + "%" } as CSSProperties}
          onChange={e => onAnchor(addISODays(earliest, e.currentTarget.valueAsNumber))} />
        <span><MoveHorizontal size={14} aria-hidden />Потяните шкалу</span><span>История с {fmtDay(earliest, "d MMM yyyy")}</span>
      </footer>
    </section>
  );
}
