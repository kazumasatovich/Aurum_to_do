"use client";
import { taskBackground, TaskColorMark } from "@/components/tasks/TaskColor";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Moon, Sun, Sparkles, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button, Checkbox, cx } from "@/components/ui/primitives";
import { db } from "@/lib/db";
import { putSetting, setFocusDay, updateTask } from "@/lib/db/actions";
import { useHabitChecks, useHabits, useSetting } from "@/lib/db/hooks";
import type { Task } from "@/lib/db/types";
import { addISODays, fmtDay } from "@/lib/domain/dates";
import { buildHints, type Hint } from "@/lib/domain/hints";
import type { Window } from "@/lib/domain/schedule";
import { deadlineTone } from "@/lib/domain/tasks";
import { startFocus } from "@/lib/focus/store";
import { minutesToIso } from "@/components/calendar/dnd";

const MAX_FOCUS = 3;

/** Утренний (до 12:00) и вечерний (после 18:00) обзоры + умные подсказки. Обзор скрывается после «Готово» на этот день. */
export function Review({ isMorning, isEvening, today, minutes, tasks, windows, classesCount, onOpen }: { isMorning: boolean; isEvening: boolean; today: string; minutes: number; tasks: Task[]; windows: Window[]; classesCount: number; onOpen: (t: Task) => void }) {
  const morningDone = useSetting<boolean>(`review.morning:${today}`, false);
  const eveningDone = useSetting<boolean>(`review.evening:${today}`, false);
  const journalRaw = useSetting<unknown>(`journal:${today}`, "");
  const journal = typeof journalRaw === "string" ? journalRaw : ((journalRaw as { thoughts?: string } | null)?.thoughts ?? "");
  const saveJournal = (text: string) => putSetting(`journal:${today}`, { ...(typeof journalRaw === "object" && journalRaw ? journalRaw : {}), thoughts: text, updatedAt: new Date().toISOString() });
  const pomodoros = useLiveQuery(() => db.pomodoros.where("date").equals(today).and((p) => p.kind === "focus").toArray(), [today]) ?? [];
  const focusMin = pomodoros.reduce((s, p) => s + p.minutes, 0);
  const habits = useHabits();
  const checks = useHabitChecks(today, today);
  const [note, setNote] = useState<string | null>(null);
  const tops = useMemo(() => tasks.filter((t) => !t.parentId), [tasks]);
  const open = useMemo(() => tops.filter((t) => t.status !== "done"), [tops]);
  const focusDay = open.filter((t) => t.focusDate === today);
  const doneToday = tops.filter((t) => t.status === "done" && t.completedAt?.slice(0, 10) === today);
  const overdue = open.filter((t) => deadlineTone(t.due?.date, today) === "overdue");
  const hints = useMemo(() => buildHints({ today, minutes, tasks, windows, focusMinToday: focusMin }), [today, minutes, tasks, windows, focusMin]);
  const candidates = useMemo(() => [...open].sort((a, b) => (a.due?.date ?? "9").localeCompare(b.due?.date ?? "9") || (a.status === "doing" ? -1 : 1)).slice(0, 6), [open]);


  const act = async (h: Hint) => {
    const a = h.action; if (!a) return;
    if (a.kind === "schedule") await updateTask(a.taskId, { slot: { start: minutesToIso(a.date, hm(a.start)), end: minutesToIso(a.date, hm(a.end)) } });
    else if (a.kind === "reschedule-overdue") await Promise.all(a.taskIds.map((id) => { const t = tasks.find((x) => x.id === id); return updateTask(id, { due: { ...(t?.due ?? {}), date: a.date } }); }));
    else if (a.kind === "focus") { const t = tasks.find((x) => x.id === a.taskId); startFocus({ minutes: 25, taskId: a.taskId, taskTitle: t?.title }); }
  };

  return (
    <>
      {hints.length > 0 && (
        <section aria-label="Подсказки" className="space-y-1.5">
          {hints.map((h) => (
            <div key={h.id} className={cx("flex flex-wrap items-center gap-2 rounded-md px-3 py-2 text-sm", h.tone === "warn" ? "bg-caution-bg text-caution-fg" : h.tone === "plasma" ? "bg-plasma-bg text-plasma-fg" : "bg-info-bg text-info-fg")}>
              <Sparkles className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">{h.text}</span>
              {h.action && (h.action.kind === "open-board" ? <Link href="/board" className="text-xs font-medium underline underline-offset-2">{h.action.label} →</Link> : <button type="button" onClick={() => act(h)} className="rounded-pill border border-current/40 px-2.5 py-0.5 text-xs font-medium hover:bg-bg-1/40">{h.action.label}</button>)}
            </div>
          ))}
        </section>
      )}

      {isMorning && !morningDone && (
        <section className="surface space-y-3 p-4" aria-labelledby="morning-h">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="morning-h" className="font-display text-base font-semibold"><Sun className="mr-1.5 inline size-4 text-accent" aria-hidden />Утренний обзор</h2>
            <span className="text-xs text-text-muted">{classesCount ? `${classesCount} ${classesCount === 1 ? "пара" : classesCount < 5 ? "пары" : "пар"}` : "пар нет"} · {open.filter((t) => t.due && t.due.date <= addISODays(today, 6)).length} дедлайнов на неделе · {overdue.length} просрочено</span>
          </div>
          <p className="text-sm text-text-muted">Выбери до {MAX_FOCUS} дел — они станут «фокусом дня» и встанут первыми.</p>
          <ul className="space-y-1">
            {candidates.map((t) => { const on = t.focusDate === today; const full = !on && focusDay.length >= MAX_FOCUS; return (
              <li key={t.id} style={taskBackground(t.color, t.colorMode)} className={cx("flex items-center gap-2 rounded-md px-2 py-1.5 text-sm", on && "bg-accent-soft", full && "opacity-60")}>
                <Checkbox checked={on} onChange={() => !full && setFocusDay(t.id, on ? undefined : today)} label={`${on ? "Убрать из фокуса" : "В фокус дня"}: ${t.title}`} />
                <button type="button" onClick={() => onOpen(t)} className="min-w-0 flex-1 truncate text-left hover:underline"><TaskColorMark mode={t.colorMode} color={t.color} />{t.title}</button>
                {t.due && <span className={cx("text-xs tnum", deadlineTone(t.due.date, today) === "overdue" ? "text-danger-fg" : "text-text-muted")}>{fmtDay(t.due.date, "d MMM")}</span>}
              </li>
            ); })}
          </ul>
          <div className="flex justify-end"><Button size="sm" variant="primary" onClick={() => putSetting(`review.morning:${today}`, true)}>Готово, в день <ArrowRight className="size-4" /></Button></div>
        </section>
      )}

      {isEvening && !eveningDone && (
        <section className="surface space-y-3 p-4" aria-labelledby="evening-h">
          <h2 id="evening-h" className="font-display text-base font-semibold"><Moon className="mr-1.5 inline size-4 text-accent" aria-hidden />Вечерний обзор</h2>
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <Stat label="Сделано" value={doneToday.length} hint="дел за день" />
            <Stat label="Фокус" value={`${Math.round(focusMin)} мин`} hint={`${pomodoros.filter((p) => p.completed).length} помидоров`} />
            <Stat label="Привычки" value={`${checks.length} / ${habits.length}`} hint={checks.length === habits.length && habits.length ? "все ✓" : "отмечено"} />
            <Stat label="Фокус дня" value={`${focusDay.filter((t) => t.status === "done").length} / ${focusDay.length || tops.filter((t) => t.focusDate === today).length}`} hint="закрыто" />
          </div>
          {(overdue.length > 0 || focusDay.length > 0) && (
            <div className="space-y-1 text-sm">
              {overdue.length > 0 && <div className="flex flex-wrap items-center gap-2"><span className="text-text-muted">Просрочено {overdue.length}:</span><Button size="sm" onClick={() => Promise.all(overdue.map((t) => updateTask(t.id, { due: { ...(t.due ?? {}), date: addISODays(today, 1) } })))}>Перенести на завтра</Button></div>}
              {focusDay.length > 0 && <div className="flex flex-wrap items-center gap-2"><span className="text-text-muted">Не закрыто из фокуса дня — {focusDay.map((t) => `«${t.title}»`).join(", ")}:</span><Button size="sm" onClick={() => Promise.all(focusDay.map((t) => setFocusDay(t.id, addISODays(today, 1))))}>В фокус завтра</Button></div>}
            </div>
          )}
          <label className="flex flex-col gap-1 text-xs text-text-muted">Итог дня (одна-две строки)
            <textarea value={note ?? journal} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== null && note !== journal && saveJournal(note)} rows={2} placeholder="Что получилось, что мешало, что завтра первым" className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm text-text outline-none focus:border-accent" />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2"><Link href="/today?sel=reflect" className="text-xs text-plasma-fg hover:underline">Развёрнутая рефлексия →</Link><Button size="sm" variant="primary" onClick={async () => { if (note !== null && note !== journal) await saveJournal(note); await putSetting(`review.evening:${today}`, true); }}>Закрыть день</Button></div>
        </section>
      )}
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return <div className="rounded-md bg-surface-1 px-3 py-2"><div className="caps text-text-muted">{label}</div><div className="font-display text-lg font-bold tnum">{value}</div><div className="text-[11px] text-text-subtle">{hint}</div></div>;
}
const hm = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
