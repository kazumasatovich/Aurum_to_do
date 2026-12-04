import { validTaskColor } from "@/lib/domain/task-color";

export function taskBackground(color?: string) {
  const rgb = validTaskColor(color);
  return rgb ? { backgroundColor: `color-mix(in srgb, ${rgb} 16%, var(--color-surface-1))`, color: "var(--color-text)" } : undefined;
}

export function TaskColorMark({ color }: { color?: string }) {
  const rgb = validTaskColor(color);
  return rgb ? <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-full border border-text-muted align-baseline" style={{ backgroundColor: rgb }} /> : null;
}

export function TaskColorPicker({ value, onChange, label = "Цвет задачи", compact = false }: {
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
