"use client";
import { useMemo, useState } from "react";
import { ChevronDown, Scale, Trash2 } from "lucide-react";
import { Button, EmptyState, cx } from "@/components/ui/primitives";
import { useTraining } from "@/components/training/TrainingShell";
import { fmtDay, todayISO } from "@/lib/domain/dates";
import { DAY_BY_ID, findExercise } from "@/lib/training/data/program";
import { deleteSession, putBodyWeight, useBodyWeights } from "@/lib/training/store";
import { bestE1RM, tonnage } from "@/lib/training/training";
import { Body } from "@/components/training/Body";

const FEEL = ["😵", "😕", "😐", "🙂", "🔥"];

export function Diary() {
  const { ready, sessions, sets } = useTraining();
  const weights = useBodyWeights();
  const [open, setOpen] = useState<number | null>(null);
  const [kg, setKg] = useState("");
  const bySession = useMemo(() => { const m = new Map<number, typeof sets>(); for (const s of sets) m.set(s.sessionId, [...(m.get(s.sessionId) ?? []), s]); return m; }, [sets]);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const finished = [...sessions].filter((s) => s.finishedAt !== null).sort((a, b) => (a.date < b.date ? 1 : -1));
  const last = weights[weights.length - 1];
  const weekAgo = weights.filter((w) => w.date >= (last ? addDaysISO(last.date, -7) : "")).map((w) => w.kg);
  const avg = weekAgo.length ? weekAgo.reduce((a, b) => a + b, 0) / weekAgo.length : null;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className="space-y-3" aria-labelledby="diary-h">
        <h2 id="diary-h" className="font-display text-xl font-semibold">Тренировки · {finished.length}</h2>
        {finished.length === 0 ? <EmptyState title="Пока пусто" hint="Первая тренировка появится здесь после «Завершить»." /> : (
          <div className="surface divide-y divide-border">
            {finished.map((s) => {
              const list = bySession.get(s.id) ?? [];
              const ton = tonnage(list);
              const isOpen = open === s.id;
              const byEx = new Map<string, typeof list>(); for (const x of list) byEx.set(x.exerciseId, [...(byEx.get(x.exerciseId) ?? []), x]);
              return (
                <div key={s.id}>
                  <button type="button" onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-surface-2">
                    <span className="w-24 tnum text-text-muted">{fmtDay(s.date, "d MMM")}</span>
                    <span className="font-display font-semibold">{DAY_BY_ID[s.day].title}</span>
                    <span className="text-xs text-text-muted">нед. {s.week}</span>
                    <span className="ml-auto tnum text-text-muted">{list.filter((x) => x.done).length} подх · {Math.round(ton)} кг</span>
                    <span>{s.feeling ? FEEL[s.feeling - 1] : ""}</span>
                    <ChevronDown className={cx("size-4 text-text-subtle transition-transform", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <div className="space-y-2 bg-bg-1/40 px-4 pb-3 pt-1 text-sm">
                      {s.note && <p className="text-xs text-text-muted">«{s.note}»</p>}
                      {[...byEx.entries()].map(([exId, rows]) => {
                        const ex = findExercise(exId); const e1 = bestE1RM(rows);
                        return <div key={exId} className="flex flex-wrap items-baseline gap-2"><span className="w-56 truncate font-medium">{ex?.name ?? exId}</span><span className="tnum text-text-muted">{rows.sort((a, b) => a.setIndex - b.setIndex).map((r) => `${r.weight ?? "—"}×${r.reps ?? "—"}`).join(" · ")}</span>{e1 && <span className="ml-auto text-xs text-text-subtle">e1RM {Math.round(e1)} кг</span>}</div>;
                      })}
                      <Button variant="ghost" size="sm" onClick={() => confirm("Удалить тренировку из дневника?") && deleteSession(s.id)}><Trash2 className="size-4" /> Удалить</Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      <section className="space-y-3" aria-labelledby="bw-h">
        <h2 id="bw-h" className="font-display text-xl font-semibold"><Scale className="mr-1.5 inline size-5" />Вес тела</h2>
        <form onSubmit={(e) => { e.preventDefault(); const v = parseFloat(kg.replace(",", ".")); if (v > 30 && v < 250) { putBodyWeight(todayISO(), v); setKg(""); } }} className="surface flex items-center gap-2 p-3">
          <input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="утром натощак, кг" aria-label="Вес сегодня" className="w-40 rounded-md border border-border bg-surface-1 px-3 py-2 text-sm tnum outline-none focus:border-accent" />
          <Button type="submit" variant="primary" size="sm" disabled={!kg}>Записать</Button>
          <span className="ml-auto text-xs text-text-muted">{avg ? `среднее за 7 дн: ${avg.toFixed(1)} кг` : "смотри на среднее за неделю, не на день"}</span>
        </form>
        <ul className="surface divide-y divide-border text-sm">
          {[...weights].reverse().slice(0, 14).map((w) => <li key={w.date} className="flex justify-between px-4 py-1.5"><span className="text-text-muted">{fmtDay(w.date, "EEEEEE, d MMM")}</span><span className="tnum">{w.kg.toFixed(1)} кг</span></li>)}
          {weights.length === 0 && <li className="px-4 py-3 text-xs text-text-subtle">Записей нет. Цель набора: +0,2–0,35 кг в неделю.</li>}
        </ul>
      </section>
      <Body />
    </div>
  );
}
function addDaysISO(d: string, n: number) { const t = new Date(d); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); }
