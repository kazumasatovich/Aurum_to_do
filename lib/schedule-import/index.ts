// Импорт расписания из .ics (выгрузка digital.etu.ru) → правила ClassRule.
// Эталон поведения — scripts/inspect-ics.py; тесты сверяют результат с data/schedule/*.json.
import ICAL from "ical.js";
import type { CategoryKey, ClassRule, Course, Semester } from "@/lib/db/types";
import { mondayOf, weekdayOf, daysBetween } from "@/lib/domain/dates";
import { conflictGroups } from "@/lib/domain/schedule";

export interface RawEvent {
  uid: string;
  summary: string;
  description: string;
  location: string;
  start: string; // 'YYYY-MM-DDTHH:mm'
  end: string;
  rrule?: { freq: string; interval: number; byday: string[]; until?: string };
  categories: string[];
}

const pad = (n: number) => String(n).padStart(2, "0");
const fmt = (t: ICAL.Time) => `${t.year}-${pad(t.month)}-${pad(t.day)}T${pad(t.hour)}:${pad(t.minute)}`;

/** Разбор .ics; терпим к квиркам ЛЭТИ (UNTIL со смещением, отсутствие VTIMEZONE). */
export function parseIcs(text: string): RawEvent[] {
  const comp = new ICAL.Component(ICAL.parse(text));
  return comp.getAllSubcomponents("vevent").map((v) => {
    const e = new ICAL.Event(v);
    const rr = v.getFirstPropertyValue("rrule") as ICAL.Recur | null;
    const cats = v.getAllProperties("categories").flatMap((p) => p.getValues() as string[]);
    return {
      uid: e.uid, summary: e.summary ?? "", description: e.description ?? "", location: e.location ?? "",
      start: fmt(e.startDate), end: fmt(e.endDate),
      rrule: rr ? { freq: rr.freq, interval: rr.interval ?? 1, byday: (rr.getComponent("BYDAY") as string[]) ?? [], until: rr.until ? fmt(rr.until).slice(0, 10) : undefined } : undefined,
      categories: cats,
    };
  });
}

export interface ImportResult { semester: Semester; courses: Course[]; rules: ClassRule[]; conflicts: ClassRule[][]; warnings: string[] }

const COURSE_COLORS: CategoryKey[] = ["study", "work", "projects", "health", "finance", "home", "family", "rest", "personal"];

/** Нормализация выгрузки ЛЭТИ: SUMMARY «КОД (Лек|Пр|Лаб)», DESCRIPTION «ауд, Преподаватель \n Название [\n Форма обучения: …][\n\n Комментарий: с 8.50]». */
export function normalizeLeti(events: RawEvent[], opts: { group?: string } = {}): ImportResult {
  const warnings: string[] = [];
  const dated = events.filter((e) => e.start);
  if (dated.length === 0) throw new Error("В файле нет событий с датой");
  const first = dated.map((e) => e.start.slice(0, 10)).sort()[0];
  const anchor = mondayOf(first);
  const courses = new Map<string, Course>();
  const rules: ClassRule[] = [];
  for (const e of dated) {
    const m = e.summary.match(/^(.*?)\s*\((\p{L}+)\)\s*$/u); // \w не ловит кириллицу
    const code = (m ? m[1] : e.summary).trim();
    const kind = (m ? m[2] : "Пр") as ClassRule["kind"];
    if (!["Лек", "Пр", "Лаб"].includes(kind)) warnings.push(`Неизвестный тип занятия «${kind}» у ${code}`);
    const lines = e.description.split("\n");
    const rm = lines[0]?.match(/^(\d{3,4}),\s*(.*)$/);
    const room = rm ? rm[1] : undefined;
    const teacherRaw = rm ? rm[2] : lines[0] ?? "";
    const teacher = teacherRaw && !/не назначен/i.test(teacherRaw) ? teacherRaw.trim() : undefined;
    const title = lines[1]?.trim() || code;
    const form = lines.find((l) => l.startsWith("Форма обучения"))?.split(":")[1]?.trim() ?? null;
    const note = lines.find((l) => l.startsWith("Комментарий"))?.split(":").slice(1).join(":").trim();
    const actual = note?.match(/с\s*(\d{1,2})[.:](\d{2})/);
    const date = e.start.slice(0, 10);
    const interval = e.rrule?.interval ?? 1;
    const weeks = Math.floor(daysBetween(anchor, mondayOf(date)) / 7);
    const parity = interval === 2 ? ((weeks % 2 === 0 ? 1 : 2) as 1 | 2) : 1;
    if (interval !== 2) warnings.push(`${code}: интервал повторения ${interval} — считаем как еженедельную`);
    const until = e.rrule?.until ?? date;
    rules.push({
      id: e.uid, courseCode: code, kind, weekday: weekdayOf(date), parity,
      start: e.start.slice(11, 16), end: e.end.slice(11, 16), actualStart: actual ? `${pad(Number(actual[1]))}:${actual[2]}` : undefined,
      room, teacher, online: form, firstDate: date, until, enabled: true,
    });
    if (!courses.has(code)) courses.set(code, { code, title, teachers: [], color: COURSE_COLORS[courses.size % COURSE_COLORS.length], enabled: true });
    const c = courses.get(code)!;
    if (teacher && !c.teachers.includes(teacher)) c.teachers.push(teacher);
  }
  // еженедельные (interval 1) правила должны идти в обе недели — дублируем на parity 2
  const weekly = rules.filter((r, i) => (dated[i].rrule?.interval ?? 1) === 1 && dated[i].rrule);
  for (const r of weekly) rules.push({ ...r, id: `${r.id}:w2`, parity: 2 });
  const untilMax = rules.map((r) => r.until).sort().pop() ?? first;
  const semester: Semester = {
    key: "current", university: dated[0].location.split(",")[0] || "Университет", group: opts.group ?? "", timezone: "Europe/Moscow",
    start: anchor, end: untilMax, parityAnchor: anchor, parityLabels: { "1": "Неделя 1", "2": "Неделя 2" },
    location: { name: dated[0].location },
  };
  const conflicts = conflictGroups(rules);
  return { semester, courses: [...courses.values()].sort((a, b) => a.code.localeCompare(b.code)), rules, conflicts, warnings };
}

export interface RuleDiff { added: ClassRule[]; removed: ClassRule[]; changed: { before: ClassRule; after: ClassRule }[]; same: number }

const sig = (r: ClassRule) => [r.courseCode, r.kind, r.weekday, r.parity, r.start, r.end, r.actualStart, r.room, r.teacher, r.online, r.firstDate, r.until].join("|");

/** Повторный импорт: сравнение по UID, тумблеры `enabled` сохраняются у совпавших правил. */
export function diffRules(existing: ClassRule[], incoming: ClassRule[]): RuleDiff {
  const ex = new Map(existing.map((r) => [r.id, r]));
  const inc = new Map(incoming.map((r) => [r.id, r]));
  const added = incoming.filter((r) => !ex.has(r.id));
  const removed = existing.filter((r) => !inc.has(r.id));
  const changed: RuleDiff["changed"] = [];
  let same = 0;
  for (const r of incoming) { const e = ex.get(r.id); if (!e) continue; if (sig(e) !== sig(r)) changed.push({ before: e, after: r }); else same++; }
  return { added, removed, changed, same };
}

/** Итоговые правила для записи: новые — enabled по выбору потока, совпавшие — с сохранённым enabled. */
export function mergeRules(existing: ClassRule[], incoming: ClassRule[], enabledOverride: Map<string, boolean>): ClassRule[] {
  const ex = new Map(existing.map((r) => [r.id, r]));
  return incoming.map((r) => ({ ...r, enabled: enabledOverride.get(r.id) ?? ex.get(r.id)?.enabled ?? true }));
}

export const groupOf = (r: ClassRule) => `${r.parity}:${r.weekday}:${r.start}`;
export const parseGroupFromFilename = (name: string) => name.match(/group-(\d+)/)?.[1];
