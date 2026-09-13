"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import { useTraining } from "@/components/training/TrainingShell";
import { AFTER_MESOCYCLE, DOUBLE_PROGRESSION, PROGRESSION_EXAMPLE, STUCK_RULE, WEEKS } from "@/lib/training/data/mesocycle";
import { KEY_PRINCIPLES, ONE_RM_BASELINE, PLAN_SUMMARY, RECOVERY } from "@/lib/training/data/principles";
import { PROGRAM } from "@/lib/training/data/program";
import { MUSCLE_BY_ID } from "@/lib/training/data/muscles";

export function Guide() {
  const { week } = useTraining();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="space-y-6">
      <section className="surface p-4">
        <div className="caps text-text-muted">{PLAN_SUMMARY.title}</div>
        <p className="mt-1 text-sm">{PLAN_SUMMARY.athlete}</p>
        <p className="text-sm text-text-muted">{PLAN_SUMMARY.goal} · {PLAN_SUMMARY.stimulus} · {PLAN_SUMMARY.structure}</p>
        <p className="mt-2 text-xs text-text-subtle">Максимумы для стартовых весов: {ONE_RM_BASELINE.map((x) => `${x.name} ${x.kg}`).join(" · ")} кг</p>
      </section>

      <section aria-labelledby="weeks-h" className="space-y-2">
        <h2 id="weeks-h" className="font-display text-xl font-semibold">Мезоцикл · 6 недель</h2>
        <div className="surface overflow-x-auto" tabIndex={0} aria-label="Таблица недель (прокручивается)">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="text-left text-xs text-text-muted"><th className="px-3 py-2 font-medium">Нед.</th><th className="px-3 py-2 font-medium">RIR база/изо</th><th className="px-3 py-2 font-medium">Объём</th><th className="px-3 py-2 font-medium">Вес</th><th className="px-3 py-2 font-medium">Что делать</th><th className="px-3 py-2 font-medium">Ощущения</th></tr></thead>
            <tbody>{WEEKS.map((w) => <tr key={w.week} className={cx("border-t border-border", w.week === week && "bg-accent-soft")}><td className="px-3 py-2 font-display font-semibold tnum">{w.week}{w.isDeload ? " · разгрузка" : ""}</td><td className="px-3 py-2 tnum">{w.rirBase} / {w.rirIso}</td><td className="px-3 py-2">{w.volume}</td><td className="px-3 py-2">{w.weight}</td><td className="px-3 py-2 text-text-muted">{w.what}</td><td className="px-3 py-2 text-text-muted">{w.feel}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface p-4" aria-labelledby="dp-h">
          <h2 id="dp-h" className="font-display text-base font-semibold">Двойная прогрессия</h2>
          <ol className="mt-2 space-y-1.5 text-sm">{DOUBLE_PROGRESSION.map((s) => <li key={s.step}><span className="font-medium">{s.step}.</span> {s.text}</li>)}</ol>
          <p className="mt-2 text-xs text-text-muted">{PROGRESSION_EXAMPLE}</p>
          <p className="mt-1 rounded-md bg-caution-bg px-2 py-1 text-xs text-caution-fg">{STUCK_RULE}</p>
        </section>
        <section className="surface p-4" aria-labelledby="kp-h">
          <h2 id="kp-h" className="font-display text-base font-semibold">Принципы</h2>
          <ul className="mt-2 space-y-1.5 text-sm">{[...KEY_PRINCIPLES, ...RECOVERY].map((p) => <li key={p.title}><span className="font-medium">{p.title}.</span> <span className="text-text-muted">{p.text}</span></li>)}</ul>
        </section>
      </div>

      <section className="space-y-2" aria-labelledby="ex-h">
        <h2 id="ex-h" className="font-display text-xl font-semibold">Упражнения</h2>
        {PROGRAM.map((d) => (
          <div key={d.id} className="surface divide-y divide-border">
            <div className="px-4 py-2"><span className="font-display font-semibold">{d.title}</span> <span className="text-sm text-text-muted">· {d.subtitle}</span></div>
            {d.exercises.map((ex) => {
              const isOpen = open === ex.id;
              return (
                <div key={ex.id}>
                  <button type="button" onClick={() => setOpen(isOpen ? null : ex.id)} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-surface-2">
                    <span className="w-5 text-right tnum text-text-subtle">{ex.order}</span><span className="flex-1 font-medium">{ex.name}</span>
                    <span className="text-xs text-text-muted">{ex.sets} × {ex.repMin}–{ex.repMax} · {ex.equipment} · {ex.muscles.map((m) => MUSCLE_BY_ID[m].short).join(", ")}</span>
                    <ChevronDown className={cx("size-4 text-text-subtle transition-transform", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <div className="grid gap-3 bg-bg-1/40 px-4 pb-3 pt-1 text-sm md:grid-cols-3">
                      <div><div className="caps text-text-muted">Установка</div><ul className="mt-1 list-disc space-y-1 pl-4 text-text-muted">{ex.setup.map((t) => <li key={t}>{t}</li>)}</ul></div>
                      <div><div className="caps text-text-muted">Выполнение</div><ul className="mt-1 list-disc space-y-1 pl-4 text-text-muted">{ex.execution.map((t) => <li key={t}>{t}</li>)}</ul></div>
                      <div><div className="caps text-text-muted">Ошибки</div><ul className="mt-1 list-disc space-y-1 pl-4 text-text-muted">{ex.mistakes.map((t) => <li key={t}>{t}</li>)}</ul>{ex.swap && <p className="mt-2 text-xs"><span className="font-medium">Замена:</span> {ex.swap}</p>}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </section>

      <section className="surface p-4" aria-labelledby="after-h">
        <h2 id="after-h" className="font-display text-base font-semibold">После мезоцикла</h2>
        <ul className="mt-2 space-y-1.5 text-sm">{AFTER_MESOCYCLE.map((a) => <li key={a.title}><span className="font-medium">{a.title}.</span> <span className="text-text-muted">{a.text}</span></li>)}</ul>
      </section>
    </div>
  );
}
