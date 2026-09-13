"use client";
import { useMemo, useRef, useState, type DragEvent } from "react";
import { AlertTriangle, CalendarPlus, Check, Upload } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { db } from "@/lib/db";
import { useClassRules, useCourses } from "@/lib/db/hooks";
import type { ClassRule } from "@/lib/db/types";
import { diffRules, groupOf, mergeRules, normalizeLeti, parseGroupFromFilename, parseIcs, type ImportResult } from "@/lib/schedule-import";

const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const short = (t?: string) => t?.split(" ").map((w, i) => (i ? `${w[0]}.` : w)).join(" ") ?? "—";

/** Импорт .ics ЛЭТИ: файл → предпросмотр (предметы, наложения → выбор потока, diff с текущим) → запись. */
export function ImportSchedule() {
  const existing = useClassRules();
  const existingCourses = useCourses();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [choice, setChoice] = useState<Record<string, string>>({}); // groupKey → выбранный ruleId
  const [done, setDone] = useState<string | null>(null);

  const load = async (file: File) => {
    setError(null); setDone(null);
    try {
      const text = await file.text();
      const res = normalizeLeti(parseIcs(text), { group: parseGroupFromFilename(file.name) });
      setResult(res); setFileName(file.name);
      // предвыбор: если в группе конфликта уже есть включённое правило — оно
      const pre: Record<string, string> = {};
      const ex = new Map(existing.map((r) => [r.id, r]));
      for (const g of res.conflicts) { const on = g.find((r) => ex.get(r.id)?.enabled); if (on) pre[groupOf(on)] = on.id; }
      setChoice(pre);
    } catch (e) { setError(`Не удалось разобрать файл: ${(e as Error).message}`); setResult(null); }
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) load(f); };
  const diff = useMemo(() => (result ? diffRules(existing, result.rules) : null), [existing, result]);
  const conflictIds = useMemo(() => new Set(result?.conflicts.flat().map((r) => r.id) ?? []), [result]);
  const unresolved = result?.conflicts.filter((g) => !choice[groupOf(g[0])]) ?? [];

  const apply = async () => {
    if (!result) return;
    const override = new Map<string, boolean>();
    for (const g of result.conflicts) { const pick = choice[groupOf(g[0])]; for (const r of g) override.set(r.id, r.id === pick); }
    const rules = mergeRules(existing, result.rules, override);
    const exCourses = new Map(existingCourses.map((c) => [c.code, c]));
    const courses = result.courses.map((c) => ({ ...c, color: exCourses.get(c.code)?.color ?? c.color, enabled: exCourses.get(c.code)?.enabled ?? rules.some((r) => r.courseCode === c.code && r.enabled) }));
    await db.transaction("rw", [db.semesters, db.courses, db.classRules], async () => {
      await db.semesters.put(result.semester);
      await db.courses.clear(); await db.courses.bulkPut(courses);
      await db.classRules.clear(); await db.classRules.bulkPut(rules);
    });
    setDone(`Импортировано: ${rules.length} пар, ${courses.length} предметов; включено ${rules.filter((r) => r.enabled).length}.`);
    setResult(null);
  };

  return (
    <section aria-labelledby="imp-h" className="space-y-3">
      <h2 id="imp-h" className="font-display text-xl font-semibold">Импорт расписания (.ics)</h2>
      <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
        className={cx("flex flex-wrap items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-5 text-sm transition-colors", over ? "border-accent bg-accent-soft" : "border-border-strong text-text-muted")}>
        <Upload className="size-4" aria-hidden />
        <span>Перетащи выгрузку <code className="rounded-sm bg-surface-3 px-1">calendar-group-XXXX.ics</code> с digital.etu.ru или</span>
        <button type="button" onClick={() => input.current?.click()} className="font-medium text-accent-text underline-offset-2 hover:underline">выбери файл</button>
        <input ref={input} type="file" accept=".ics,text/calendar" className="sr-only" aria-label="Файл .ics" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
      </div>
      {error && <p className="flex items-center gap-2 rounded-md bg-danger-bg px-3 py-2 text-sm text-danger-fg"><AlertTriangle className="size-4" />{error}</p>}
      {done && <p className="flex items-center gap-2 rounded-md bg-ok-bg px-3 py-2 text-sm text-ok-fg"><Check className="size-4" />{done}</p>}
      {result && diff && (
        <div className="surface space-y-4 p-4">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
            <span className="font-medium">{fileName}</span>
            <span className="text-text-muted">{result.semester.university} · группа {result.semester.group || "?"} · {result.semester.start} — {result.semester.end}</span>
            <span className="text-text-muted">{result.rules.length} пар · {result.courses.length} предметов</span>
          </div>
          {result.warnings.length > 0 && <ul className="rounded-md bg-caution-bg px-3 py-2 text-xs text-caution-fg">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
            <div className="rounded-md bg-surface-2 px-3 py-2"><div className="caps text-text-muted">без изменений</div><div className="font-display text-lg font-bold tnum">{diff.same}</div></div>
            <div className="rounded-md bg-ok-bg px-3 py-2"><div className="caps text-ok-fg">новые</div><div className="font-display text-lg font-bold tnum text-ok-fg">{diff.added.length}</div></div>
            <div className="rounded-md bg-caution-bg px-3 py-2"><div className="caps text-caution-fg">изменённые</div><div className="font-display text-lg font-bold tnum text-caution-fg">{diff.changed.length}</div></div>
            <div className="rounded-md bg-danger-bg px-3 py-2"><div className="caps text-danger-fg">исчезли</div><div className="font-display text-lg font-bold tnum text-danger-fg">{diff.removed.length}</div></div>
          </div>
          {diff.changed.length > 0 && (
            <ul className="space-y-1 text-xs text-text-muted">
              {diff.changed.slice(0, 8).map(({ before, after }) => <li key={after.id}><span className="font-medium text-text">{after.courseCode} {after.kind}</span> {DAYS[before.weekday]} {before.start} {before.room ?? ""} → {DAYS[after.weekday]} {after.start} {after.room ?? ""}</li>)}
              {diff.changed.length > 8 && <li>… и ещё {diff.changed.length - 8}</li>}
            </ul>
          )}
          {result.conflicts.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-display text-base font-semibold">Параллельные потоки — выбери свой</h3>
              <p className="text-xs text-text-muted">В выгрузке все потоки группы. Отметь пару, на которую ходишь ты; остальные сохранятся выключенными (можно включить позже в «Предметах»).</p>
              {result.conflicts.map((g) => {
                const key = groupOf(g[0]);
                return (
                  <fieldset key={key} className="rounded-md border border-border p-2">
                    <legend className="px-1 text-xs text-text-muted">Неделя {g[0].parity} · {DAYS[g[0].weekday]} · {g[0].start}</legend>
                    <div className="flex flex-wrap gap-2">
                      {g.map((r: ClassRule) => (
                        <label key={r.id} className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm", choice[key] === r.id ? "border-accent bg-accent-soft" : "border-border hover:border-border-strong")}>
                          <input type="radio" name={key} checked={choice[key] === r.id} onChange={() => setChoice({ ...choice, [key]: r.id })} className="accent-[var(--color-accent)]" />
                          <span className="font-medium">{r.courseCode}</span><span className="text-xs text-text-muted">{r.kind} · {r.room ?? "—"} · {short(r.teacher)}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
              })}
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-text-subtle">{conflictIds.size ? `${result.conflicts.length} групп наложений` : "наложений нет"}{unresolved.length ? ` · не выбрано: ${unresolved.length}` : ""}</span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setResult(null)}>Отмена</Button>
              <Button variant="primary" size="sm" onClick={apply} disabled={unresolved.length > 0}><CalendarPlus className="size-4" /> Применить</Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
