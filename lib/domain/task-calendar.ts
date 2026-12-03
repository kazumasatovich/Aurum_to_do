import type { ISODate, Task } from "@/lib/db/types";
import { addISODays, daysBetween, fromISODate } from "./dates";

export type TimelineMode = "period" | "deadline";
export type TimelineRange = { start: ISODate; end: ISODate };
export type TimelinePreset = "week" | "fortnight" | "month";
export type TimelineScale = TimelinePreset | TimelineRange;
export const earliestTimelineDay = (today: ISODate) => addISODays(today, -90);

function isCalendarDate(value: unknown): value is ISODate {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(fromISODate(value).getTime());
}

export function readTimelineScale(value: string | null, today: ISODate): TimelineScale {
  if (value === "week" || value === "fortnight") return value;
  if (!value?.startsWith("{")) return "month";
  try {
    const { start, end } = JSON.parse(value);
    const earliest = earliestTimelineDay(today);
    if (isCalendarDate(start) && isCalendarDate(end) && start <= end && end >= earliest) {
      return { start: start < earliest ? earliest : start, end };
    }
  } catch { /* Повреждённую настройку заменяем обычным месячным видом. */ }
  return "month";
}

/** Inclusive calendar dates. A recurrence anchor is not the start of the current occurrence. */
export function timelineSpan(task: Task, mode: TimelineMode, today: ISODate) {
  const due = task.due?.date;
  if (mode === "deadline") {
    if (!due) return null;
    return due < today ? { start: due, end: today } : { start: today, end: due };
  }
  const plannerStart = !task.rrule ? task.start : undefined;
  const end = due ?? task.slot?.start.slice(0, 10) ?? plannerStart ?? task.focusDate;
  if (!end) return null;
  const start = task.periodStart ?? plannerStart ?? end;
  return { start: start < end ? start : end, end };
}

export function taskOnDay(task: Task, date: ISODate) {
  return task.focusDate === date || task.slot?.start.slice(0, 10) === date ||
    (!!task.due && (task.periodStart ?? task.due.date) <= date && date <= task.due.date);
}

/** Only expand the intersection with the visible calendar, even for multi-year tasks. */
export function calendarDays(tasks: Task[], from: ISODate, to: ISODate) {
  const result = new Map<ISODate, Task[]>();
  for (const task of tasks) {
    if (!task.due || task.deletedAt || task.parentId || (task.slot && !task.periodStart)) continue;
    const start = task.periodStart ?? task.due.date;
    const end = task.due.date < to ? task.due.date : to;
    for (let day = start < from ? from : start; day <= end; day = addISODays(day, 1)) {
      const bucket = result.get(day);
      if (bucket) bucket.push(task);
      else result.set(day, [task]);
    }
  }
  return result;
}

export function firstPlannedDay(task: Task) {
  return task.periodStart ?? task.slot?.start.slice(0, 10) ?? task.due?.date ?? task.start ?? task.focusDate;
}

/** Preserve wall times and offsets. A task without a date receives the chosen day. */
export function shiftTaskDates(task: Task, days: number, destination: ISODate): Partial<Task> {
  const shift = (date: string) => addISODays(date.slice(0, 10), days) + date.slice(10);
  return {
    periodStart: task.periodStart && shift(task.periodStart),
    start: task.start && shift(task.start),
    due: task.due ? { ...task.due, date: shift(task.due.date) } : !task.slot ? { date: destination } : undefined,
    slot: task.slot && { ...task.slot, start: shift(task.slot.start), end: shift(task.slot.end) },
    focusDate: task.focusDate && shift(task.focusDate),
    reminders: task.reminders.map((r) => r.fired ? r : { ...r, at: shift(r.at) }),
  };
}

export function groupDateShift(tasks: Task[], destination: ISODate) {
  const first = tasks.map(firstPlannedDay).filter((d): d is string => !!d).sort()[0];
  return first ? daysBetween(first, destination) : 0;
}
