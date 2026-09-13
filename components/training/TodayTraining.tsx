"use client";
import { useState } from "react";
import { Play, Timer } from "lucide-react";
import { Button, KpiTile, cx } from "@/components/ui/primitives";
import { Plates } from "@/components/three/Plates";
import { Hero } from "@/components/shell/Hero";
import { Tilt } from "@/components/three/Tilt";
import { SessionRun } from "@/components/training/SessionRun";
import { useTraining } from "@/components/training/TrainingShell";
import type { TrainingDayId } from "@/lib/db/types";
import { todayISO } from "@/lib/domain/dates";
import { DAY_BY_ID, DAY_ORDER } from "@/lib/training/data/program";
import { MESOCYCLE_WEEKS } from "@/lib/training/data/mesocycle";
import { startSession, useActiveSession } from "@/lib/training/store";
import { dayDurationMin, daySetCount, daysLeftInCycle, nextDayId, plannedRir, plannedSets, suggestWeight } from "@/lib/training/training";

const fmtKg = (n: number | null) => (n === null ? "—" : `${Number.isInteger(n) ? n : n.toFixed(1).replace(".", ",")} кг`);

export function TodayTraining() {
  const { ready, settings, sessions, week, plan, toNextWeek, history } = useTraining();
  const active = useActiveSession();
  const [pick, setPick] = useState<TrainingDayId | null>(null);
  if (!ready) return <div className="space-y-5"><Hero art={<Plates size={72} className="hidden sm:block" />}><h1 className="font-display text-2xl font-bold md:text-3xl">Тренировки</h1><p className="text-sm text-text-muted">Мезоцикл набора массы — загружаем дневник…</p></Hero><div className="h-96 animate-pulse rounded-lg bg-surface-2" /></div>;
  if (active) return <SessionRun session={active} />;
  const finished = sessions.filter((s) => s.finishedAt !== null);
  const dayId = pick ?? nextDayId(finished);
  const day = DAY_BY_ID[dayId];
  const daysLeft = daysLeftInCycle(settings, todayISO());
  return (
    <div className="space-y-5">
      <Hero art={<Plates size={72} className="hidden sm:block" />}>
        <h1 className="font-display text-2xl font-bold md:text-3xl">Тренировки</h1>
        <p className="text-sm text-text-muted">Неделя {week} из {MESOCYCLE_WEEKS} · мезоцикл {settings.mesocycle} · следующая — {day.title}{plan.isDeload ? " · разгрузка" : ""}</p>
      </Hero>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Мезоцикл">
        <Tilt><KpiTile label="Неделя" value={`${week} / ${MESOCYCLE_WEEKS}`} hint={plan.isDeload ? "разгрузка" : `${plan.volume.toLowerCase()}`} gold={plan.isDeload} /></Tilt>
        <Tilt><KpiTile label="RIR" value={`${plan.rirBase} / ${plan.rirIso}`} hint="база / изоляция" /></Tilt>
        <Tilt><KpiTile label="До след. недели" value={toNextWeek} hint={toNextWeek === 1 ? "тренировка" : "тренировки"} /></Tilt>
        <Tilt><KpiTile label="Дней в цикле" value={daysLeft} hint={`старт ${settings.cycleStart}`} /></Tilt>
      </section>
      <div className="surface p-4">
        <div className="caps text-text-muted">Неделя {week} · что делать</div>
        <p className="mt-1 text-sm">{plan.what}</p>
        <p className="mt-1 text-xs text-text-subtle">Вес: {plan.weight.toLowerCase()} · ощущения: {plan.feel.toLowerCase()}</p>
      </div>

      <section className="space-y-3" aria-labelledby="next-h">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="next-h" className="font-display text-xl font-semibold">{day.title} · {day.subtitle}</h2>
            <p className="text-sm text-text-muted"><Timer className="mr-1 inline size-3.5" />~{dayDurationMin(dayId, week)} мин · {daySetCount(dayId, week)} рабочих подходов · {finished.length ? `следующий по ротации после ${finished[finished.length - 1].day}` : "первая тренировка цикла"}</p>
          </div>
          <div className="flex items-center gap-2">
            <div role="radiogroup" aria-label="День" className="inline-flex rounded-pill border border-border bg-surface-2 p-0.5 text-xs">
              {DAY_ORDER.map((d) => <button key={d} role="radio" aria-checked={dayId === d} onClick={() => setPick(d)} className={cx("rounded-pill px-3 py-1 font-medium", dayId === d ? "bg-accent text-accent-fg" : "text-text-muted")}>{d}</button>)}
            </div>
            <Button variant="primary" onClick={() => startSession(dayId, week)}><Play className="size-4" /> Начать</Button>
          </div>
        </div>
        <ol className="surface divide-y divide-border">
          {day.exercises.map((ex) => {
            const sug = suggestWeight(ex, history.get(ex.id) ?? [], week, settings.startWeights[ex.id] ?? null);
            return (
              <li key={ex.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="w-5 text-right tnum text-text-subtle">{ex.order}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{ex.name}</span>{ex.supersetWith && <span className="rounded-sm bg-surface-3 px-1.5 text-[11px] text-text-muted">суперсет с №{ex.supersetWith}</span>}</div>
                  <div className="text-xs text-text-muted">{plannedSets(ex, week)} × {ex.repMin}–{ex.repMax} · RIR {plannedRir(ex, week)} · отдых {ex.restSec} с{ex.note ? ` · ${ex.note}` : ""}</div>
                </div>
                <div className="text-right">
                  <div className={cx("font-display font-semibold tnum", sug.bumped && "text-gold-text")}>{fmtKg(sug.weight)}{ex.weightNote ? <span className="ml-1 text-[11px] font-normal text-text-subtle">{ex.weightNote}</span> : null}</div>
                  <div className="max-w-56 text-[11px] text-text-subtle">{sug.reason}</div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
