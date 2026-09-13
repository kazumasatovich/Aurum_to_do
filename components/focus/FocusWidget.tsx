"use client";
import { Pause, Play, Square, Timer } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import { fmtClock, pauseFocus, remainingMs, resumeFocus, stopFocus, useFocus, useFocusNow } from "@/lib/focus/store";

/** Плавающий таймер: виден, пока идёт фокус или перерыв. Клик по времени — пауза/продолжить. */
export function FocusWidget() {
  const s = useFocus();
  const now = useFocusNow();
  if (s.status === "idle") return null;
  const left = remainingMs(s, now);
  const total = s.plannedMin * 60_000;
  const pct = total ? 1 - left / total : 0;
  const isBreak = s.kind === "break";
  return (
    <div role="timer" aria-live="off" aria-label={`${isBreak ? "Перерыв" : "Фокус"}: осталось ${fmtClock(left)}`}
      className={cx("fixed bottom-20 left-1/2 z-[var(--z-sticky)] flex -translate-x-1/2 items-center gap-2.5 rounded-pill border px-3 py-1.5 shadow-3 md:bottom-4 md:left-auto md:right-4 md:translate-x-0", isBreak ? "border-ok-fg/40 bg-ok-bg" : "glass border-accent/40")}>
      <span className="relative grid size-8 place-items-center" aria-hidden>
        <svg viewBox="0 0 32 32" className="absolute inset-0 -rotate-90"><circle cx="16" cy="16" r="13" fill="none" stroke="var(--color-surface-3)" strokeWidth="3" /><circle cx="16" cy="16" r="13" fill="none" stroke={isBreak ? "var(--color-ok-fg)" : "var(--color-accent)"} strokeWidth="3" strokeLinecap="round" strokeDasharray={2 * Math.PI * 13} strokeDashoffset={2 * Math.PI * 13 * (1 - pct)} className="anim-ring" /></svg>
        <Timer className="size-3.5 text-text-muted" />
      </span>
      <button type="button" onClick={() => (s.status === "running" ? pauseFocus() : resumeFocus())} className="font-display text-lg font-bold tnum" aria-label={s.status === "running" ? "Пауза" : "Продолжить"}>{fmtClock(left)}</button>
      <span className="hidden max-w-40 truncate text-xs text-text-muted sm:inline">{isBreak ? "перерыв" : s.taskTitle ?? "фокус"}</span>
      <button type="button" onClick={() => (s.status === "running" ? pauseFocus() : resumeFocus())} aria-label={s.status === "running" ? "Пауза" : "Продолжить"} className="rounded-md p-1 text-text-muted hover:bg-surface-2 hover:text-text">{s.status === "running" ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
      <button type="button" onClick={() => stopFocus()} aria-label="Остановить" className="rounded-md p-1 text-text-muted hover:bg-surface-2 hover:text-danger-fg"><Square className="size-4" /></button>
    </div>
  );
}
