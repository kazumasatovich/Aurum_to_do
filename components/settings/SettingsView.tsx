"use client";
import { useMemo, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Button, Chip, cx } from "@/components/ui/primitives";
import { CATEGORY_COLORS, CategoryPicker } from "@/components/tasks/CategoryPicker";
import { ImportSchedule } from "@/components/settings/ImportSchedule";
import { DataTools } from "@/components/settings/DataTools";
import { Notifications } from "@/components/settings/Notifications";
import { deleteCategory, setCourseEnabled, setRuleEnabled, updateCategory } from "@/lib/db/actions";
import { useCategories, useClassRules, useCourses, useDbReady, useSemester, useTasks } from "@/lib/db/hooks";
import type { CategoryKey, ClassRule } from "@/lib/db/types";
import { conflictGroups } from "@/lib/domain/schedule";

const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const short = (t?: string) => t?.split(" ").map((w, i) => (i ? `${w[0]}.` : w)).join(" ");

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx("relative h-5 w-9 shrink-0 rounded-pill border transition-colors", on ? "border-accent bg-accent" : "border-border-strong bg-surface-3")}>
      <span className={cx("absolute top-0.5 size-3.5 rounded-full bg-bg-1 transition-transform", on ? "left-0.5 translate-x-4" : "left-0.5")} />
    </button>
  );
}

export function SettingsView() {
  const ready = useDbReady();
  const semester = useSemester();
  const courses = useCourses();
  const rules = useClassRules();
  const categories = useCategories();
  const tasks = useTasks();
  const [openCourse, setOpenCourse] = useState<string | null>(null);
  const conflicts = useMemo(() => new Set(conflictGroups(rules.filter((r) => r.enabled)).flat().map((r) => r.id)), [rules]);
  const byCourse = useMemo(() => { const m = new Map<string, ClassRule[]>(); for (const r of rules) m.set(r.courseCode, [...(m.get(r.courseCode) ?? []), r]); return m; }, [rules]);
  const usage = useMemo(() => { const m = new Map<string, number>(); for (const t of tasks) if (t.categoryId) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + 1); return m; }, [tasks]);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const enabledRules = rules.filter((r) => r.enabled).length;
  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-display text-2xl font-bold md:text-3xl">Настройки</h1>
        <p className="text-sm text-text-muted">{semester?.university} · группа {semester?.group} · {semester?.start} — {semester?.end}</p>
      </header>

      <section aria-labelledby="courses-h" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 id="courses-h" className="font-display text-xl font-semibold">Предметы и потоки</h2>
          <span className="text-xs text-text-muted">{enabledRules} из {rules.length} пар включено</span>
        </div>
        {conflicts.size > 0 && <p className="flex items-center gap-2 rounded-md bg-caution-bg px-3 py-2 text-sm text-caution-fg"><AlertTriangle className="size-4" /> Есть наложения среди включённых пар — выключи чужой поток.</p>}
        <div className="surface divide-y divide-border">
          {courses.map((c) => {
            const list = (byCourse.get(c.code) ?? []).sort((a, b) => a.parity - b.parity || a.weekday - b.weekday || a.start.localeCompare(b.start));
            const on = list.filter((r) => r.enabled).length;
            const open = openCourse === c.code;
            return (
              <div key={c.code}>
                <div className="flex items-center gap-3 px-4 py-2.5">
                  <span className="h-8 w-[3px] rounded-full" style={{ background: `var(--color-cat-${c.color}-fill)` }} aria-hidden />
                  <button type="button" onClick={() => setOpenCourse(open ? null : c.code)} className="min-w-0 flex-1 text-left" aria-expanded={open}>
                    <div className="flex items-center gap-2"><span className="font-display font-semibold">{c.code}</span><span className="truncate text-sm text-text-muted">{c.title}</span></div>
                    <div className="text-xs text-text-subtle">{c.teachers.map(short).join(", ") || "преподаватель не назначен"} · {on}/{list.length} пар</div>
                  </button>
                  <Toggle on={c.enabled && on > 0} onChange={(v) => setCourseEnabled(c.code, v)} label={`Предмет ${c.code}`} />
                </div>
                {open && (
                  <ul className="space-y-1 bg-bg-1/40 px-4 pb-3 pt-1">
                    {list.map((r) => (
                      <li key={r.id} className={cx("flex items-center gap-3 rounded-md px-2 py-1.5 text-sm", conflicts.has(r.id) && "bg-caution-bg", !r.enabled && "opacity-60")}>
                        <span className="w-16 text-xs text-text-muted">Нед. {r.parity}</span>
                        <span className="w-8 font-medium">{DAYS[r.weekday]}</span>
                        <span className="w-24 tnum">{r.actualStart ?? r.start}–{r.end}</span>
                        <span className="rounded-sm bg-surface-3 px-1.5 text-[11px] text-text-muted">{r.kind}</span>
                        <span className="min-w-0 flex-1 truncate text-xs text-text-muted">{r.online ?? (r.room ? `ауд. ${r.room}` : "")}{r.teacher ? ` · ${short(r.teacher)}` : ""}</span>
                        {conflicts.has(r.id) && <span className="text-[11px] font-medium text-caution-fg">наложение</span>}
                        <Toggle on={r.enabled} onChange={(v) => setRuleEnabled(r.id, v)} label={`${r.courseCode} ${r.kind} ${DAYS[r.weekday]} ${r.start}`} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-xs text-text-subtle">Выключенные пары не показываются в «Моём дне» и календаре и не занимают окна.</p>
      </section>

      <ImportSchedule />

      <Notifications />

      <section aria-labelledby="cats-h" className="space-y-3">
        <div className="flex items-baseline justify-between"><h2 id="cats-h" className="font-display text-xl font-semibold">Категории задач</h2><span className="text-xs text-text-muted">{categories.length}</span></div>
        <div className="surface divide-y divide-border">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center gap-3 px-4 py-2">
              <Chip color={c.color}>{c.name}</Chip>
              <input defaultValue={c.name} aria-label={`Название категории ${c.name}`} onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && updateCategory(c.id, { name: e.target.value.trim() })} className="min-w-0 flex-1 bg-transparent text-sm outline-none focus:border-b focus:border-accent" />
              <span className="flex gap-1" role="radiogroup" aria-label="Цвет">
                {CATEGORY_COLORS.map((k) => <button key={k.key} type="button" role="radio" aria-checked={c.color === k.key} aria-label={k.label} onClick={() => updateCategory(c.id, { color: k.key as CategoryKey })} className={cx("size-4 rounded-full border", c.color === k.key ? "border-text ring-1 ring-accent" : "border-transparent")} style={{ background: `var(--color-cat-${k.key}-fill)` }} />)}
              </span>
              <span className="w-16 text-right text-xs tnum text-text-subtle">{usage.get(c.id) ?? 0} дел</span>
              <Button variant="ghost" size="sm" aria-label={`Удалить ${c.name}`} onClick={() => deleteCategory(c.id)} disabled={(usage.get(c.id) ?? 0) > 0} title={(usage.get(c.id) ?? 0) > 0 ? "Сначала перенеси дела в другую категорию" : "Удалить"}><Trash2 className="size-4" /></Button>
            </div>
          ))}
          <div className="px-4 py-3"><CategoryPicker categories={[]} value={undefined} onChange={() => {}} ariaLabel="Новая категория" /></div>
        </div>
      </section>
      <DataTools />
    </div>
  );
}
