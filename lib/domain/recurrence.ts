// Повторы задач: подмножество RFC 5545 RRULE — FREQ / INTERVAL / BYDAY.
// Модель «скользящая»: у серии одна живая задача; при её закрытии создаётся следующая (см. actions.setTaskStatus).
import type { ISODate } from "@/lib/db/types";
import { addISODays, weekdayOf } from "@/lib/domain/dates";

export type Freq = "DAILY" | "WEEKLY" | "MONTHLY";
export interface RRule { freq: Freq; interval: number; byDay?: number[] } // byDay: 0 = Пн … 6 = Вс

const DAY_CODES = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const DAY_NAMES = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];

export function parseRRule(s: string | undefined | null): RRule | null {
  if (!s) return null;
  const parts = Object.fromEntries(s.split(";").map((p) => p.split("=") as [string, string]));
  const freq = parts.FREQ as Freq | undefined;
  if (!freq || !["DAILY", "WEEKLY", "MONTHLY"].includes(freq)) return null;
  const interval = Math.max(1, Number(parts.INTERVAL ?? 1) || 1);
  const byDay = parts.BYDAY ? parts.BYDAY.split(",").map((c) => DAY_CODES.indexOf(c)).filter((i) => i >= 0).sort() : undefined;
  return { freq, interval, byDay: byDay?.length ? byDay : undefined };
}

export function formatRRule(r: RRule): string {
  const out = [`FREQ=${r.freq}`];
  if (r.interval > 1) out.push(`INTERVAL=${r.interval}`);
  if (r.byDay?.length) out.push(`BYDAY=${r.byDay.map((i) => DAY_CODES[i]).join(",")}`);
  return out.join(";");
}

/** Готовые варианты для селекта; «weekly» строится от дня недели дедлайна. */
export const RRULE_PRESETS: { key: string; label: string; make: (due?: ISODate) => RRule | null }[] = [
  { key: "", label: "Не повторять", make: () => null },
  { key: "daily", label: "Каждый день", make: () => ({ freq: "DAILY", interval: 1 }) },
  { key: "weekdays", label: "По будням", make: () => ({ freq: "WEEKLY", interval: 1, byDay: [0, 1, 2, 3, 4] }) },
  { key: "weekly", label: "Каждую неделю", make: (due) => ({ freq: "WEEKLY", interval: 1, byDay: due ? [weekdayOf(due)] : undefined }) },
  { key: "biweekly", label: "Раз в две недели", make: (due) => ({ freq: "WEEKLY", interval: 2, byDay: due ? [weekdayOf(due)] : undefined }) },
  { key: "monthly", label: "Каждый месяц", make: () => ({ freq: "MONTHLY", interval: 1 }) },
];

export function presetKey(r: RRule | null): string {
  if (!r) return "";
  if (r.freq === "DAILY" && r.interval === 1) return "daily";
  if (r.freq === "WEEKLY" && r.interval === 1 && r.byDay?.length === 5 && r.byDay.join() === "0,1,2,3,4") return "weekdays";
  if (r.freq === "WEEKLY" && r.interval === 1) return "weekly";
  if (r.freq === "WEEKLY" && r.interval === 2) return "biweekly";
  if (r.freq === "MONTHLY" && r.interval === 1) return "monthly";
  return "custom";
}

export function describeRRule(r: RRule | null): string {
  if (!r) return "";
  const n = r.interval;
  if (r.freq === "DAILY") return n === 1 ? "каждый день" : `каждые ${n} дн.`;
  if (r.freq === "MONTHLY") return n === 1 ? "каждый месяц" : `каждые ${n} мес.`;
  const days = r.byDay?.length ? ` (${r.byDay.map((i) => DAY_NAMES[i]).join(", ")})` : "";
  if (r.byDay?.join() === "0,1,2,3,4") return "по будням";
  return (n === 1 ? "каждую неделю" : n === 2 ? "раз в две недели" : `каждые ${n} нед.`) + days;
}

/** Следующая дата строго после `after` по правилу; для WEEKLY с BYDAY — ближайший подходящий день с учётом интервала недель от опорной даты. */
export function nextOccurrence(r: RRule, after: ISODate, anchor: ISODate = after): ISODate {
  if (r.freq === "DAILY") return addISODays(after, r.interval);
  if (r.freq === "MONTHLY") {
    const [y, m, d] = after.split("-").map(Number);
    const target = new Date(Date.UTC(y, m - 1 + r.interval, 1));
    const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target.setUTCDate(Math.min(d, last));
    return target.toISOString().slice(0, 10);
  }
  const days = r.byDay?.length ? r.byDay : [weekdayOf(anchor)];
  // Неделя опорной даты (понедельник) — отсчёт интервала недель.
  const anchorMonday = addISODays(anchor, -weekdayOf(anchor));
  for (let i = 1; i <= 7 * r.interval * 2 + 7; i++) {
    const d = addISODays(after, i);
    if (!days.includes(weekdayOf(d))) continue;
    const monday = addISODays(d, -weekdayOf(d));
    const weeks = Math.round((Date.parse(monday) - Date.parse(anchorMonday)) / 604_800_000);
    if (weeks % r.interval === 0) return d;
  }
  return addISODays(after, 7 * r.interval);
}

/** Разбор «каждый день / по будням / каждую неделю / каждый понедельник / раз в две недели / каждый месяц» из быстрого ввода. */
export function parseRepeatPhrase(text: string): { rule: RRule; match: string } | null {
  const s = ` ${text} `;
  const tests: [RegExp, (m: RegExpMatchArray) => RRule][] = [
    [/\s(каждый день|ежедневно)\s/i, () => ({ freq: "DAILY", interval: 1 })],
    [/\s(по будням)\s/i, () => ({ freq: "WEEKLY", interval: 1, byDay: [0, 1, 2, 3, 4] })],
    [/\s(раз в две недели|каждые две недели|каждые 2 недели)\s/i, () => ({ freq: "WEEKLY", interval: 2 })],
    [/\s(каждую неделю|еженедельно)\s/i, () => ({ freq: "WEEKLY", interval: 1 })],
    [/\s(каждый месяц|ежемесячно)\s/i, () => ({ freq: "MONTHLY", interval: 1 })],
    [/\s(?:каждый|каждую|каждое)\s(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)\s/i, (m) => ({ freq: "WEEKLY", interval: 1, byDay: [["понедельник", "вторник", "среду", "четверг", "пятницу", "субботу", "воскресенье"].indexOf(m[1].toLowerCase())] })],
  ];
  for (const [re, fn] of tests) { const m = s.match(re); if (m) return { rule: fn(m), match: m[0].trim() }; }
  return null;
}
