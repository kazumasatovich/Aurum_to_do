import type { Task } from "@/lib/db/types";
import { fmtDay } from "@/lib/domain/dates";

/** Пресеты напоминаний относительно дедлайна/слота. Время — Europe/Moscow (+03:00). */
export const REMINDER_PRESETS: { key: string; label: string; at: (t: Task) => string | null }[] = [
  { key: "due-morning", label: "В день дедлайна, 09:00", at: (t) => (t.due ? `${t.due.date}T09:00:00+03:00` : null) },
  { key: "due-eve", label: "Накануне, 18:00", at: (t) => (t.due ? `${shift(t.due.date, -1)}T18:00:00+03:00` : null) },
  { key: "due-time", label: "В срок (если указано время)", at: (t) => (t.due?.time ? `${t.due.date}T${t.due.time}:00+03:00` : null) },
  { key: "slot-1h", label: "За час до слота в календаре", at: (t) => (t.slot ? new Date(Date.parse(t.slot.start) - 3_600_000).toISOString() : null) },
];

function shift(date: string, days: number) { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }

export function fmtReminder(at: string) {
  const d = new Date(at);
  const local = new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow", hour: "2-digit", minute: "2-digit" }).format(d);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Moscow", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return `${fmtDay(day, "d MMM")}, ${local}`;
}
