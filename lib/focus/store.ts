"use client";
// Pomodoro: один глобальный таймер (модульное состояние + useSyncExternalStore), переживает перезагрузку через localStorage,
// завершённые сессии пишутся в Dexie (pomodoros) — по ним строится аналитика.
import { useSyncExternalStore } from "react";
import { db } from "@/lib/db";
import type { Pomodoro } from "@/lib/db/types";
import { todayISO } from "@/lib/domain/dates";
import { notify } from "@/lib/reminders/notify";

export interface FocusSettings { focusMin: number; shortMin: number; longMin: number; longEvery: number; autoBreak: boolean }
export const DEFAULT_FOCUS: FocusSettings = { focusMin: 25, shortMin: 5, longMin: 15, longEvery: 4, autoBreak: true };

export interface FocusState {
  status: "idle" | "running" | "paused";
  kind: "focus" | "break";
  taskId?: string;
  taskTitle?: string;
  plannedMin: number;
  startedAt: string;      // ISO
  endsAt: number;         // epoch ms (когда running)
  remainingMs: number;    // актуально в paused
  cyclesToday: number;    // завершённых фокус-сессий подряд (для длинного перерыва)
}
const IDLE: FocusState = { status: "idle", kind: "focus", plannedMin: 25, startedAt: "", endsAt: 0, remainingMs: 0, cyclesToday: 0 };
const KEY = "aurum.focus";
let state: FocusState = IDLE;
let tickId: ReturnType<typeof setInterval> | undefined;
let now = Date.now();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { const s = JSON.parse(raw) as FocusState; state = s; if (s.status === "running") startTick(); } } catch {}
}
function save() { try { if (state.status === "idle") localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }
function set(patch: Partial<FocusState>) { state = { ...state, ...patch }; save(); emit(); }
function startTick() {
  clearInterval(tickId);
  tickId = setInterval(() => { now = Date.now(); if (state.status === "running" && now >= state.endsAt) void finish(true); else emit(); }, 1000);
}
let loaded = false;
const subscribe = (cb: () => void) => { subs.add(cb); if (!loaded) { loaded = true; load(); } return () => subs.delete(cb); };
export const useFocus = () => useSyncExternalStore(subscribe, () => state, () => IDLE);
/** Текущее время для отсчёта — обновляется тиком, чтобы компоненты не держали свой setInterval. */
export const useFocusNow = () => useSyncExternalStore(subscribe, () => now, () => 0);

export function remainingMs(s: FocusState = state, at = Date.now()) {
  if (s.status === "running") return Math.max(0, s.endsAt - at);
  if (s.status === "paused") return s.remainingMs;
  return 0;
}

export function startFocus(opts: { minutes: number; kind?: "focus" | "break"; taskId?: string; taskTitle?: string }) {
  const kind = opts.kind ?? "focus";
  now = Date.now();
  set({ status: "running", kind, plannedMin: opts.minutes, taskId: opts.taskId, taskTitle: opts.taskTitle, startedAt: new Date().toISOString(), endsAt: now + opts.minutes * 60_000, remainingMs: 0 });
  startTick();
}
export function pauseFocus() { if (state.status !== "running") return; set({ status: "paused", remainingMs: remainingMs() }); clearInterval(tickId); }
export function resumeFocus() { if (state.status !== "paused") return; now = Date.now(); set({ status: "running", endsAt: now + state.remainingMs, remainingMs: 0 }); startTick(); }
/** Стоп руками: фокус короче 1 минуты не записываем. */
export async function stopFocus() { await finish(false); }

async function finish(completed: boolean) {
  clearInterval(tickId);
  const s = state;
  if (s.status === "idle") return;
  const started = Date.parse(s.startedAt);
  const minutes = Math.round(Math.min(s.plannedMin, (Date.now() - started - (s.status === "paused" ? 0 : 0)) / 60_000) * 10) / 10;
  const cycles = s.kind === "focus" && completed ? s.cyclesToday + 1 : s.kind === "break" ? s.cyclesToday : s.cyclesToday;
  if (minutes >= 1 || completed) {
    const row: Pomodoro = { date: todayISO(), taskId: s.taskId, kind: s.kind, plannedMin: s.plannedMin, minutes: completed ? s.plannedMin : minutes, startedAt: s.startedAt, endedAt: new Date().toISOString(), completed };
    await db.pomodoros.add(row);
  }
  state = { ...IDLE, cyclesToday: cycles }; save(); emit();
  if (completed) {
    const settings = await readFocusSettings();
    if (s.kind === "focus") {
      const long = settings.longEvery > 0 && cycles % settings.longEvery === 0;
      const breakMin = long ? settings.longMin : settings.shortMin;
      void notify(`Помидор готов${s.taskTitle ? ` · ${s.taskTitle}` : ""}`, `${s.plannedMin} мин фокуса. ${settings.autoBreak ? `Перерыв ${breakMin} мин начался.` : `Пора на перерыв ${breakMin} мин.`}`, { tag: "focus", href: "/today" });
      if (settings.autoBreak) startFocus({ minutes: breakMin, kind: "break" });
    } else {
      void notify("Перерыв окончен", "Возвращайся к делу.", { tag: "focus", href: "/today" });
    }
  }
}

export async function readFocusSettings(): Promise<FocusSettings> {
  const row = await db.settings.get("focus");
  return { ...DEFAULT_FOCUS, ...((row?.value as Partial<FocusSettings> | undefined) ?? {}) };
}
export const fmtClock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
