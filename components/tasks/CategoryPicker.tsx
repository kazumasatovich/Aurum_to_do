"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Chip, cx } from "@/components/ui/primitives";
import { createCategory } from "@/lib/db/actions";
import type { Category, CategoryKey } from "@/lib/db/types";

export const CATEGORY_COLORS: { key: CategoryKey; label: string }[] = [
  { key: "study", label: "янтарь" }, { key: "personal", label: "шалфей" }, { key: "work", label: "синий" }, { key: "projects", label: "слива" },
  { key: "health", label: "зелёный" }, { key: "finance", label: "золото" }, { key: "home", label: "терракота" }, { key: "family", label: "сирень" },
  { key: "rest", label: "солома" }, { key: "other", label: "серый" },
];

/** Все категории чипами + создание своей прямо на месте (имя + цвет). */
export function CategoryPicker({ categories, value, onChange, ariaLabel = "Категория" }: { categories: Category[]; value?: string; onChange: (id: string | undefined) => void; ariaLabel?: string }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState<CategoryKey>("other");
  const submit = async () => {
    if (!name.trim()) return;
    const c = await createCategory(name, color);
    onChange(c.id); setName(""); setCreating(false);
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={ariaLabel}>
      {categories.map((c) => (
        <button key={c.id} type="button" role="radio" aria-checked={value === c.id} onClick={() => onChange(value === c.id ? undefined : c.id)}
          className={cx("rounded-pill transition-opacity", value === c.id ? "ring-1 ring-accent" : "opacity-80 hover:opacity-100")}>
          <Chip color={c.color} active={value === c.id}>{c.name}</Chip>
        </button>
      ))}
      {creating ? (
        <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-center gap-1.5">
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setCreating(false)} placeholder="Название" aria-label="Название категории" className="h-7 w-32 rounded-pill border border-border bg-surface-1 px-2.5 text-xs outline-none focus:border-accent" />
          <span className="flex gap-1" role="radiogroup" aria-label="Цвет">
            {CATEGORY_COLORS.map((c) => <button key={c.key} type="button" role="radio" aria-checked={color === c.key} aria-label={c.label} onClick={() => setColor(c.key)} className={cx("size-4 rounded-full border", color === c.key ? "border-text ring-1 ring-accent" : "border-transparent")} style={{ background: `var(--color-cat-${c.key}-fill)` }} />)}
          </span>
          <button type="submit" disabled={!name.trim()} className="rounded-pill bg-accent px-2.5 py-1 text-xs font-medium text-accent-fg disabled:opacity-50">Создать</button>
          <button type="button" onClick={() => setCreating(false)} className="text-xs text-text-muted hover:text-text">отмена</button>
        </form>
      ) : (
        <button type="button" onClick={() => setCreating(true)} className="inline-flex items-center gap-1 rounded-pill border border-dashed border-border-strong px-2.5 py-0.5 text-xs text-text-muted hover:border-accent hover:text-text"><Plus className="size-3" aria-hidden /> своя</button>
      )}
    </div>
  );
}
