// Экспорт в .ics (RFC 5545) без зависимостей: задачи со слотом/дедлайном и (опционально) пары как RRULE-события.
import { addISODays } from "@/lib/domain/dates";
import type { ClassRule, Course, Semester, Task } from "@/lib/db/types";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line: string) => { const out: string[] = []; let s = line; while (s.length > 72) { out.push(s.slice(0, 72)); s = " " + s.slice(72); } out.push(s); return out.join("\r\n"); };
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const local = (date: string, hhmm: string) => `${date.replace(/-/g, "")}T${hhmm.replace(":", "")}00`;
const BYDAY = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

function vevent(lines: string[]) { return ["BEGIN:VEVENT", ...lines.map(fold), "END:VEVENT"]; }

export interface ExportOptions { tasks?: Task[]; rules?: ClassRule[]; courses?: Course[]; semester?: Semester; calendarName?: string; tz?: string }

export function buildIcs({ tasks = [], rules = [], courses = [], semester, calendarName = "Aurum", tz = "Europe/Moscow" }: ExportOptions): string {
  const now = stamp(new Date());
  const out: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Aurum//RU", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${esc(calendarName)}`, `X-WR-TIMEZONE:${tz}`];
  for (const t of tasks) {
    if (t.deletedAt || (!t.slot && !t.due)) continue;
    const lines = [`UID:aurum-task-${t.id}@aurum.local`, `DTSTAMP:${now}`, `SUMMARY:${esc(t.title)}`, `STATUS:${t.status === "done" ? "COMPLETED" : "CONFIRMED"}`];
    if (t.periodStart && t.due) {
      const range = [
        `UID:aurum-${t.slot ? "period" : "task"}-${t.id}@aurum.local`, ...lines.slice(1),
        `DTSTART;VALUE=DATE:${t.periodStart.replace(/-/g, "")}`,
        `DTEND;VALUE=DATE:${addISODays(t.due.date, 1).replace(/-/g, "")}`,
        `X-AURUM-ID:${t.id}`, "CATEGORIES:Aurum",
      ];
      if (t.notes) range.push(`DESCRIPTION:${esc(t.notes)}`);
      out.push(...vevent(range));
      if (!t.slot) continue;
    }
    if (t.slot) {
      const s = t.slot.start.slice(0, 16), e = t.slot.end.slice(0, 16);
      lines.push(`DTSTART;TZID=${tz}:${s.replace(/[-:]/g, "")}00`, `DTEND;TZID=${tz}:${e.replace(/[-:]/g, "")}00`);
    } else if (t.due) {
      if (t.due.time) { const [h, m] = t.due.time.split(":").map(Number); const end = `${String(h + 1).padStart(2, "0")}:${String(m).padStart(2, "0")}`; lines.push(`DTSTART;TZID=${tz}:${local(t.due.date, t.due.time)}`, `DTEND;TZID=${tz}:${local(t.due.date, end)}`); }
      else lines.push(`DTSTART;VALUE=DATE:${t.due.date.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${t.due.date.replace(/-/g, "")}`);
    }
    if (t.notes) lines.push(`DESCRIPTION:${esc(t.notes)}`);
    lines.push(`X-AURUM-ID:${t.id}`, "CATEGORIES:Aurum");
    out.push(...vevent(lines));
  }
  const cmap = new Map(courses.map((c) => [c.code, c]));
  for (const r of rules) {
    if (!r.enabled) continue;
    const title = cmap.get(r.courseCode)?.title ?? r.courseCode;
    const desc = [r.room ? `ауд. ${r.room}` : r.online ?? "", r.teacher ?? "", title].filter(Boolean).join("\n");
    out.push(...vevent([
      `UID:aurum-class-${r.id}@aurum.local`, `DTSTAMP:${now}`, `SUMMARY:${esc(`${r.courseCode} (${r.kind})`)}`,
      `DTSTART;TZID=${tz}:${local(r.firstDate, r.actualStart ?? r.start)}`, `DTEND;TZID=${tz}:${local(r.firstDate, r.end)}`,
      `RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=${BYDAY[r.weekday]};UNTIL=${r.until.replace(/-/g, "")}T235959`,
      `DESCRIPTION:${esc(desc)}`, ...(semester?.location?.name ? [`LOCATION:${esc(semester.location.name)}`] : []), "CATEGORIES:Учёба",
    ]));
  }
  out.push("END:VCALENDAR");
  return out.join("\r\n") + "\r\n";
}
