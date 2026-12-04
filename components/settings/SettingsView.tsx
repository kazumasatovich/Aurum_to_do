"use client";
import { useDayPreferences } from "@/lib/db/day-preferences";
import { useMemo, useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Button, Chip, cx } from "@/components/ui/primitives";
import { CATEGORY_COLORS, CategoryPicker } from "@/components/tasks/CategoryPicker";
import { ImportSchedule } from "@/components/settings/ImportSchedule";
import { DataTools } from "@/components/settings/DataTools";
import { Notifications } from "@/components/settings/Notifications";
import { putSetting, deleteCategory, setCourseEnabled, setRuleEnabled, updateCategory } from "@/lib/db/actions";
import { SPORT_SETTING, useSportEnabled, useAttendance, useCategories, useClassRules, useCourses, useDbReady, useSemester, useTasks } from "@/lib/db/hooks";
import { useTheme, type ThemePref } from "@/components/shell/Sidebar";
import { PaneHeader, Row, TwoPane } from "@/components/shell/TwoPane";
import { IconAvatar } from "@/components/ui/Avatar";
import { Bell, Database, Download, GraduationCap, Palette, Tags, type LucideIcon } from "lucide-react";
import { expandRules } from "@/lib/domain/schedule";
import { todayISO } from "@/lib/domain/dates";
import type { CategoryKey, ClassRule } from "@/lib/db/types";
import { conflictGroups } from "@/lib/domain/schedule";

const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const short = (t?: string) => t?.split(" ").map((w, i) => (i ? `${w[0]}.` : w)).join(" ");

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx("relative h-5 w-9 shrink-0 rounded-pill border transition-colors", on ? "border-accent bg-accent" : "border-border-strong bg-surface-3")}>
      <span className={cx("absolute left-0.5 top-0.5 size-3.5 rounded-full transition-transform duration-150 ease-out", on ? "translate-x-4 bg-accent-fg" : "bg-text-muted")} />
    </button>
  );
}

type SectionKey = "day" | "courses" | "theme" | "import" | "notify" | "categories" | "data";

export function SettingsView() {
  const day = useDayPreferences();
  const ready = useDbReady();
  const semester = useSemester();
  const courses = useCourses();
  const rules = useClassRules();
  const categories = useCategories();
  const tasks = useTasks();
  const [openCourse, setOpenCourse] = useState<string | null>(null);
  const [section, setSection] = useState<SectionKey | null>("courses");
  const conflicts = useMemo(() => new Set(conflictGroups(rules.filter((r) => r.enabled)).flat().map((r) => r.id)), [rules]);
  const byCourse = useMemo(() => { const m = new Map<string, ClassRule[]>(); for (const r of rules) m.set(r.courseCode, [...(m.get(r.courseCode) ?? []), r]); return m; }, [rules]);
  const usage = useMemo(() => { const m = new Map<string, number>(); for (const t of tasks) if (t.categoryId) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + 1); return m; }, [tasks]);
  const sport = useSportEnabled() === true;
  const { pref, setPref } = useTheme();
  const today = todayISO();
  const attendance = useAttendance(semester?.start ?? today, today);
  // Посещаемость: прошедшие пары предмета с начала семестра и сколько из них отмечено «не пойду».
  const stats = useMemo(() => {
    const m = new Map<string, { total: number; skipped: number }>();
    if (!semester) return m;
    for (const o of expandRules(rules, semester.start, today, semester.parityAnchor, { attendance })) {
      const s = m.get(o.courseCode) ?? { total: 0, skipped: 0 };
      s.total += 1; if (o.attendance === "skipping") s.skipped += 1;
      m.set(o.courseCode, s);
    }
    return m;
  }, [rules, semester, today, attendance]);
  if (!ready) return <div className="h-96 animate-pulse rounded-lg bg-surface-2" />;
  const enabledRules = rules.filter((r) => r.enabled).length;
  const SECTIONS: { key: SectionKey; label: string; hint: string; icon: LucideIcon }[] = [
    { key: "courses", label: "Предметы и потоки", hint: `${courses.filter((c) => c.enabled).length} из ${courses.length} · ${enabledRules} пар в неделю`, icon: GraduationCap },
    { key: "day", label: "Мой распорядок", hint: `${day.wake}–${day.bed} · свободные окна`, icon: Bell },
    { key: "theme", label: "Оформление и разделы", hint: pref === "system" ? "как в системе" : pref === "dark" ? "тёмная" : "светлая", icon: Palette },
    { key: "import", label: "Импорт расписания", hint: ".ics ЛЭТИ, выбор потока", icon: Download },
    { key: "notify", label: "Напоминания", hint: "уведомления браузера", icon: Bell },
    { key: "categories", label: "Категории", hint: `${categories.length} категорий`, icon: Tags },
    { key: "data", label: "Данные", hint: "экспорт .ics, резервная копия", icon: Database },
  ];
  const list = (
    <>
      <PaneHeader title="Настройки" subtitle={`${semester?.university ?? ""} · группа ${semester?.group ?? ""}`} />
      <div className="list-scroll">
        {SECTIONS.map((x) => <Row key={x.key} active={section === x.key} onClick={() => setSection(x.key)} avatar={<IconAvatar icon={x.icon} />} title={x.label} preview={x.hint} />)}
      </div>
    </>
  );
  return (
    <TwoPane list={list} showDetail={section !== null} onBack={() => setSection(null)}>
    <div className="space-y-6">
      {section === null && <div className="surface p-6 text-sm text-text-muted">Выбери раздел слева.</div>}
      {section === "day" && <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold">Мой распорядок</h2>
        <div className="surface grid gap-4 p-4">
          <label>Имя для приветствия <input className="rounded border border-border px-2" defaultValue={day.name} maxLength={60} onBlur={e => void putSetting("day.name", e.currentTarget.value.trim())} /></label>
          {([["wake", "Подъём"], ["bed", "Отбой"]] as const).map(([key, label]) =>
            <label key={key}>{label} <input aria-label={label} type="time" value={day[key]} onChange={e => { if (e.target.value) void putSetting("day." + key, e.target.value); }} /></label>)}
          <label>Минимальное свободное окно <select value={day.minimum} onChange={e => void putSetting("day.minimumWindow", Number(e.target.value))}>
            {[15, 30, 45, 60].map(n => <option key={n} value={n}>{n} мин</option>)}
          </select></label>
          {day.wake === day.bed && <p role="status">Укажите разное время подъёма и отбоя, чтобы видеть свободные окна.</p>}
          <p className="text-sm text-text-muted">«Мой день» ищет окна между парами только в часы бодрствования.</p>
        </div>
      </section>}
      {section === "courses" && <section aria-labelledby="courses-h" className="space-y-3">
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
                    <div className="text-xs text-text-subtle">{c.teachers.map(short).join(", ") || "преподаватель не назначен"} · {on}/{list.length} пар{(() => { const st = stats.get(c.code); if (!st || !st.total) return ""; const pct = Math.round((st.skipped / st.total) * 100); return <span className={cx("ml-1", pct >= 30 ? "text-danger-fg" : pct >= 15 ? "text-caution-fg" : "text-ok-fg")}> · пропущено {st.skipped} из {st.total} ({pct} %)</span>; })()}</div>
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
      </section>}

      {section === "theme" && <section aria-labelledby="theme-h" className="space-y-3">
        <h2 id="theme-h" className="font-display text-xl font-semibold">Оформление и разделы</h2>
        <div className="surface flex items-center justify-between gap-4 px-4 py-3"><div><strong>Спорт</strong><p className="text-sm text-text-muted">Раздел тренировок и занятия в календаре</p></div><Toggle on={sport} label="Показывать раздел Спорт" onChange={value => void putSetting(SPORT_SETTING, value)} /></div>
        <div className="surface flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
          <div role="radiogroup" aria-label="Тема оформления" className="inline-flex rounded-pill border border-border bg-surface-2 p-0.5">
            {([["dark", "Тёмная"], ["light", "Светлая"], ["system", "Как в системе"]] as [ThemePref, string][]).map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={pref === v} onClick={() => setPref(v)} className={cx("rounded-pill px-3 py-1 text-xs font-medium", pref === v ? "bg-accent text-accent-fg" : "text-text-muted hover:text-text")}>{l}</button>
            ))}
          </div>
          <span className="text-xs text-text-muted">«Как в системе» следует настройке ОС и переключается сама (prefers-color-scheme).</span>
        </div>
      </section>}

      {section === "import" && <ImportSchedule />}

      {section === "notify" && <Notifications />}

      {section === "categories" && <section aria-labelledby="cats-h" className="space-y-3">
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
      </section>}
      {section === "data" && <DataTools />}
    </div>
    </TwoPane>
  );
}
