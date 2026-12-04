"use client";
import { taskBackground } from "@/components/tasks/TaskColor";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/primitives";

/** Трёхпанельный шелл (рельса — список — контент), как в Telegram.
    Desktop: список слева (360px) + контент справа на обоях. Mobile: показывается список, а при выборе — контент с кнопкой «назад». */
export function TwoPane({ list, children, showDetail, onBack, listClassName, mobileBar }: { list: ReactNode; children: ReactNode; showDetail: boolean; onBack?: () => void; listClassName?: string; mobileBar?: ReactNode }) {
  return (
    <div className="two-pane">
      <aside className={cx("list-pane", showDetail && "max-md:hidden", listClassName)} aria-label="Список">{list}</aside>
      <section className={cx("content-pane", !showDetail && "max-md:hidden")}>
        {mobileBar && <div className="mb-3 md:hidden">{mobileBar}</div>}
        {showDetail && onBack && (
          <button type="button" onClick={onBack} className="mb-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-text-muted hover:bg-surface-2 hover:text-text md:hidden"><ArrowLeft className="size-4" /> Назад</button>
        )}
        {children}
      </section>
    </div>
  );
}

/** Строка списка в стиле чата: аватар-кружок, заголовок, превью, справа время/бейдж. */
export function Row({ taskColor, avatar, title, preview, meta, badge, active, onClick, strike, tone }: { taskColor?: string; avatar: ReactNode; title: ReactNode; preview?: ReactNode; meta?: ReactNode; badge?: ReactNode; active?: boolean; onClick?: () => void; strike?: boolean; tone?: "default" | "danger" | "plasma" }) {
  return (
    <button type="button" onClick={onClick} style={taskBackground(taskColor, "background")} aria-current={active ? "true" : undefined}
      className={cx("row", active && "row--active")}>
      <span className="row-avatar">{avatar}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className={cx("row-title", strike && "line-through text-text-muted", tone === "danger" && "text-danger-fg", tone === "plasma" && "text-plasma-fg")}>{title}</span>
          {meta && <span className="ml-auto shrink-0 text-[11px] tnum text-text-subtle">{meta}</span>}
        </span>
        <span className="flex items-center gap-2">
          {preview && <span className="row-preview">{preview}</span>}
          {badge && <span className="ml-auto shrink-0">{badge}</span>}
        </span>
      </span>
    </button>
  );
}

/** Шапка панели-списка: заголовок + действия справа, поиск ниже (как в Telegram). */
export function PaneHeader({ title, subtitle, actions, children }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="pane-header">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1"><h1 className="truncate font-display text-lg font-bold leading-tight">{title}</h1>{subtitle && <p className="truncate text-xs text-text-muted">{subtitle}</p>}</div>
        {actions}
      </div>
      {children}
    </div>
  );
}
