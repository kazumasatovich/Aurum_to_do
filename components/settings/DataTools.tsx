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
function requestBackup<T>(worker: Worker, op: "create" | "read" | "apply", file?: File): Promise<T> {
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => data.error ? reject(new Error(data.error)) : resolve(data.result);
    worker.onerror = () => reject(new Error("Не удалось запустить обработку копии."));
    worker.postMessage({ op, file });
  });
}

export function DataTools() {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const day = new Date().toISOString().slice(0, 10);

  const exportTasksIcs = async () => { const tasks = await db.tasks.toArray(); save(`aurum-tasks-${day}.ics`, buildIcs({ tasks, calendarName: "Aurum · Задачи" }), "text/calendar"); };
  const exportScheduleIcs = async () => {
    const [rules, courses, semester] = await Promise.all([db.classRules.toArray(), db.courses.toArray(), db.semesters.get("current")]);
    save(`aurum-schedule-${day}.ics`, buildIcs({ rules, courses, semester, calendarName: `Aurum · ЛЭТИ ${semester?.group ?? ""}` }), "text/calendar");
  };
  const handleBackup = async (file?: File) => {
    if (busy) return;
    setBusy(true);
    setMsg(file ? "Проверяем резервную копию…" : "Собираем данные и вложения…");
    let worker: Worker | undefined;
    try {
      worker = new Worker("/workers/backup.js");
      if (!file) {
        const archive = await requestBackup<Blob>(worker, "create");
        save(`aurum-backup-${day}.zip`, archive, "application/zip");
        setMsg("Архив с данными и вложениями готов к сохранению.");
        return;
      }
      const preview = await requestBackup<{ tasks?: number; files?: number }>(worker, "read", file);
      const files = preview.files === undefined ? "Имеющиеся вложения сохранятся." : `Вложения будут заменены. В архиве файлов: ${preview.files}.`;
      if (!confirm(`Заменить данные таблиц из резервной копии? ${preview.tasks === undefined ? "" : `Задач в копии: ${preview.tasks}. `}${files}`)) {
        setMsg("Восстановление отменено.");
        return;
      }
      setMsg("Восстанавливаем данные…");
      await requestBackup(worker, "apply");
      setMsg("Данные восстановлены.");
    } catch (e) {
      const detail = e instanceof Error ? e.message : "";
      setMsg(file ? `Не удалось восстановить данные. Выбери исправную копию. ${detail}` : `Не удалось создать архив. Проверь свободное место и повтори. ${detail}`);
    } finally {
      worker?.terminate();
      setBusy(false);
    }
  };
  const persist = async () => { const ok = await navigator.storage?.persist?.(); setPersisted(!!ok); };

  return (
    <section aria-labelledby="data-h" className="space-y-3">
      <h2 id="data-h" className="font-display text-xl font-semibold">Данные</h2>
      <div className="surface flex flex-wrap gap-2 p-4">
        <Button onClick={exportTasksIcs}><CalendarArrowDown className="size-4" /> Задачи → .ics</Button>
        <Button onClick={exportScheduleIcs}><CalendarArrowDown className="size-4" /> Расписание → .ics</Button>
        <Button disabled={busy} onClick={() => handleBackup()}><HardDriveDownload className="size-4" /> Скачать бэкап ZIP</Button>
        <Button disabled={busy} onClick={() => input.current?.click()}><HardDriveUpload className="size-4" /> Восстановить</Button>
        <input ref={input} type="file" accept=".zip,.json,application/zip,application/json" className="sr-only" aria-label="Файл бэкапа" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) handleBackup(file); }} />
        <Button variant="ghost" onClick={persist}><ShieldCheck className={cx("size-4", persisted && "text-ok-fg")} /> {persisted === null ? "Защитить хранилище" : persisted ? "Хранилище защищено" : "Браузер отказал"}</Button>
      </div>
      <p className="text-xs text-text-subtle">В ZIP входят данные и вложения. Ключ Ментора остаётся на устройстве. Для восстановления подходят также старые JSON-копии.</p>
      <p role="status" className="text-sm text-text-muted">{msg}</p>
      <p className="text-xs text-text-subtle"><Download className="mr-1 inline size-3" />.ics открывается в Google Calendar (Настройки → Импорт и экспорт) и на Android; при подключении Google-синка это станет автоматическим. «Защитить хранилище» просит браузер не вычищать IndexedDB.</p>
    </section>
  );
}
