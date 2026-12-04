"use client";
import { iconColor, validTaskColor } from "@/lib/domain/task-color";
import { Briefcase, Check, Coffee, GraduationCap, HeartPulse, Home, Rocket, Tag, Target, User, Users, Wallet, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/primitives";
import type { Category, CategoryKey, TaskColorMode } from "@/lib/db/types";

/** Иконка категории по её цвету-ключу: у каждой «сферы» своя пиктограмма, а не первая буква названия. */
export const CATEGORY_ICON: Record<CategoryKey, LucideIcon> = {
  study: GraduationCap, personal: User, work: Briefcase, projects: Rocket, health: HeartPulse,
  finance: Wallet, home: Home, family: Users, rest: Coffee, other: Tag,
};

export function CatAvatar({ mode = "avatar", color, category, done, goal }: { mode?: TaskColorMode; color?: string; category?: Category; done?: boolean; goal?: boolean }) {
  const Icon = category ? CATEGORY_ICON[category.color] ?? Tag : Tag;
  const rgb = validTaskColor(color);
  const fill = mode === "avatar" ? rgb : undefined;
  return (
    <span className="relative grid size-full place-items-center" aria-hidden>
      <span className={cx("grid size-full place-items-center rounded-full text-ink-on-fill", done && "opacity-50")} style={{
        backgroundColor: fill ?? (category ? `var(--color-cat-${category.color}-fill)` : "var(--color-surface-3)"),
        color: fill ? iconColor(fill) : category ? undefined : "var(--color-text-muted)",
      }}>
        {done ? <Check className="size-5" strokeWidth={2.5} /> : <Icon className="size-5" strokeWidth={2} />}
      </span>
      {rgb && mode === "dot" && <span className="absolute -left-0.5 top-0 size-2.5 rounded-full border border-text-muted" style={{ backgroundColor: rgb }} />}
      {goal && !done && <span className="absolute -bottom-0.5 -right-0.5 grid size-4.5 place-items-center rounded-full border-2 border-bg-1 bg-plasma-fg text-ink-on-fill"><Target className="size-2.5" strokeWidth={3} /></span>}
    </span>
  );
}

/** Аватар с произвольной иконкой на заливке — для строк разделов (Спорт, Финансы, Настройки) и служебных строк. */
export function IconAvatar({ icon: Icon, tone = "surface", children }: { icon?: LucideIcon; tone?: "surface" | "accent" | "plasma" | "health" | "comet"; children?: ReactNode }) {
  const bg = { surface: "bg-surface-3 text-text", accent: "bg-accent text-accent-fg", plasma: "bg-plasma-bg text-plasma-fg", health: "bg-cat-health-fill text-ink-on-fill", comet: "bg-comet-bg text-comet-fg" }[tone];
  return <span className={cx("grid size-full place-items-center rounded-full", bg)} aria-hidden>{Icon ? <Icon className="size-5" strokeWidth={2} /> : children}</span>;
}
