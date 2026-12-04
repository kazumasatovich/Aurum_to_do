// Расписание: правила (RRULE с чередованием недель) → экземпляры пар для диапазона; свободные окна.
import type { ClassAttendance, ClassException, ClassRule, Course, ISODate, HHMM } from "@/lib/db/types";
import { addISODays, daysBetween, hhmmToMinutes, minutesToHHMM, mondayOf, weekdayOf } from "./dates";

export interface ClassOccurrence {
  key: string; // `${ruleId}:${date}`
  ruleId: string;
  date: ISODate;
  start: HHMM; // фактическое начало (actualStart, если есть)
  end: HHMM;
  gridStart: HHMM; // начало по сетке пар
  courseCode: string;
  kind: ClassRule["kind"];
  room?: string;
  teacher?: string;
  online?: string | null;
  parity: 1 | 2;
  attendance?: ClassAttendance["status"];
  moved?: boolean;
}

/** Чётность недели: 1 для недели с parityAnchor, далее чередуется. */
export function weekParity(date: ISODate, parityAnchor: ISODate): 1 | 2 {
  const weeks = Math.floor(daysBetween(mondayOf(parityAnchor), mondayOf(date)) / 7);
  return (((weeks % 2) + 2) % 2) === 0 ? 1 : 2;
}

export function expandRules(
  rules: ClassRule[],
  from: ISODate,
  to: ISODate,
  parityAnchor: ISODate,
  opts: { exceptions?: ClassException[]; attendance?: ClassAttendance[]; includeDisabled?: boolean } = {},
): ClassOccurrence[] {
  const exc = new Map((opts.exceptions ?? []).map((e) => [`${e.ruleId}:${e.date}`, e]));
  const att = new Map((opts.attendance ?? []).map((a) => [`${a.ruleId}:${a.date}`, a.status]));
  const out: ClassOccurrence[] = [];
  const days = daysBetween(from, to);
  for (let i = 0; i <= days; i++) {
    const date = addISODays(from, i);
    const wd = weekdayOf(date);
    const parity = weekParity(date, parityAnchor);
    for (const r of rules) {
      if (!opts.includeDisabled && !r.enabled) continue;
      if (r.weekday !== wd || r.parity !== parity) continue;
      if (date < r.firstDate || date > r.until) continue;
      const key = `${r.id}:${date}`;
      const e = exc.get(key);
      if (e?.kind === "cancelled") continue;
      const occ: ClassOccurrence = {
        key, ruleId: r.id, date, start: r.actualStart ?? r.start, end: r.end, gridStart: r.start,
        courseCode: r.courseCode, kind: r.kind, room: r.room, teacher: r.teacher, online: r.online, parity,
        attendance: att.get(key),
      };
      if (e?.kind === "moved" && e.to) Object.assign(occ, { date: e.to.date, start: e.to.start, end: e.to.end, room: e.to.room ?? r.room, moved: true });
      out.push(occ);
    }
  }
  return out.sort((a, b) => (a.date === b.date ? hhmmToMinutes(a.start) - hhmmToMinutes(b.start) : a.date < b.date ? -1 : 1));
}

export interface Window { start: HHMM; end: HHMM; minutes: number }

/** Свободные окна дня между парами (пары с «не пойду» слот не занимают). */
export function freeWindows(
  occurrences: ClassOccurrence[],
  dayStart: HHMM = "08:00",
  dayEnd: HHMM = "22:00",
  minMinutes = 45,
): Window[] {
  const busy = occurrences
    .filter((o) => o.attendance !== "skipping")
    .map((o) => [hhmmToMinutes(o.gridStart), hhmmToMinutes(o.end)] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const windows: Window[] = [];
  let cursor = hhmmToMinutes(dayStart);
  const end = hhmmToMinutes(dayEnd);
  for (const [s, e] of busy) {
    if (s >= end) break;
    if (s - cursor >= minMinutes) windows.push({ start: minutesToHHMM(cursor), end: minutesToHHMM(s), minutes: s - cursor });
    cursor = Math.max(cursor, e);
  }
  if (end - cursor >= minMinutes) windows.push({ start: minutesToHHMM(cursor), end: minutesToHHMM(end), minutes: end - cursor });
  return windows;
}

/** Группы наложений (параллельные потоки) — для UI выбора потока при импорте. */
export function conflictGroups(rules: ClassRule[]): ClassRule[][] {
  const byKey = new Map<string, ClassRule[]>();
  for (const r of rules) {
    const k = `${r.parity}:${r.weekday}:${r.start}`;
    byKey.set(k, [...(byKey.get(k) ?? []), r]);
  }
  return [...byKey.values()].filter((g) => g.length > 1);
}

export const courseColor = (courses: Map<string, Course>, code: string) => courses.get(code)?.color ?? "study";
