"use client";
import { useRef, useState } from "react";
import { HardDriveUpload, Minus, Plus, RotateCcw } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { useTraining } from "@/components/training/TrainingShell";
import { ALL_EXERCISES } from "@/lib/training/data/program";
import { importMassanaborBackup, setTrainingSetting, startNewMesocycle } from "@/lib/training/store";
import { todayISO } from "@/lib/domain/dates";

const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export function TrainingSettingsView() {
  const { ready, settings } = useTraining();
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const num = (v: string) => Number(v.replace(",", "."));
  const cls = "w-28 rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm tnum text-text outline-none focus:border-accent";
  const toggleDay = (d: number) => { const set = new Set(settings.trainingDays); if (set.has(d)) set.delete(d); else set.add(d); setTrainingSetting("trainingDays", [...set].sort()); };
  const restore = async (file: File) => {
    try { const r = await importMassanaborBackup(JSON.parse(await file.text())); setMsg(`Импортировано: ${r.sessions} тренировок, ${r.sets} подходов (дубли пропущены).`); }
    catch (e) { setMsg(`Ошибка: ${(e as Error).message}`); }
  };
  return (
    <div className="space-y-6">
      <section className="surface space-y-3 p-4" aria-labelledby="cycle-h">
        <h2 id="cycle-h" className="font-display text-base font-semibold">Цикл</h2>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">Старт мезоцикла <input type="date" value={settings.cycleStart} onChange={(e) => e.target.value && setTrainingSetting("cycleStart", e.target.value)} className={cls} /></label>
          <div className="flex items-center gap-2">Номер мезоцикла
            <span role="group" aria-label="Номер мезоцикла" className="inline-flex items-center rounded-md border border-border bg-surface-1">
              <button type="button" onClick={() => setTrainingSetting("mesocycle", Math.max(1, settings.mesocycle - 1))} aria-label="Меньше" className="px-2 py-1.5 text-text-muted hover:text-text disabled:opacity-40" disabled={settings.mesocycle <= 1}><Minus className="size-4" /></button>
              <span className="min-w-8 text-center font-display font-semibold tnum" aria-live="polite">{settings.mesocycle}</span>
              <button type="button" onClick={() => setTrainingSetting("mesocycle", Math.min(30, settings.mesocycle + 1))} aria-label="Больше" className="px-2 py-1.5 text-text-muted hover:text-text disabled:opacity-40" disabled={settings.mesocycle >= 30}><Plus className="size-4" /></button>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" onClick={async () => { if (confirm(`Начать мезоцикл ${settings.mesocycle + 1} с сегодняшнего дня (${todayISO()})? Номер недели начнёт считаться заново.`)) { await startNewMesocycle(settings.mesocycle); setMsg(`Мезоцикл ${settings.mesocycle + 1} начат с ${todayISO()}.`); } }}><RotateCcw className="size-4" /> Начать новый мезоцикл сегодня</Button>
          <span className="text-xs text-text-subtle">Увеличь номер, когда закончишь шестинедельный блок: старт цикла станет сегодняшним днём.</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-text-muted">Дни тренировок:</span>
          {DAYS.map((d, i) => <button key={d} type="button" aria-pressed={settings.trainingDays.includes(i + 1)} onClick={() => toggleDay(i + 1)} className={cx("rounded-pill border px-3 py-1 text-xs font-medium", settings.trainingDays.includes(i + 1) ? "border-accent bg-accent text-accent-fg" : "border-border bg-surface-2 text-text-muted")}>{d}</button>)}
          <span className="text-xs text-text-subtle">план — 3 в неделю (A → B → C); эти дни попадают в «Мой день» и календарь</span>
        </div>
      </section>
      <section className="surface space-y-3 p-4" aria-labelledby="body-h">
        <h2 id="body-h" className="font-display text-base font-semibold">Тело и питание</h2>
        <div className="flex flex-wrap gap-4 text-sm">
          {([["weightKg", "Вес, кг"], ["bodyFatPct", "Жир, %"], ["heightCm", "Рост, см"], ["activityFactor", "Активность"], ["surplusPct", "Профицит, %"]] as const).map(([k, l]) => (
            <label key={k} className="flex flex-col gap-1 text-xs text-text-muted">{l}<input inputMode="decimal" defaultValue={settings[k]} onBlur={(e) => { const v = num(e.target.value); if (Number.isFinite(v)) setTrainingSetting(k, v); }} className={cls} /></label>
          ))}
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.timerSound} onChange={(e) => setTrainingSetting("timerSound", e.target.checked)} className="accent-[var(--color-accent)]" /> звук таймера</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.timerVibrate} onChange={(e) => setTrainingSetting("timerVibrate", e.target.checked)} className="accent-[var(--color-accent)]" /> вибрация</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.gymReminder} onChange={(e) => setTrainingSetting("gymReminder", e.target.checked)} className="accent-[var(--color-accent)]" /> напоминать «в зал» за 15 мин до окна между парами</label>
        </div>
      </section>
      <section className="surface space-y-2 p-4" aria-labelledby="sw-h">
        <h2 id="sw-h" className="font-display text-base font-semibold">Стартовые веса</h2>
        <p className="text-xs text-text-muted">Перекрывают значения плана до первой записанной тренировки. Пусто — берётся из плана.</p>
        <div className="grid gap-x-6 gap-y-1 text-sm md:grid-cols-2">
          {ALL_EXERCISES.map((ex) => (
            <label key={ex.id} className="flex items-center justify-between gap-2 py-0.5"><span className="truncate">{ex.name}</span>
              <input inputMode="decimal" defaultValue={settings.startWeights[ex.id] ?? ""} placeholder={ex.startWeight === null ? "по ощущению" : String(ex.startWeight)} onBlur={(e) => { const v = e.target.value.trim(); const next = { ...settings.startWeights }; if (!v) delete next[ex.id]; else next[ex.id] = num(v); setTrainingSetting("startWeights", next); }} className={cx(cls, "w-24 shrink-0")} />
            </label>
          ))}
        </div>
      </section>
      <section className="surface space-y-2 p-4" aria-labelledby="imp-h">
        <h2 id="imp-h" className="font-display text-base font-semibold">Перенос из приложения «Массанабор»</h2>
        <p className="text-xs text-text-muted">В старом приложении: Настройки → «Скачать бэкап» (JSON). Тренировки и подходы сольются без дублей, настройки перенесутся.</p>
        <Button onClick={() => input.current?.click()}><HardDriveUpload className="size-4" /> Загрузить бэкап</Button>
        <input ref={input} type="file" accept="application/json" className="sr-only" aria-label="Файл бэкапа" onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
        {msg && <p className="text-sm text-text-muted">{msg}</p>}
      </section>
    </div>
  );
}
