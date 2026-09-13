"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, DeadlineBadge } from "@/components/ui/primitives";
import { CategoryPicker } from "@/components/tasks/CategoryPicker";
import { createTask } from "@/lib/db/actions";
import type { Category } from "@/lib/db/types";
import { deadlineLabel, deadlineTone } from "@/lib/domain/tasks";
import { parseQuickAdd } from "@/lib/nlp/quickadd";
import { describeRRule, parseRRule } from "@/lib/domain/recurrence";

/** Быстрое добавление: одна строка, естественный язык, Enter — сохранить, Esc — закрыть. */
export function QuickAdd({ onClose, categories, today, defaultCategoryId }: { onClose: () => void; categories: Category[]; today: string; defaultCategoryId?: string }) {
  const [text, setText] = useState("");
  const [categoryId, setCategoryId] = useState<string | undefined>(defaultCategoryId);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const parsed = useMemo(() => parseQuickAdd(text, today), [text, today]);
  const catByTag = useMemo(() => new Map(categories.map((c) => [c.name.toLowerCase(), c.id])), [categories]);
  const effectiveCat = categoryId ?? parsed.tags.map((t) => catByTag.get(t)).find(Boolean);

  const submit = async () => {
    if (!parsed.title) return;
    await createTask({
      title: parsed.title, priority: parsed.priority, categoryId: effectiveCat,
      tags: parsed.tags.filter((t) => !catByTag.has(t)),
      due: parsed.due ? { date: parsed.due, time: parsed.time } : undefined,
      rrule: parsed.rrule, start: parsed.rrule ? parsed.due : undefined,
    });
    setText("");
    onClose();
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="glass space-y-3 p-3" aria-label="Новая задача">
      <input ref={ref} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Escape" && onClose()}
        placeholder="Сдать лабу по АиСД в среду в 15:00 !A #учёба · «каждую неделю»" aria-label="Текст задачи"
        className="relative w-full rounded-md border border-border bg-surface-1 px-3 py-2.5 text-[15px] outline-none placeholder:text-text-subtle focus:border-accent" />
      <div className="relative flex flex-col gap-2 text-xs text-text-muted">
        <div className="flex flex-wrap items-center gap-2">
        {parsed.due && <DeadlineBadge tone={deadlineTone(parsed.due, today)} label={`${deadlineLabel(parsed.due, today)}${parsed.time ? ` · ${parsed.time}` : ""}`} />}
        {parsed.priority && <span className="rounded-sm bg-surface-3 px-1.5 py-px font-medium">приоритет {parsed.priority}</span>}
        {parsed.rrule && <span className="rounded-sm bg-gold-soft px-1.5 py-px font-medium text-gold-text">↻ {describeRRule(parseRRule(parsed.rrule))}</span>}
        </div>
        <CategoryPicker categories={categories} value={effectiveCat} onChange={setCategoryId} />
        <span className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>Отмена <span className="kbd">Esc</span></Button>
          <Button type="submit" variant="primary" size="sm" disabled={!parsed.title}>Добавить <span className="kbd bg-accent-fg/10 text-accent-fg">↵</span></Button>
        </span>
      </div>
    </form>
  );
}
