"use client";
import { useRef, useState } from "react";
import { CalendarArrowDown, Download, HardDriveDownload, HardDriveUpload, ShieldCheck } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { db } from "@/lib/db";
import { buildIcs } from "@/lib/ics/write";

const save = (name: string, data: BlobPart, type: string) => {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};
// Все таблицы кроме attachments (Blob) и outbox (очередь синка). Тот же список читает desktop/restore.cjs.
const TABLES = ["semesters", "courses", "classRules", "classExceptions", "classAttendance", "categories", "tasks", "habits", "habitChecks", "finCategories", "budgetPlans", "transactions", "sinkingFunds", "finSettings", "settings", "pomodoros", "trSessions", "trSets", "trBodyWeights", "trMeasurements", "trNutrition"] as const;

/** Экспорт .ics / полный JSON-бэкап и восстановление; persist storage. */
export function DataTools() {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const day = new Date().toISOString().slice(0, 10);

  const exportTasksIcs = async () => { const tasks = await db.tasks.toArray(); save(`aurum-tasks-${day}.ics`, buildIcs({ tasks, calendarName: "Aurum · Задачи" }), "text/calendar"); };
  const exportScheduleIcs = async () => {
    const [rules, courses, semester] = await Promise.all([db.classRules.toArray(), db.courses.toArray(), db.semesters.get("current")]);
    save(`aurum-schedule-${day}.ics`, buildIcs({ rules, courses, semester, calendarName: `Aurum · ЛЭТИ ${semester?.group ?? ""}` }), "text/calendar");
  };
  const backup = async () => {
    const data: Record<string, unknown[]> = {};
    for (const t of TABLES) data[t] = await db.table(t).toArray();
    save(`aurum-backup-${day}.json`, JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), data }, null, 1), "application/json");
    setMsg("Бэкап сохранён: задачи, расписание, финансы, привычки, тренировки, помидоры (без вложений — они остаются в браузере).");
  };
  const restore = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as { data: Record<string, unknown[]> };
      if (!parsed.data) throw new Error("не похоже на бэкап Aurum");
      if (!confirm("Заменить все данные приложения данными из бэкапа? Вложения не затрагиваются.")) return;
      await db.transaction("rw", TABLES.map((t) => db.table(t)), async () => {
        for (const t of TABLES) { await db.table(t).clear(); if (parsed.data[t]) await db.table(t).bulkPut(parsed.data[t]); }
      });
      setMsg("Восстановлено. Обнови страницу.");
    } catch (e) { setMsg(`Ошибка: ${(e as Error).message}`); }
  };
  const persist = async () => { const ok = await navigator.storage?.persist?.(); setPersisted(!!ok); };

  return (
    <section aria-labelledby="data-h" className="space-y-3">
      <h2 id="data-h" className="font-display text-xl font-semibold">Данные</h2>
      <div className="surface flex flex-wrap gap-2 p-4">
        <Button onClick={exportTasksIcs}><CalendarArrowDown className="size-4" /> Задачи → .ics</Button>
        <Button onClick={exportScheduleIcs}><CalendarArrowDown className="size-4" /> Расписание → .ics</Button>
        <Button onClick={backup}><HardDriveDownload className="size-4" /> Бэкап JSON</Button>
        <Button onClick={() => input.current?.click()}><HardDriveUpload className="size-4" /> Восстановить</Button>
        <input ref={input} type="file" accept="application/json" className="sr-only" aria-label="Файл бэкапа" onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
        <Button variant="ghost" onClick={persist}><ShieldCheck className={cx("size-4", persisted && "text-ok-fg")} /> {persisted === null ? "Защитить хранилище" : persisted ? "Хранилище защищено" : "Браузер отказал"}</Button>
      </div>
      {msg && <p className="text-sm text-text-muted">{msg}</p>}
      <p className="text-xs text-text-subtle"><Download className="mr-1 inline size-3" />.ics открывается в Google Calendar (Настройки → Импорт и экспорт) и на Android; при подключении Google-синка это станет автоматическим. «Защитить хранилище» просит браузер не вычищать IndexedDB.</p>
    </section>
  );
}
