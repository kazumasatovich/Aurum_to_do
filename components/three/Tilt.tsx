"use client";
import { useCallback, useRef, type PointerEvent, type ReactNode } from "react";
import { cx } from "@/components/ui/primitives";

/** Наклон карточки к курсору (±max°). Только для мыши; на тач и при reduced-motion — обычный div. */
export function Tilt({ children, className, max = 5, as: Tag = "div" }: { children: ReactNode; className?: string; max?: number; as?: "div" | "section" | "article" }) {
  const ref = useRef<HTMLElement | null>(null);
  const onMove = useCallback((e: PointerEvent<HTMLElement>) => {
    const el = ref.current; if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--tilt-x", `${(x * max * 2).toFixed(2)}deg`);
    el.style.setProperty("--tilt-y", `${(-y * max * 2).toFixed(2)}deg`);
  }, [max]);
  const reset = useCallback(() => { const el = ref.current; if (!el) return; el.style.setProperty("--tilt-x", "0deg"); el.style.setProperty("--tilt-y", "0deg"); }, []);
  const C = Tag as "div";
  return <C ref={ref as React.RefObject<HTMLDivElement>} onPointerMove={onMove} onPointerLeave={reset} className={cx("tilt", className)}>{children}</C>;
}
