"use client";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { cx } from "@/components/ui/primitives";

const ITEMS = "[role=menuitem],[role=menuitemradio]";

/** Всплывающее меню у кнопки «⋯»: в портале (колонки доски обрезают overflow, карточки двигает dnd-kit),
    позиция — под кнопкой с переворотом вверх у нижнего края. Стрелки ↑↓, Esc, клик мимо — закрыть. */
export function PopMenu({ anchor, point, label, onClose, children }: { anchor: HTMLElement; point?: { x: number; y: number }; label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const a = anchor.getBoundingClientRect(), m = el.getBoundingClientRect();
    const left = Math.max(8, Math.min(point?.x ?? a.right - m.width, window.innerWidth - m.width - 8));
    const below = (point?.y ?? a.bottom) + 4, above = (point?.y ?? a.top) - m.height - 4;
    el.style.left = `${left}px`;
    el.style.top = `${below + m.height > window.innerHeight - 8 && above > 8 ? above : Math.min(below, window.innerHeight - m.height - 8)}px`;
    el.style.visibility = "visible";
    el.querySelector<HTMLElement>(ITEMS)?.focus();
  }, [anchor, point]);
  useEffect(() => {
    const close = () => { onClose(); anchor.focus(); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
      if (e.key === "Tab") { onClose(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const items = [...(ref.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])].filter((x) => !x.hasAttribute("disabled"));
      const i = items.indexOf(document.activeElement as HTMLElement);
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    };
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose(); };
    const onScroll = (e: Event) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onClose);
    return () => { window.removeEventListener("keydown", onKey, true); window.removeEventListener("pointerdown", onDown, true); window.removeEventListener("scroll", onScroll, true); window.removeEventListener("resize", onClose); };
  }, [anchor, onClose]);
  return createPortal(
    <div ref={ref} role="menu" aria-label={label} style={{ position: "fixed", top: 0, left: 0, visibility: "hidden" }} className="surface z-[var(--z-overlay)] w-60 space-y-0.5 p-1 text-sm shadow-3 anim-drawer">
      {children}
    </div>,
    document.body,
  );
}

export function MenuItem({ icon, children, onSelect, danger, hint, disabled }: { icon?: ReactNode; children: ReactNode; onSelect: () => void; danger?: boolean; hint?: string; disabled?: boolean }) {
  return (
    <button type="button" role="menuitem" disabled={disabled} onClick={onSelect} className={cx("flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left outline-none hover:bg-surface-2 focus-visible:bg-surface-2 disabled:opacity-50", danger ? "text-danger-fg" : "text-text")}>
      <span className="grid size-4 shrink-0 place-items-center text-text-muted [&>svg]:size-4" aria-hidden>{icon}</span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint && <kbd className="shrink-0 font-mono text-[10px] text-text-subtle">{hint}</kbd>}
    </button>
  );
}

/** Группа «одно из»: строка компактных переключателей внутри меню (статус, приоритет). */
export function MenuChoice<T extends string>({ label, value, options, onSelect }: { label: string; value: T | null; options: { value: T | null; label: string; title?: string; tone?: string }[]; onSelect: (v: T | null) => void }) {
  return (
    <div className="px-2.5 py-1.5">
      <div className="caps mb-1 text-[10px] text-text-subtle">{label}</div>
      <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button key={o.label} type="button" role="menuitemradio" aria-checked={on} title={o.title} onClick={() => onSelect(o.value)}
              className={cx("inline-flex min-w-8 items-center justify-center gap-1 rounded-md border px-2 py-1 text-xs font-medium outline-none focus-visible:border-accent", on ? cx("border-transparent", o.tone ?? "bg-accent text-accent-fg") : "border-border text-text-muted hover:text-text")}>
              {on && <Check className="size-3" aria-hidden />}{o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const MenuSep = () => <div role="separator" className="mx-1 my-1 h-px bg-border" />;
