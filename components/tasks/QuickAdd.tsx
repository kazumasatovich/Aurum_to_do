"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Repeat, X } from "lucide-react";
import { Button, DeadlineBadge, cx } from "@/components/ui/primitives";
import { MiniCalendar } from "@/components/ui/MiniCalendar";
import { CategoryPicker } from "@/components/tasks/CategoryPicker";
import { createTask } from "@/lib/db/actions";
import type { Category, Priority } from "@/lib/db/types";
import { addISODays, fmtDay, mondayOf } from "@/lib/domain/dates";
import { deadlineLabel, deadlineTone } from "@/lib/domain/tasks";
import { parseQuickAdd } from "@/lib/nlp/quickadd";
import { RRULE_PRESETS, describeRRule, formatRRule, parseRRule, presetKey } from "@/lib/domain/recurrence";

const PRIORITIES: { v: Priority | null; l: string; hint: string; cls: string }[] = [
  { v: null, l: "—", hint: "без приоритета", cls: "" },
  { v: "A", l: "A", hint: "срочно и важно", cls: "data-[on=true]:bg-danger-bg data-[on=true]:text-danger-fg" },
  { v: "B", l: "B", hint: "важно", cls: "data-[on=true]:bg-ok-bg data-[on=true]:text-ok-fg" },
  { v: "C", l: "C", hint: "срочно", cls: "data-[on=true]:bg-caution-bg data-[on=true]:text-caution-fg" },
  { v: "D", l: "D", hint: "шум", cls: "data-[on=true]:bg-surface-3 data-[on=true]:text-text-muted" },
];

/** Форма нового дела: строка на естественном языке + встроенный календарь, время, приоритет, повтор, вид, категория.
    Текст по-прежнему распознаётся (дата, !A, «каждую неделю», #тег) — распознанное подставляется в контролы, пока их не тронули руками. */
export function QuickAdd({ onClose, categories, today, defaultCategoryId, defaultDue, defaultStatus }: { onClose: () => void; categories: Category[]; today: string; defaultCategoryId?: string; defaultDue?: string; defaultStatus?: "todo" | "doing" | "deferred" | "done" }) {
  const [text, setText] = useState("");
  const [categoryId, setCategoryId] = useState<string | undefined>(defaultCategoryId);
  const [due, setDue] = useState<string | undefined>(defaultDue);
  const [time, setTime] = useState("");
  const [priority, setPriority] = useState<Priority | null>(null);
  const [kind, setKind] = useState<"task" | "goal">("task");
  const [rrule, setRrule] = useState("");
  const [touched, setTouched] = useState<{ due?: boolean; priority?: boolean; rrule?: boolean }>({});
  const [showCal, setShowCal] = useState(true);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const parsed = useMemo(() => parseQuickAdd(text, today), [text, today]);
  const catByTag = useMemo(() => new Map(categories.map((c) => [c.name.toLowerCase(), c.id])), [categories]);
  const effectiveCat = categoryId ?? parsed.tags.map((t) => catByTag.get(t)).find(Boolean);
  // распознанное из текста подставляется в контролы, пока их не тронули руками (производные значения, без эффектов)
  const [dueRaw, timeRaw, priorityRaw, rruleRaw] = [due, time, priority, rrule];
  const effDue = touched.due ? dueRaw : (parsed.due ?? dueRaw);
  const effTime = touched.due ? timeRaw : (parsed.time ?? timeRaw);
  const effPriority = touched.priority ? priorityRaw : (parsed.priority ?? priorityRaw);
  const effRrule = touched.rrule ? rruleRaw : (parsed.rrule ? (presetKey(parseRRule(parsed.rrule)) || "custom") : rruleRaw);
  const ruleObj = effRrule === "custom" ? parseRRule(parsed.rrule) : (RRULE_PRESETS.find((p) => p.key === effRrule)?.make(effDue) ?? null);
  const title = parsed.title;

  const submit = async () => {
    if (!title) return;
    await createTask({
      title, kind, priority: effPriority, categoryId: effectiveCat, ...(defaultStatus ? { status: defaultStatus } : {}),
      tags: parsed.tags.filter((t) => !catByTag.has(t)),
      due: effDue ? { date: effDue, time: effTime || undefined } : undefined,
      rrule: ruleObj ? formatRRule(ruleObj) : undefined, start: ruleObj ? (effDue ?? today) : undefined,
    });
    onClose();
  };
  const quick = (label: string, d: string | undefined) => <button key={label} type="button" onClick={() => { setDue(d); setTouched((t) => ({ ...t, due: true })); }} className={cx("rounded-pill px-2 py-0.5 text-[11px] font-medium", effDue === d && d ? "bg-accent text-accent-fg" : "bg-surface-2 text-text-muted hover:text-text")}>{label}</button>;
  const nextMonday = addISODays(mondayOf(today), 7);

  return (
    <div className="fixed inset-0 z-[var(--z-dialog)] flex items-start justify-center overflow-y-auto bg-bg-0/60 p-3 pt-[8vh] md:p-6" role="presentation" onClick={onClose}>
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" className="glass anim-drawer w-full max-w-2xl space-y-3 p-3 md:p-4" aria-label={kind === "goal" ? "Новая цель" : "Новая задача"}>
      <div className="relative flex items-center gap-2">
        <input ref={ref} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Escape" && onClose()}
          placeholder="Сдать лабу по АиСД · можно писать «в среду в 15:00 !A #учёба каждую неделю»" aria-label="Название"
          className="w-full rounded-md border border-border bg-surface-1 px-3 py-2.5 text-[15px] outline-none placeholder:text-text-subtle focus:border-accent" />
        <button type="button" onClick={onClose} aria-label="Закрыть" className="rounded-md p-1.5 text-text-muted hover:bg-surface-2 hover:text-text"><X className="size-4" /></button>
      </div>

      <div className="relative grid gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
        {/* Дедлайн: встроенный календарь + время */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="caps text-text-muted"><CalendarDays className="mr-1 inline size-3.5" aria-hidden />Дедлайн</span>
            <button type="button" onClick={() => setShowCal(!showCal)} className="text-[11px] text-text-subtle hover:text-text md:hidden">{showCal ? "свернуть" : "календарь"}</button>
          </div>
          <div className="flex flex-wrap gap-1">{quick("Сегодня", today)}{quick("Завтра", addISODays(today, 1))}{quick("Пн", nextMonday)}{quick("Без даты", undefined)}</div>
          {showCal && <MiniCalendar value={effDue} today={today} compact onChange={(d) => { setDue(d); setTouched((t) => ({ ...t, due: true })); }} />}
          <div className="flex items-center gap-2 text-xs text-text-muted">
            {effDue ? <DeadlineBadge tone={deadlineTone(effDue, today)} label={`${deadlineLabel(effDue, today)} · ${fmtDay(effDue, "EEEEEE, d MMM")}`} /> : <span>без дедлайна</span>}
            <input type="time" value={effTime} onChange={(e) => { setTime(e.target.value); setDue(effDue); setTouched((t) => ({ ...t, due: true })); }} disabled={!effDue} aria-label="Время" className="ml-auto rounded-md border border-border bg-surface-1 px-2 py-1 text-xs tnum text-text outline-none focus:border-accent disabled:opacity-40" />
          </div>
        </div>

        {/* Свойства */}
        <div className="space-y-3">
          <div className="space-y-1">
            <span className="caps text-text-muted">Важность</span>
            <div role="radiogroup" aria-label="Приоритет" className="flex gap-1">
              {PRIORITIES.map((p) => <button key={p.l} type="button" role="radio" aria-checked={effPriority === p.v} data-on={effPriority === p.v} title={p.hint} onClick={() => { setPriority(p.v); setTouched((t) => ({ ...t, priority: true })); }} className={cx("min-w-9 rounded-md border border-border px-2 py-1 text-xs font-semibold text-text-muted hover:text-text", p.v === null ? "data-[on=true]:bg-surface-3 data-[on=true]:text-text" : p.cls)}>{p.l}</button>)}
              <span className="ml-1 self-center text-[11px] text-text-subtle">{PRIORITIES.find((p) => p.v === effPriority)?.hint}</span>
            </div>
          </div>
          <div className="space-y-1">
            <span className="caps text-text-muted"><Repeat className="mr-1 inline size-3.5" aria-hidden />Период</span>
            <div className="flex flex-wrap gap-1">
              {RRULE_PRESETS.map((p) => <button key={p.key || "none"} type="button" aria-pressed={effRrule === p.key} onClick={() => { setRrule(p.key); setTouched((t) => ({ ...t, rrule: true })); }} className={cx("rounded-pill px-2 py-0.5 text-[11px] font-medium", effRrule === p.key ? "bg-plasma-fg text-ink-on-fill" : "bg-surface-2 text-text-muted hover:text-text")}>{p.label}</button>)}
              {effRrule === "custom" && <span className="rounded-pill bg-plasma-bg px-2 py-0.5 text-[11px] font-medium text-plasma-fg">↻ {describeRRule(ruleObj)}</span>}
            </div>
            {ruleObj && <p className="text-[11px] text-text-subtle">Повтор {describeRRule(ruleObj)}, начиная с {fmtDay(effDue ?? today, "d MMM")}; следующее появится, когда закроешь текущее.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div role="radiogroup" aria-label="Вид" className="inline-flex rounded-pill border border-border bg-surface-2 p-0.5 text-xs">
              {(["task", "goal"] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={cx("rounded-pill px-3 py-1 font-medium", kind === k ? "bg-accent text-accent-fg" : "text-text-muted")}>{k === "task" ? "Задача" : "Цель"}</button>)}
            </div>
            <CategoryPicker categories={categories} value={effectiveCat} onChange={setCategoryId} />
          </div>
        </div>
      </div>

      <div className="relative flex items-center justify-between gap-2 text-xs text-text-muted">
        <span className="truncate">{title ? <>«{title}»{parsed.tags.filter((t) => !catByTag.has(t)).length ? ` · #${parsed.tags.filter((t) => !catByTag.has(t)).join(" #")}` : ""}</> : "Введи название"}</span>
        <span className="flex shrink-0 gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>Отмена <span className="kbd">Esc</span></Button>
          <Button type="submit" variant="primary" size="sm" disabled={!title}>Добавить <span className="kbd bg-accent-fg/10 text-accent-fg">↵</span></Button>
        </span>
      </div>
    </form>
    </div>
  );
}
