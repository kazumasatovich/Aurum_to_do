// Даты в часовом поясе пользователя (Europe/Moscow по профилю). Внутри домена — ISO-строки.
import { TZDate, tz } from "@date-fns/tz";
import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from "date-fns";
import { ru } from "date-fns/locale";
import type { ISODate, HHMM } from "@/lib/db/types";

export const TZ = "Europe/Moscow";

export const nowTZ = (now: Date = new Date()) => new TZDate(now, TZ);
export const toISODate = (d: Date): ISODate => format(d, "yyyy-MM-dd");
export const todayISO = (now: Date = new Date()): ISODate => toISODate(nowTZ(now));
export const fromISODate = (d: ISODate) => parseISO(d, { in: tz(TZ) });
export const addISODays = (d: ISODate, n: number): ISODate => toISODate(addDays(fromISODate(d), n));
export const daysBetween = (a: ISODate, b: ISODate) => differenceInCalendarDays(fromISODate(b), fromISODate(a));
/** Понедельник недели, содержащей дату (ISO-неделя). */
export const mondayOf = (d: ISODate): ISODate => toISODate(startOfWeek(fromISODate(d), { weekStartsOn: 1 }));
/** 0 = Пн … 6 = Вс */
export const weekdayOf = (d: ISODate) => (fromISODate(d).getDay() + 6) % 7;
export const hhmmToMinutes = (t: HHMM) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const minutesToHHMM = (m: number): HHMM => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const currentMinutes = (now: Date = new Date()) => { const d = nowTZ(now); return d.getHours() * 60 + d.getMinutes(); };
export const monthKey = (d: ISODate) => d.slice(0, 7);
export const fmtDay = (d: ISODate, pattern = "EEEEEE d MMM") => {
  const dt = fromISODate(d);
  return Number.isNaN(dt.getTime()) ? String(d) : format(dt, pattern, { locale: ru }); // битая дата не должна ронять экран
};
export const fmtMoney = (n: number, currency = "₽") =>
  `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(Math.round(n))} ${currency}`;
export const fmtMoneyExact = (n: number, currency = "₽") =>
  `${new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n)} ${currency}`;
