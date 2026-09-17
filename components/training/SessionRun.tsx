"use client";
import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Square, Trash2 } from "lucide-react";
import { Button, Checkbox, cx } from "@/components/ui/primitives";
import { fmtDay, todayISO } from "@/lib/domain/dates";
import { useTraining } from "@/components/training/TrainingShell";
import type { TrainingSession, TrainingSet } from "@/lib/db/types";
import { DAY_BY_ID, type Exercise } from "@/lib/training/data/program";
import { addSet, discardSession, finishSession, removeSet, updateSet, useSessionSets } from "@/lib/training/store";
import { plannedRir, restAfterSet, suggestWeight, tonnage } from "@/lib/training/training";

/** Таймер отдыха: запускается при отметке подхода, звук/вибрация по настройкам. */
function useRestTimer(sound: boolean, vibrate: boolean, volume: number) {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => {
      const l = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      setLeft(l);
      if (l === 0) {
        clearInterval(id); setEndsAt(null);
        if (vibrate) navigator.vibrate?.([200, 100, 200]);
        if (sound) { try { const ctx = new AudioContext(); const o = ctx.createOscillator(); const g = ctx.createGain(); g.gain.value = 0.2 * volume; o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.35); } catch {} }
      }
    }, 250);
    return () => clearInterval(id);
  }, [endsAt, sound, vibrate, volume]);
  return { left, total, running: endsAt !== null, start: (sec: number) => { if (sec <= 0) return; setTotal(sec); setLeft(sec); setEndsAt(Date.now() + sec * 1000); }, stop: () => setEndsAt(null) };
}

export function SessionRun({ session }: { session: TrainingSession }) {
  const { settings, history, week } = useTraining();
  const sets = useSessionSets(session.id);
  const timer = useRestTimer(settings.timerSound, settings.timerVibrate, settings.timerVolume);
  const [finishing, setFinishing] = useState(false);
  const [feeling, setFeeling] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const day = DAY_BY_ID[session.day];
  const byEx = useMemo(() => { const m = new Map<string, TrainingSet[]>(); for (const s of sets) m.set(s.exerciseId, [...(m.get(s.exerciseId) ?? []), s].sort((a, b) => a.setIndex - b.setIndex)); return m; }, [sets]);
  const done = sets.filter((s) => s.done).length;
  const started = new Date(session.startedAt);
  const markDone = async (s: TrainingSet, ex: Exercise, on: boolean) => {
    await updateSet(s.id, { done: on ? 1 : 0 });
    if (on) timer.start(restAfterSet(ex));
  };
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold md:text-3xl">{day.title} · неделя {session.week}</h1>
          <p className="text-sm text-text-muted">{day.subtitle} · {session.date !== todayISO() ? <span className="text-caution-fg">за {fmtDay(session.date, "d MMM")} · </span> : null}начало {started.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })} · {done} / {sets.length} подходов · тоннаж {Math.round(tonnage(sets))} кг</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => confirm("Удалить эту тренировку без сохранения?") && discardSession(session.id)}><Trash2 className="size-4" /> Отменить</Button>
          <Button variant="primary" onClick={() => setFinishing(true)}><Check className="size-4" /> Завершить</Button>
        </div>
      </header>

      {timer.running && (
        <div className="glass sticky top-20 z-[var(--z-sticky)] flex items-center gap-3 px-4 py-2.5" role="timer" aria-live="polite">
          <span className="caps text-text-muted">Отдых</span>
          <span className="font-display text-2xl font-bold tnum">{Math.floor(timer.left / 60)}:{String(timer.left % 60).padStart(2, "0")}</span>
          <div className="relative h-1.5 flex-1 overflow-hidden rounded-pill bg-surface-3"><div className="absolute inset-y-0 left-0 rounded-pill bg-accent transition-[width] duration-300" style={{ width: `${(1 - timer.left / Math.max(1, timer.total)) * 100}%` }} /></div>
          <button type="button" onClick={timer.stop} aria-label="Остановить таймер" className="text-text-muted hover:text-text"><Square className="size-4" /></button>
        </div>
      )}

      <div className="space-y-3">
        {day.exercises.map((ex) => {
          const list = byEx.get(ex.id) ?? [];
          const sug = suggestWeight(ex, history.get(ex.id) ?? [], week, settings.startWeights[ex.id] ?? null);
          const exDone = list.length > 0 && list.every((s) => s.done);
          return (
            <section key={ex.id} className={cx("surface p-3", exDone && "opacity-75")} aria-labelledby={`ex-${ex.id}`}>
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h2 id={`ex-${ex.id}`} className="font-display text-base font-semibold"><span className="mr-1.5 text-text-subtle">{ex.order}</span>{ex.name}</h2>
                <span className="text-xs text-text-muted">{ex.repMin}–{ex.repMax} повт · RIR {plannedRir(ex, week)} · отдых {ex.restSec} с · цель <span className="font-semibold text-text tnum">{sug.weight ?? "—"} кг</span></span>
              </div>
              {ex.note && <p className="mb-2 text-xs text-text-subtle">{ex.note}</p>}
              <div className="grid grid-cols-[28px_1fr_1fr_64px_32px_28px] items-center gap-x-2 gap-y-1 text-sm">
                <div className="caps text-text-subtle">#</div><div className="caps text-text-subtle">кг</div><div className="caps text-text-subtle">повт</div><div className="caps text-text-subtle">RIR</div><div /><div />
                {list.map((s, i) => (
                  <SetRow key={s.id} s={s} index={i + 1} prev={list[i - 1]} suggested={sug.weight} onDone={(on) => markDone(s, ex, on)} />
                ))}
              </div>
              <button type="button" onClick={() => addSet(session.id, ex.id, plannedRir(ex, week))} className="mt-2 inline-flex items-center gap-1 text-xs text-text-muted hover:text-text"><Plus className="size-3" /> подход</button>
            </section>
          );
        })}
      </div>

      {finishing && (
        <div className="fixed inset-0 z-[var(--z-dialog)] grid place-items-center bg-bg-0/60 p-4" role="dialog" aria-modal="true" aria-label="Завершить тренировку" onClick={() => setFinishing(false)}>
          <div className="glass w-full max-w-md space-y-4 p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-xl font-semibold">Как прошло?</h2>
            <div role="radiogroup" aria-label="Самочувствие" className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => <button key={n} role="radio" aria-checked={feeling === n} onClick={() => setFeeling(n)} className={cx("size-11 rounded-md border text-lg", feeling === n ? "border-accent bg-accent text-accent-fg" : "border-border bg-surface-1 hover:border-accent")}>{["😵", "😕", "😐", "🙂", "🔥"][n - 1]}</button>)}
            </div>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Заметка: что болело, что заменил, ощущения" className="w-full rounded-md border border-border bg-surface-1 px-3 py-2 text-sm outline-none focus:border-accent" />
            <p className="text-xs text-text-muted">{done} из {sets.length} подходов отмечено · тоннаж {Math.round(tonnage(sets))} кг</p>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setFinishing(false)}>Ещё не всё</Button><Button variant="primary" onClick={() => finishSession(session.id, feeling, note)}>Сохранить</Button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function SetRow({ s, index, prev, suggested, onDone }: { s: TrainingSet; index: number; prev?: TrainingSet; suggested: number | null; onDone: (on: boolean) => void }) {
  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
  const ph = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  const cls = "w-full rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm tnum outline-none focus:border-accent disabled:opacity-60";
  return (
    <>
      <div className="tnum text-text-muted">{index}</div>
      <input inputMode="decimal" aria-label={`Вес, подход ${index}`} defaultValue={ph(s.weight)} placeholder={ph(prev?.weight ?? suggested)} onBlur={(e) => { const v = num(e.target.value); if (v !== s.weight) updateSet(s.id, { weight: v }); }} className={cls} />
      <input inputMode="numeric" aria-label={`Повторы, подход ${index}`} defaultValue={ph(s.reps)} placeholder={ph(prev?.reps)} onBlur={(e) => { const v = num(e.target.value); if (v !== s.reps) updateSet(s.id, { reps: v }); }} className={cls} />
      <input inputMode="numeric" aria-label={`RIR, подход ${index}`} defaultValue={ph(s.rir)} onBlur={(e) => { const v = num(e.target.value); if (v !== s.rir) updateSet(s.id, { rir: v }); }} className={cls} />
      <Checkbox checked={s.done === 1} onChange={() => onDone(!s.done)} label={`Подход ${index} выполнен`} />
      <button type="button" onClick={() => removeSet(s.id)} aria-label={`Удалить подход ${index}`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button>
    </>
  );
}
