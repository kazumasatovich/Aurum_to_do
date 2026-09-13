"use client";
import { useEffect } from "react";
import { db } from "@/lib/db";
import { notify } from "@/lib/reminders/notify";

const TICK_MS = 30_000;

/** Раз в 30 с проверяет несработавшие напоминания задач и показывает их (уведомление или тост). Работает, пока открыта вкладка/PWA. */
export function ReminderAgent() {
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (stopped || document.visibilityState === "hidden" && !("Notification" in window && Notification.permission === "granted")) return;
      const nowIso = new Date().toISOString();
      const due = await db.tasks.filter((t) => !t.deletedAt && t.status !== "done" && t.reminders.some((r) => !r.fired && r.at <= nowIso)).toArray();
      for (const t of due) {
        const pending = t.reminders.filter((r) => !r.fired && r.at <= nowIso);
        await notify(t.title, t.due ? `Дедлайн ${t.due.date.slice(8, 10)}.${t.due.date.slice(5, 7)}${t.due.time ? ` ${t.due.time}` : ""}` : "Напоминание", { tag: `task-${t.id}`, href: "/today" });
        await db.tasks.update(t.id, { reminders: t.reminders.map((r) => (pending.includes(r) ? { ...r, fired: true } : r)) });
      }
    };
    tick();
    const id = setInterval(tick, TICK_MS);
    const onVis = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => { stopped = true; clearInterval(id); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  return null;
}
