"use client";
import { useMemo } from "react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { ChartFrame } from "@/components/finance/ChartFrame";
import { EmptyState, cx } from "@/components/ui/primitives";
import { useTraining } from "@/components/training/TrainingShell";
import { addISODays, fmtDay, mondayOf, todayISO } from "@/lib/domain/dates";
import { MUSCLES } from "@/lib/training/data/muscles";
import { findExercise } from "@/lib/training/data/program";
import { movingAverage } from "@/lib/training/history";
import { useBodyWeights } from "@/lib/training/store";
import { bestE1RM, plannedVolumeByMuscle, volumeByMuscle, volumeStatus } from "@/lib/training/training";

const KEY_LIFTS = ["a1-bench", "b1-squat", "c1-ohp", "b2-deadlift"]; // основные — если id отличаются, покажем те, что есть
const tooltipStyle = { background: "var(--color-surface-3)", border: "1px solid var(--color-border-strong)", borderRadius: 12, color: "var(--color-text)", fontSize: 12 };

export function Progress() {
  const { ready, sessions, sets, week } = useTraining();
  const weights = useBodyWeights();
  const today = todayISO();
  const monday = mondayOf(today), sunday = addISODays(monday, 6);
  const weekSets = useMemo(() => { const ids = new Set(sessions.filter((s) => s.finishedAt && s.date >= monday && s.date <= sunday).map((s) => s.id)); return sets.filter((s) => ids.has(s.sessionId)); }, [sessions, sets, monday, sunday]);
  const vol = volumeByMuscle(weekSets);
  const planned = plannedVolumeByMuscle(week);
  const e1 = useMemo(() => {
    const finished = sessions.filter((s) => s.finishedAt).sort((a, b) => (a.date < b.date ? -1 : 1));
    const bySession = new Map<number, typeof sets>(); for (const s of sets) bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s]);
    const ids = [...new Set(sets.map((s) => s.exerciseId))].filter((id) => KEY_LIFTS.includes(id) || findExercise(id)?.order === 1).slice(0, 4);
    return ids.map((id) => ({ id, name: findExercise(id)?.name ?? id, points: finished.map((s) => ({ date: fmtDay(s.date, "d.MM"), v: bestE1RM((bySession.get(s.id) ?? []).filter((x) => x.exerciseId === id && x.done)) })).filter((p) => p.v).map((p) => ({ ...p, v: Math.round(p.v!) })) })).filter((x) => x.points.length);
  }, [sessions, sets]);
  const bw = useMemo(() => { const ma = movingAverage(weights.map((w) => w.kg), 7); return weights.map((w, i) => ({ date: fmtDay(w.date, "d.MM"), kg: w.kg, avg: ma[i] ? Math.round(ma[i]! * 10) / 10 : null })); }, [weights]);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  return (
    <div className="space-y-5">
      <ChartFrame title="Объём за неделю по группам" subtitle={`выполненные рабочие подходы · план недели ${week} · целевой коридор из плана`} table={{ head: ["Группа", "Сделано", "План", "Коридор"], rows: MUSCLES.map((m) => [m.name, vol[m.id] ?? 0, planned[m.id] ?? 0, `${m.min}–${m.max}`]) }}>
        <ul className="space-y-2">
          {MUSCLES.map((m) => {
            const v = vol[m.id] ?? 0, p = planned[m.id] ?? 0, max = Math.max(m.max, p, v, 1);
            const st = volumeStatus(v, m.min, m.max);
            return (
              <li key={m.id} className="grid grid-cols-[96px_1fr_72px] items-center gap-2 text-sm">
                <span className="truncate">{m.short}</span>
                <div className="relative h-3 rounded-pill bg-surface-3" role="img" aria-label={`${m.name}: ${v} из ${p} подходов, коридор ${m.min}–${m.max}`}>
                  <div className="absolute inset-y-0 rounded-pill bg-ok-bg" style={{ left: `${(m.min / max) * 100}%`, width: `${((m.max - m.min) / max) * 100}%` }} />
                  <div className="absolute inset-y-0.5 left-0 rounded-pill" style={{ width: `${(v / max) * 100}%`, background: st === "ok" ? "var(--color-chart-savings)" : st === "low" ? "var(--color-chart-wants)" : "var(--color-danger-fg)" }} />
                  <div className="absolute inset-y-0 w-px bg-text" style={{ left: `${(p / max) * 100}%` }} aria-hidden />
                </div>
                <span className={cx("text-right text-xs tnum", st === "ok" ? "text-ok-fg" : st === "low" ? "text-warning-fg" : "text-danger-fg")}>{v} / {p}</span>
              </li>
            );
          })}
        </ul>
      </ChartFrame>
      <div className="grid gap-4 lg:grid-cols-2">
        {e1.length === 0 ? <EmptyState title="Нет данных по силе" hint="После двух-трёх тренировок здесь появится оценочный 1ПМ по Эпли." /> : e1.map((x) => (
          <ChartFrame key={x.id} title={`e1RM · ${x.name}`} subtitle="оценочный максимум по Эпли: вес × (1 + повторы/30)" table={{ head: ["Дата", "e1RM, кг"], rows: x.points.map((p) => [p.date, p.v]) }}>
            <div className="h-40"><ResponsiveContainer><LineChart data={x.points} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--color-chart-grid)" /><XAxis dataKey="date" tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis width={36} tick={{ fill: "var(--color-text-subtle)", fontSize: 10 }} axisLine={false} tickLine={false} domain={["dataMin - 5", "dataMax + 5"]} />
              <Tooltip contentStyle={tooltipStyle} /><Line type="monotone" dataKey="v" name="e1RM" stroke="var(--color-chart-1)" strokeWidth={2} dot={{ r: 3, fill: "var(--color-chart-1)", strokeWidth: 0 }} isAnimationActive={false} />
            </LineChart></ResponsiveContainer></div>
          </ChartFrame>
        ))}
      </div>
      <ChartFrame title="Вес тела" subtitle="точки — утренний вес, линия — среднее за 7 дней" table={{ head: ["Дата", "кг", "среднее 7д"], rows: bw.map((p) => [p.date, p.kg, p.avg ?? "—"]) }}>
        {bw.length < 2 ? <p className="py-8 text-center text-sm text-text-muted">Записывай вес в «Дневнике» — тренд появится после двух записей.</p> : (
          <div className="h-44"><ResponsiveContainer><LineChart data={bw} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-chart-grid)" /><XAxis dataKey="date" tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis width={36} tick={{ fill: "var(--color-text-subtle)", fontSize: 10 }} axisLine={false} tickLine={false} domain={["dataMin - 1", "dataMax + 1"]} />
            <Tooltip contentStyle={tooltipStyle} /><Line type="monotone" dataKey="kg" name="кг" stroke="var(--color-chart-plan)" strokeWidth={1} dot={{ r: 2.5, fill: "var(--color-text-muted)", strokeWidth: 0 }} isAnimationActive={false} /><Line type="monotone" dataKey="avg" name="среднее 7д" stroke="var(--color-chart-3)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
          </LineChart></ResponsiveContainer></div>
        )}
      </ChartFrame>
    </div>
  );
}
