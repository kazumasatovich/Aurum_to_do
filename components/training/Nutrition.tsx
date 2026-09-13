"use client";
import { useMemo } from "react";
import { Droplets } from "lucide-react";
import { Checkbox, KpiTile, cx } from "@/components/ui/primitives";
import { useTraining } from "@/components/training/TrainingShell";
import { todayISO } from "@/lib/domain/dates";
import { GAIN_RATE, MEALS, NUTRITION_RULES, RATION, RATION_NOTE, energyBalance, sumMacros } from "@/lib/training/data/nutrition";
import { updateNutrition, useNutritionDay } from "@/lib/training/store";

export function Nutrition() {
  const { ready, settings } = useTraining();
  const today = todayISO();
  const day = useNutritionDay(today);
  const eaten = useMemo(() => new Set(day?.eaten ?? []), [day]);
  const energy = energyBalance(settings.weightKg, settings.bodyFatPct, settings.activityFactor, settings.surplusPct);
  const planned = sumMacros(RATION);
  const done = sumMacros(RATION.filter((f) => eaten.has(f.id)));
  const total = done.kcal + (day?.extraKcal ?? 0);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const toggle = (id: string) => { const next = new Set(eaten); if (next.has(id)) next.delete(id); else next.add(id); updateNutrition(today, { eaten: [...next] }); };
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Энергобаланс">
        <KpiTile label="Цель, ккал" value={Math.round(energy.target)} hint={`поддержание ${Math.round(energy.maintenance)} + ${settings.surplusPct}%`} />
        <KpiTile label="Съедено" value={Math.round(total)} hint={`рацион ${Math.round(done.kcal)} + вне плана ${day?.extraKcal ?? 0}`} gold={total >= energy.target * 0.95 && total <= energy.target * 1.1} className={total > energy.target * 1.15 ? "border-danger-fg/40" : undefined} />
        <KpiTile label="Белок" value={`${Math.round(done.protein)} / ${Math.round(planned.protein)} г`} hint="4 приёма по 35–45 г" />
        <KpiTile label="Вода" value={`${day?.water ?? 0} л`} hint="цель 2,5–3 л" />
      </section>
      <p className="text-xs text-text-subtle">Кэтч-Макардл: тощая масса {energy.leanMass.toFixed(1)} кг → BMR {Math.round(energy.bmr)} ккал · рацион плана: {Math.round(planned.kcal)} ккал · Б {Math.round(planned.protein)} / Ж {Math.round(planned.fat)} / У {Math.round(planned.carbs)} г. {RATION_NOTE}</p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="space-y-3" aria-labelledby="ration-h">
          <h2 id="ration-h" className="font-display text-xl font-semibold">Рацион на сегодня</h2>
          {MEALS.map((m) => {
            const items = RATION.filter((f) => f.meal === m.id);
            return (
              <div key={m.id} className="surface p-3">
                <div className="mb-2 flex items-baseline justify-between"><h3 className="font-display font-semibold">{m.name}</h3><span className="text-xs text-text-subtle">{m.hint}</span></div>
                <ul className="divide-y divide-border">
                  {items.map((f) => (
                    <li key={f.id} className={cx("flex items-center gap-3 py-1.5 text-sm", eaten.has(f.id) && "text-text-muted")}>
                      <Checkbox checked={eaten.has(f.id)} onChange={() => toggle(f.id)} label={f.name} />
                      <span className={cx("flex-1", eaten.has(f.id) && "line-through")}>{f.name} <span className="text-xs text-text-subtle">{f.amount} {f.unit}{f.added ? " · добавлено" : ""}</span></span>
                      <span className="text-xs tnum text-text-muted">{f.kcal} ккал · Б {f.protein}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          <div className="surface flex flex-wrap items-center gap-3 p-3 text-sm">
            <label className="flex items-center gap-2">Вне плана, ккал <input inputMode="numeric" defaultValue={day?.extraKcal || ""} placeholder="0" onBlur={(e) => updateNutrition(today, { extraKcal: Number(e.target.value) || 0 })} className="w-24 rounded-md border border-border bg-surface-1 px-2 py-1.5 tnum outline-none focus:border-accent" /></label>
            <label className="flex items-center gap-2"><Droplets className="size-4 text-info-fg" />Вода, л <input inputMode="decimal" defaultValue={day?.water || ""} placeholder="0" onBlur={(e) => updateNutrition(today, { water: Number(e.target.value.replace(",", ".")) || 0 })} className="w-20 rounded-md border border-border bg-surface-1 px-2 py-1.5 tnum outline-none focus:border-accent" /></label>
          </div>
        </section>
        <section className="space-y-3" aria-labelledby="rules-h">
          <h2 id="rules-h" className="font-display text-xl font-semibold">Правила набора</h2>
          <div className="surface divide-y divide-border">
            {NUTRITION_RULES.map((r) => <div key={r.title} className="px-4 py-2.5 text-sm"><div className="font-medium">{r.title}</div><div className="text-xs text-text-muted">{r.text}</div></div>)}
            <div className="px-4 py-2.5 text-xs text-text-subtle">Целевой темп: +{GAIN_RATE.min}–{GAIN_RATE.max} кг в неделю.</div>
          </div>
        </section>
      </div>
    </div>
  );
}
