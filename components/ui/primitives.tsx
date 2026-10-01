"use client";
// Примитивы дизайн-системы — 1:1 с компонентами Figma (docs/figma.md). Цвета только через токены (utility-классы из tokens.css).
import { useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import type { CategoryKey } from "@/lib/db/types";
import type { DeadlineTone } from "@/lib/domain/tasks";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Поверхность: solid (по умолчанию) или glass — стекло только для сайдбара, диалога и одной hero-карточки. */
export function Surface({ variant = "solid", className, ...rest }: HTMLAttributes<HTMLDivElement> & { variant?: "solid" | "glass" }) {
  return <div className={cx(variant === "glass" ? "glass" : "surface", className)} {...rest} />;
}

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
export function Button({ variant = "secondary", size = "md", className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" }) {
  const base = "inline-flex items-center gap-2 rounded-md font-medium transition-[background,transform,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-out)] active:translate-y-px disabled:opacity-50 disabled:pointer-events-none";
  const sizes = size === "sm" ? "h-8 px-3 text-sm" : "h-9 px-4 text-sm";
  const variants: Record<BtnVariant, string> = {
    primary: "bg-accent text-accent-fg hover:bg-accent-hover shadow-1 hover:shadow-2",
    secondary: "bg-surface-2 text-text border border-border-strong hover:bg-surface-3",
    ghost: "text-text-muted hover:text-text hover:bg-surface-2",
    danger: "bg-danger-bg text-danger-fg hover:brightness-110",
  };
  return <button className={cx(base, sizes, variants[variant], className)} {...rest} />;
}

export function Chip({ color, children, className, active, ...rest }: HTMLAttributes<HTMLSpanElement> & { color: CategoryKey; active?: boolean }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-xs font-medium", active ? "border-accent bg-accent-soft" : "border-border bg-surface-2", className)} {...rest}>
      <span className="size-2 rounded-full" style={{ background: `var(--color-cat-${color}-fill)` }} aria-hidden />
      {children}
    </span>
  );
}

const TONE: Record<DeadlineTone, { bg: string; fg: string; icon: string }> = {
  overdue: { bg: "bg-danger-bg", fg: "text-danger-fg", icon: "🔴" },
  today: { bg: "bg-warning-bg", fg: "text-warning-fg", icon: "🟠" },
  week: { bg: "bg-caution-bg", fg: "text-caution-fg", icon: "🟡" },
  later: { bg: "bg-ok-bg", fg: "text-ok-fg", icon: "🟢" },
  none: { bg: "bg-surface-2", fg: "text-text-muted", icon: "" },
};
/** Бейдж дедлайна: цвет + точка + текст — цвет никогда не единственный носитель смысла. */
export function DeadlineBadge({ tone, label }: { tone: DeadlineTone; label: string }) {
  const t = TONE[tone];
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-pill px-2 py-0.5 text-xs font-semibold tnum", t.bg, t.fg)} aria-label={`Дедлайн: ${label}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}

/** Кольцо прогресса по подзадачам; 100 % — золото. */
export function ProgressRing({ ratio, size = 40, label, stroke = 4 }: { ratio: number; size?: number; label?: string; stroke?: number }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const pct = Math.round(ratio * 100);
  const gold = pct >= 100;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `Выполнено ${pct}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-surface-3)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={gold ? "var(--color-plasma-fg)" : "var(--color-accent)"} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, ratio)))} className="anim-ring" />
      </svg>
      <span aria-hidden className={cx("absolute font-display font-bold tnum", size < 40 ? "text-[10px]" : "text-xs", gold ? "text-plasma-fg" : "text-text")}>{gold && size < 34 ? "✓" : `${pct}%`}</span>
    </div>
  );
}

/** Сегмент «Пойду / Не пойду» — активный сегмент едет пружиной. */
export function Segmented<T extends string>({ value, options, onChange, ariaLabel }: { value: T | null; options: { value: T; label: string; tone?: "accent" | "muted" }[]; onChange: (v: T | null) => void; ariaLabel: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const activeIdx = options.findIndex((o) => o.value === value);
  // Пилюля — один абсолютный слой; между кнопками едет CSS-transition (замер после layout).
  useLayoutEffect(() => {
    const el = root.current?.querySelectorAll<HTMLButtonElement>("button")[activeIdx];
    setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, [activeIdx, options.length]);
  const tone = options[activeIdx]?.tone;
  return (
    <div ref={root} role="radiogroup" aria-label={ariaLabel} className="relative inline-flex rounded-pill border border-border bg-surface-2 p-0.5">
      {pill && <span aria-hidden className={cx("anim-pill absolute inset-y-0.5 rounded-pill", tone === "muted" ? "bg-surface-3" : "bg-accent")} style={{ left: pill.x, width: pill.w }} />}
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(active ? null : o.value)}
            className={cx("relative rounded-pill px-3 py-1 text-xs font-medium transition-colors", active ? (o.tone === "muted" ? "text-text" : "text-accent-fg") : "text-text-muted hover:text-text")}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function KpiTile({ label, value, hint, gold, className, art }: { label: string; value: ReactNode; hint?: string; gold?: boolean; className?: string; art?: ReactNode }) {
  return (
    <div className={cx("surface flex items-center gap-3 px-4 py-3.5", className)}>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="caps text-text-muted">{label}</span>
        <span className={cx("font-display text-kpi font-bold leading-tight tnum", gold ? "text-plasma-fg" : "text-text")}>{value}</span>
        {hint && <span className="text-xs text-text-subtle">{hint}</span>}
      </div>
      {art}
    </div>
  );
}

export function EmptyState({ icon, title, hint, action }: { icon?: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border-strong px-6 py-10 text-center">
      {icon && <div className="text-text-subtle">{icon}</div>}
      <p className="font-medium">{title}</p>
      {hint && <p className="max-w-sm text-sm text-text-muted">{hint}</p>}
      {action}
    </div>
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} onClick={onChange}
      className={cx("grid size-6 shrink-0 place-items-center rounded-[7px] border transition-colors", checked ? "border-accent bg-accent" : "border-border-strong bg-transparent hover:border-accent")}>
      <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="var(--color-accent-fg)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 8.5l3 3 7-7" pathLength={1} className="anim-check" style={{ strokeDashoffset: checked ? 0 : 1, opacity: checked ? 1 : 0 }} />
      </svg>
    </button>
  );
}

export { cx };
