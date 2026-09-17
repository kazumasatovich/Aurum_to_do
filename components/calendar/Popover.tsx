"use client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

/** Всплывающая карточка у элемента календаря: на desktop — рядом с якорем (не выходя за экран), на телефоне — нижний шит.
    Закрывается по Esc, клику вне и кнопке. */
export function Popover({ anchor, onClose, title, children }: { anchor: DOMRect; onClose: () => void; title: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight, pad = 8;
    let left = anchor.right + pad, top = anchor.top;
    if (left + w > window.innerWidth - pad) left = anchor.left - w - pad;
    if (left < pad) left = Math.max(pad, Math.min(anchor.left, window.innerWidth - w - pad));
    if (top + h > window.innerHeight - pad) top = Math.max(pad, window.innerHeight - h - pad);
    setPos({ left, top });
  }, [anchor]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    window.addEventListener("keydown", onKey); window.addEventListener("pointerdown", onDown, true);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown, true); };
  }, [onClose]);
  return (
    <div ref={ref} role="dialog" aria-label={typeof title === "string" ? title : undefined}
      className="glass fixed z-[var(--z-dialog)] w-[calc(100vw-1.5rem)] max-w-sm space-y-3 p-4 max-md:inset-x-3 max-md:bottom-20 max-md:!left-3 max-md:!top-auto"
      style={{ left: pos?.left ?? anchor.right + 8, top: pos?.top ?? anchor.top, visibility: pos ? "visible" : "hidden" }}>
      <div className="relative flex items-start gap-2">
        <div className="min-w-0 flex-1 font-display text-base font-semibold leading-tight">{title}</div>
        <button type="button" onClick={onClose} aria-label="Закрыть" className="rounded-md p-1 text-text-muted hover:bg-surface-2 hover:text-text"><X className="size-4" /></button>
      </div>
      <div className="relative space-y-3 text-sm">{children}</div>
    </div>
  );
}
