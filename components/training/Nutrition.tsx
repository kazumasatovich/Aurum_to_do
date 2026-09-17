"use client";
import { useMemo, useState } from "react";
import { Check, Droplets, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button, Checkbox, KpiTile, cx } from "@/components/ui/primitives";
import { useTraining } from "@/components/training/TrainingShell";
import { todayISO } from "@/lib/domain/dates";
import { GAIN_RATE, MEALS, NUTRITION_RULES, RATION_NOTE, energyBalance, sumMacros, type FoodItem, type MealId } from "@/lib/training/data/nutrition";
import { removeFood, resetRation, updateNutrition, upsertFood, useNutritionDay, useRation } from "@/lib/training/store";

const num = (v: string) => Number(String(v).replace(",", ".")) || 0;
const UNITS = ["г", "мл", "шт"] as const;
const unitOf = (v: string): FoodItem["unit"] => (UNITS.includes(v.trim() as (typeof UNITS)[number]) ? (v.trim() as FoodItem["unit"]) : "г");
const FIELDS: { key: "amount" | "kcal" | "protein" | "fat" | "carbs"; label: string; w: string }[] = [{ key: "amount", label: "порция", w: "w-16" }, { key: "kcal", label: "ккал", w: "w-16" }, { key: "protein", label: "Б", w: "w-14" }, { key: "fat", label: "Ж", w: "w-14" }, { key: "carbs", label: "У", w: "w-14" }];

export function Nutrition() {
  const { ready, settings } = useTraining();
  const today = todayISO();
  const day = useNutritionDay(today);
  const ration = useRation();
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState<{ meal: MealId; name: string; amount: string; unit: string; kcal: string; protein: string; fat: string; carbs: string } | null>(null);
  const eaten = useMemo(() => new Set(day?.eaten ?? []), [day]);
  const energy = energyBalance(settings.weightKg, settings.bodyFatPct, settings.activityFactor, settings.surplusPct);
  const planned = sumMacros(ration);
  const done = sumMacros(ration.filter((f) => eaten.has(f.id)));
  const total = done.kcal + (day?.extraKcal ?? 0);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const toggle = (id: string) => { const next = new Set(eaten); if (next.has(id)) next.delete(id); else next.add(id); updateNutrition(today, { eaten: [...next] }); };
  const patch = (f: FoodItem, key: (typeof FIELDS)[number]["key"], v: string) => { const n = num(v); if (n !== f[key]) upsertFood({ ...f, [key]: n }); };
  const addDraft = async () => { if (!draft || !draft.name.trim()) return; await upsertFood({ id: `food-${Date.now().toString(36)}`, meal: draft.meal, name: draft.name.trim(), amount: num(draft.amount), unit: unitOf(draft.unit), kcal: num(draft.kcal), protein: num(draft.protein), fat: num(draft.fat), carbs: num(draft.carbs), added: true }); setDraft(null); };
  const cls = "rounded-md border border-border bg-surface-2 px-1.5 py-1 text-xs tnum text-text outline-none focus:border-accent";
  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Энергобаланс">
        <KpiTile label="Цель, ккал" value={Math.round(energy.target)} hint={`поддержание ${Math.round(energy.maintenance)} + ${settings.surplusPct}%`} />
        <KpiTile label="Съедено" value={Math.round(total)} hint={`рацион ${Math.round(done.kcal)} + вне плана ${day?.extraKcal ?? 0}`} gold={total >= energy.target * 0.95 && total <= energy.target * 1.1} className={total > energy.target * 1.15 ? "border-danger-fg/40" : undefined} />
        <KpiTile label="Белок" value={`${Math.round(done.protein)} / ${Math.round(planned.protein)} г`} hint="4 приёма по 35–45 г" />
        <KpiTile label="Вода" value={`${day?.water ?? 0} л`} hint="цель 2,5–3 л" />
      </section>
      <p className="text-xs text-text-subtle">Кэтч-Макардл: тощая масса {energy.leanMass.toFixed(1)} кг → BMR {Math.round(energy.bmr)} ккал · рацион: {Math.round(planned.kcal)} ккал · Б {Math.round(planned.protein)} / Ж {Math.round(planned.fat)} / У {Math.round(planned.carbs)} г{planned.kcal < energy.target * 0.95 ? <span className="text-caution-fg"> · рацион ниже цели на {Math.round(energy.target - planned.kcal)} ккал</span> : null}. {RATION_NOTE}</p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="space-y-3" aria-labelledby="ration-h">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="ration-h" className="font-display text-xl font-semibold">Рацион на сегодня</h2>
            <div className="flex gap-2">
              {edit && <Button size="sm" variant="ghost" onClick={() => confirm("Вернуть рацион из плана? Твои правки будут удалены.") && resetRation()}><RotateCcw className="size-4" /> Как в плане</Button>}
              <Button size="sm" variant={edit ? "primary" : "ghost"} onClick={() => { setEdit(!edit); setDraft(null); }} aria-pressed={edit}>{edit ? <><Check className="size-4" /> Готово</> : <><Pencil className="size-4" /> Изменить рацион</>}</Button>
            </div>
          </div>
          {MEALS.map((m) => {
            const items = ration.filter((f) => f.meal === m.id);
            const mm = sumMacros(items);
            return (
              <div key={m.id} className="surface p-3">
                <div className="mb-2 flex items-baseline justify-between gap-2"><h3 className="font-display font-semibold">{m.name} <span className="text-xs font-normal tnum text-text-muted">· {Math.round(mm.kcal)} ккал · Б {Math.round(mm.protein)}</span></h3><span className="text-xs text-text-subtle">{m.hint}</span></div>
                {edit ? (
                  <ul className="space-y-1">
                    {items.map((f) => (
                      <li key={f.id} className="flex flex-wrap items-center gap-1.5 rounded-md bg-surface-1 px-2 py-1.5 text-sm">
                        <input defaultValue={f.name} aria-label={`Название: ${f.name}`} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== f.name) upsertFood({ ...f, name: v }); }} className="min-w-36 flex-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-sm outline-none focus:border-accent" />
                        {FIELDS.map((fd) => <label key={fd.key} className="flex flex-col text-[10px] text-text-subtle">{fd.label}<input inputMode="decimal" defaultValue={f[fd.key]} aria-label={`${fd.label}: ${f.name}`} onBlur={(e) => patch(f, fd.key, e.target.value)} className={cx(cls, fd.w)} /></label>)}
                        <label className="flex flex-col text-[10px] text-text-subtle">ед.<select value={f.unit} aria-label={`Единица: ${f.name}`} onChange={(e) => upsertFood({ ...f, unit: unitOf(e.target.value) })} className={cx(cls, "w-14")}>{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</select></label>
                        <button type="button" onClick={() => removeFood(f.id)} aria-label={`Убрать ${f.name}`} className="ml-auto text-text-subtle hover:text-danger-fg"><Trash2 className="size-4" /></button>
                      </li>
                    ))}
                    {draft?.meal === m.id ? (
                      <li className="flex flex-wrap items-center gap-1.5 rounded-md border border-dashed border-accent/50 bg-surface-1 px-2 py-1.5 text-sm">
                        <input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Продукт" aria-label="Новый продукт" className="min-w-36 flex-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-sm outline-none focus:border-accent" />
                        {FIELDS.map((fd) => <label key={fd.key} className="flex flex-col text-[10px] text-text-subtle">{fd.label}<input inputMode="decimal" value={draft[fd.key]} onChange={(e) => setDraft({ ...draft, [fd.key]: e.target.value })} aria-label={`${fd.label} нового продукта`} className={cx(cls, fd.w)} /></label>)}
                        <label className="flex flex-col text-[10px] text-text-subtle">ед.<select value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} aria-label="Единица нового продукта" className={cx(cls, "w-14")}>{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</select></label>
                        <Button size="sm" variant="primary" onClick={addDraft} disabled={!draft.name.trim()}>Добавить</Button>
                        <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Отмена</Button>
                      </li>
                    ) : (
                      <li><button type="button" onClick={() => setDraft({ meal: m.id, name: "", amount: "100", unit: "г", kcal: "", protein: "", fat: "", carbs: "" })} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-text-muted hover:bg-surface-2 hover:text-text"><Plus className="size-3.5" /> Добавить в {m.name.toLowerCase()}</button></li>
                    )}
                  </ul>
                ) : (
                  <ul className="divide-y divide-border">
                    {items.map((f) => (
                      <li key={f.id} className={cx("flex items-center gap-3 py-1.5 text-sm", eaten.has(f.id) && "text-text-muted")}>
                        <Checkbox checked={eaten.has(f.id)} onChange={() => toggle(f.id)} label={f.name} />
                        <span className={cx("flex-1", eaten.has(f.id) && "line-through")}>{f.name} <span className="text-xs text-text-subtle">{f.amount} {f.unit}{f.added ? " · добавлено" : ""}</span></span>
                        <span className="text-xs tnum text-text-muted">{f.kcal} ккал · Б {f.protein}</span>
                      </li>
                    ))}
                    {items.length === 0 && <li className="py-2 text-xs text-text-subtle">Пусто — добавь продукты через «Изменить рацион».</li>}
                  </ul>
                )}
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
