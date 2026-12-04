import type { TaskColorMode } from "@/lib/db/types";
import { Tag } from "lucide-react";
import { iconColor, validTaskColor } from "@/lib/domain/task-color";

export function taskBackground(color?: string, mode: TaskColorMode = "avatar") {
  const rgb = validTaskColor(color);
  return rgb && mode === "background" ? { backgroundColor: `color-mix(in srgb, ${rgb} 16%, var(--color-surface-1))`, color: "var(--color-text)" } : undefined;
}

export function TaskColorMark({ color, mode = "avatar" }: { color?: string; mode?: TaskColorMode }) {
  const rgb = validTaskColor(color);
  if (mode === "background") return null;
  if (rgb && mode === "avatar") return <span aria-hidden className="mr-1 inline-grid size-4 place-items-center rounded-full align-middle" style={{ backgroundColor: rgb, color: iconColor(rgb) }}><Tag className="size-3" /></span>;
  return rgb ? <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-full border border-text-muted align-baseline" style={{ backgroundColor: rgb }} /> : null;
}

export function TaskColorPicker({ value, onChange, mode = "avatar", onModeChange, label = "Цвет задачи", compact = false }: {
  mode?: TaskColorMode; onModeChange: (mode: TaskColorMode) => void;
  value?: string; onChange: (value: string | undefined) => void; label?: string; compact?: boolean;
}) {
  const rgb = validTaskColor(value);
  return <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
    <label className="inline-flex items-center gap-2">
      {!compact && label}
      <input type="color" aria-label={label} title={label} value={rgb ?? "#dc2f3c"}
        className="h-7 w-9 cursor-pointer rounded border border-border-strong bg-surface-1"
        onChange={event => onChange(event.currentTarget.value)} />
    </label>
    <select aria-label={`Применить цвет: ${label}`} value={mode} onChange={event => onModeChange(event.target.value as TaskColorMode)} className="max-w-full rounded border border-border bg-surface-1 px-1 py-1">
      <option value="dot">Точка</option><option value="avatar">Фон аватарки</option><option value="background">Фон карточки</option>
    </select>
    {!compact && <input key={rgb ?? "auto"} aria-label="Цвет в формате HEX" placeholder="Авто" defaultValue={rgb}
      maxLength={7} pattern="#?[0-9a-fA-F]{6}" title="Шесть шестнадцатеричных цифр, например #3978AC"
      onKeyDown={event => {
        if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
      }}
      className="h-7 w-20 rounded border border-border bg-surface-1 px-2 font-mono"
      onBlur={event => {
        const field = event.currentTarget;
        const hex = validTaskColor("#" + field.value.trim().replace(/^#/, ""));
        if (!field.value.trim()) onChange(undefined);
        else if (hex) onChange(hex);
        else field.value = rgb ?? "";
      }} />}
    {rgb && <button type="button" className="underline" aria-label={`Сбросить: ${label}`} onClick={() => onChange(undefined)}>Авто</button>}
  </div>;
}
