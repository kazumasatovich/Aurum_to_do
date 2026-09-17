// Быстрый ввод: «сдать лабу по АиСД в среду в 15:00 !A #учёба» → { title, due, time, priority, tag }.
import type { ISODate, Priority } from "@/lib/db/types";
import { addISODays, weekdayOf } from "@/lib/domain/dates";
import { formatRRule, parseRepeatPhrase } from "@/lib/domain/recurrence";

const WEEKDAYS: Record<string, number> = { "понедельник": 0, "пн": 0, "вторник": 1, "вт": 1, "среда": 2, "среду": 2, "ср": 2, "четверг": 3, "чт": 3, "пятница": 4, "пятницу": 4, "пт": 4, "суббота": 5, "субботу": 5, "сб": 5, "воскресенье": 6, "вс": 6 };
const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

/** YYYY-MM-DD существует в календаре (31.02 — нет). */
export function isValidISODate(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

export interface QuickAddResult { title: string; due?: ISODate; time?: string; priority: Priority; tags: string[]; rrule?: string }

export function parseQuickAdd(input: string, today: ISODate): QuickAddResult {
  let s = ` ${input.trim()} `;
  const out: QuickAddResult = { title: "", priority: null, tags: [] };
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => { const m = s.match(re); if (m) { fn(m); s = s.replace(m[0], " "); } };
  take(/\s!([abcdABCD])\b/, (m) => { out.priority = m[1].toUpperCase() as Priority; });
  const rep = parseRepeatPhrase(s);
  if (rep) { out.rrule = formatRRule(rep.rule); s = s.replace(rep.match, " "); }
  for (const m of [...s.matchAll(/\s#([\p{L}\p{N}_-]+)/gu)]) out.tags.push(m[1].toLowerCase());
  s = s.replace(/\s#[\p{L}\p{N}_-]+/gu, " ");
  // Время: «15:00», «в 15.00»; точка без «в/к» — не время (иначе «21.09» превращалось в 21:09)
  take(/\s(?:(?:в|к)\s?(\d{1,2})[:.](\d{2})|(\d{1,2}):(\d{2}))(?=\s|$)/, (m) => {
    const h = Number(m[1] ?? m[3]), mi = Number(m[2] ?? m[4]);
    if (h <= 23 && mi <= 59) out.time = `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
  });
  take(/\s(сегодня)\s/i, () => { out.due = today; });
  take(/\s(завтра)\s/i, () => { out.due = addISODays(today, 1); });
  take(/\s(послезавтра)\s/i, () => { out.due = addISODays(today, 2); });
  // Дата «21.09», «21/09/26»: принимаем только валидную (месяц 1–12, день существует), иначе оставляем в названии
  {
    const m = s.match(/\s(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?=\s|$)/);
    if (m) {
      const y = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : today.slice(0, 4);
      const iso = `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
      if (isValidISODate(iso)) { out.due = iso; s = s.replace(m[0], " "); }
    }
  }
  take(new RegExp(`\\s(\\d{1,2})\\s(${MONTHS.join("|")})\\s`, "i"), (m) => {
    const mo = MONTHS.indexOf(m[2].toLowerCase()) + 1;
    out.due = `${today.slice(0, 4)}-${String(mo).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  });
  if (!out.due) {
    take(new RegExp(`\\s(?:в|во)?\\s?(${Object.keys(WEEKDAYS).join("|")})\\s`, "i"), (m) => {
      const target = WEEKDAYS[m[1].toLowerCase()];
      const cur = weekdayOf(today);
      const delta = ((target - cur + 7) % 7) || 7; // «в среду» = ближайшая среда, не сегодня
      out.due = addISODays(today, delta);
    });
  }
  if (out.rrule && !out.due) {
    // «каждый понедельник» без даты — первый дедлайн: ближайший подходящий день (сегодня включительно).
    const rule = parseRepeatPhrase(` ${input} `)?.rule;
    if (rule?.byDay?.length) { for (let i = 0; i < 7; i++) { const d = addISODays(today, i); if (rule.byDay.includes(weekdayOf(d))) { out.due = d; break; } } }
    else out.due = today;
  }
  out.title = s.replace(/\s+/g, " ").trim().replace(/^[-–—:,]\s*/, "");
  return out;
}
