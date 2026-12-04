"use client";
import { useEffect, useMemo, useState, type RefObject } from "react";
import { Link2, Search, Trash2, X } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { linkTasks, unlinkTasks } from "@/lib/db/actions";
import type { DepKind, Task } from "@/lib/db/types";
import { hubsOf, type Edge } from "@/lib/domain/links";

export { blockers, collectEdges, hubsOf, visibleEdges, type Edge } from "@/lib/domain/links";

type Pt = { x: number; y: number; w: number; h: number };
function cardId(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLElement>("[data-task-id]")?.dataset.taskId ?? null : null;
}

/** Палитра связей: каждой «точке схода» (предшественник / общее задание) — свой цвет, чтобы линии не сливались. */
export const LINK_COLORS = ["plasma-fg", "comet-fg", "star-fg", "ember-fg", "caution-fg", "ok-fg", "nebula-fg", "chart-6"] as const;
export const linkColorOf = (hubId: string, hubs: string[]) => `var(--color-${LINK_COLORS[Math.max(0, hubs.indexOf(hubId)) % LINK_COLORS.length]})`;

/** SVG-слой связей поверх колонок: считает прямоугольники карточек относительно контейнера и рисует кривые.
    Цвет — по хабу (from); точки крепления веером по краю карточки, чтобы несколько линий к одной карточке не сходились в одну точку;
    под каждой линией — тёмный ореол, поэтому пересечения читаются. after → стрелка (пунктир, пока предшественник открыт); part → линия с кружками. */
export function LinkLayer({ container, edges, tick }: { container: RefObject<HTMLDivElement | null>; edges: Edge[]; tick: number }) {
  const [rects, setRects] = useState<Map<string, Pt>>(new Map());
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const enter = (event: PointerEvent) => { if (event.pointerType !== "touch") setHovered(cardId(event.target)); };
    const leave = () => setHovered(null);
    const focus = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.matches(":focus-visible")) setHovered(null);
      setFocused(cardId(event.target));
    };
    const blur = (event: FocusEvent) => setFocused(cardId(event.relatedTarget));
    root.addEventListener("pointerover", enter);
    root.addEventListener("pointerleave", leave);
    root.addEventListener("focusin", focus);
    root.addEventListener("focusout", blur);
    return () => {
      root.removeEventListener("pointerover", enter);
      root.removeEventListener("pointerleave", leave);
      root.removeEventListener("focusin", focus);
      root.removeEventListener("focusout", blur);
    };
  }, [container]);
  const measure = () => {
    const root = container.current; if (!root) return;
    const base = root.getBoundingClientRect();
    const m = new Map<string, Pt>();
    root.querySelectorAll<HTMLElement>("[data-task-id]").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) m.set(el.dataset.taskId!, { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
    });
    setRects(m);
  };
  useEffect(() => {
    const root = container.current; if (!root) return;
    // setTimeout, а не rAF: в фоновой вкладке rAF не срабатывает, и связи не рисовались бы после переключения назад
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = (delay = 16) => { clearTimeout(timer); timer = setTimeout(measure, delay); };
    // после dnd dnd-kit доводит карточки анимацией ~250 мс — меряем несколько раз, пока всё не встанет
    const timers = [0, 120, 320, 600].map((d) => setTimeout(measure, d));
    const ro = new ResizeObserver(() => schedule()); ro.observe(root);
    root.querySelectorAll<HTMLElement>("[data-task-id]").forEach((el) => ro.observe(el));
    const mo = new MutationObserver(() => schedule(60)); mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    const onEnd = () => schedule(30); root.addEventListener("transitionend", onEnd);
    const onResize = () => schedule(); window.addEventListener("resize", onResize);
    return () => { clearTimeout(timer); timers.forEach(clearTimeout); ro.disconnect(); mo.disconnect(); root.removeEventListener("transitionend", onEnd); window.removeEventListener("resize", onResize); };
  }, [edges, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const hubs = useMemo(() => hubsOf(edges), [edges]);
  const paths = useMemo(() => {
    // 1. у каждого ребра — сторона крепления на обеих карточках
    type End = { id: string; side: "L" | "R" | "T" | "B"; otherY: number; otherX: number };
    const ends: { e: Edge; a: End; b: End }[] = [];
    for (const e of edges) {
      const a = rects.get(e.from), b = rects.get(e.to); if (!a || !b) continue;
      const sameCol = Math.abs(a.x - b.x) < 8;
      // в одной колонке — обе точки на левом краю, скобкой наружу (не через карточки)
      if (sameCol) ends.push({ e, a: { id: e.from, side: "L", otherY: b.y + b.h / 2, otherX: b.x - 1 }, b: { id: e.to, side: "L", otherY: a.y + a.h / 2, otherX: a.x - 1 } });
      else { const leftFirst = a.x < b.x; ends.push({ e, a: { id: e.from, side: leftFirst ? "R" : "L", otherY: b.y + b.h / 2, otherX: b.x }, b: { id: e.to, side: leftFirst ? "L" : "R", otherY: a.y + a.h / 2, otherX: a.x } }); }
    }
    // 2. веер: на каждой стороне карточки точки распределяются по порядку «куда идёт линия»
    const slots = new Map<string, End[]>();
    for (const x of ends) for (const en of [x.a, x.b]) { const k = `${en.id}:${en.side}`; slots.set(k, [...(slots.get(k) ?? []), en]); }
    const pos = new Map<End, { x: number; y: number }>();
    for (const [k, list] of slots) {
      const [id, side] = k.split(":"); const r = rects.get(id)!;
      const sorted = [...list].sort((p, q) => (side === "L" || side === "R" ? p.otherY - q.otherY : p.otherX - q.otherX));
      sorted.forEach((en, i) => {
        const t = (i + 1) / (sorted.length + 1);
        if (side === "L") pos.set(en, { x: r.x, y: r.y + 10 + (r.h - 20) * t });
        else if (side === "R") pos.set(en, { x: r.x + r.w, y: r.y + 10 + (r.h - 20) * t });
        else if (side === "T") pos.set(en, { x: r.x + 12 + (r.w - 24) * t * 0.5, y: r.y });
        else pos.set(en, { x: r.x + 12 + (r.w - 24) * t * 0.5, y: r.y + r.h });
      });
    }
    // 3. кривые с индивидуальным изгибом
    return ends.map(({ e, a, b }, idx) => {
      const p1 = pos.get(a)!, p2 = pos.get(b)!;
      const hubIdx = Math.max(0, hubs.indexOf(e.from));
      const color = linkColorOf(e.from, hubs);
      let d: string;
      const sameCol = a.side === b.side;
      if (sameCol) {
        const bulge = 30 + (hubIdx % 4) * 12; // скобка слева от карточек, у каждого хаба свой вынос
        d = `M ${p1.x} ${p1.y} C ${p1.x - bulge} ${p1.y}, ${p2.x - bulge} ${p2.y}, ${p2.x} ${p2.y}`;
      } else if (a.side === "L" || a.side === "R") {
        const dir = a.side === "R" ? 1 : -1; const c = Math.max(40, Math.abs(p2.x - p1.x) / 2) + (idx % 3) * 10;
        d = `M ${p1.x} ${p1.y} C ${p1.x + dir * c} ${p1.y}, ${p2.x - dir * c} ${p2.y}, ${p2.x} ${p2.y}`;
      } else {
        const down = a.side === "B" ? 1 : -1; const bulge = 26 + (hubIdx % 4) * 10; const c = Math.max(24, Math.abs(p2.y - p1.y) / 2);
        d = `M ${p1.x} ${p1.y} C ${p1.x - bulge} ${p1.y + down * c / 2}, ${p2.x - bulge} ${p2.y - down * c / 2}, ${p2.x} ${p2.y}`;
      }
      return { ...e, d, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, color, hubIdx };
    });
  }, [edges, rects, hubs]);
  if (!paths.length) return null;
  const active = hovered ?? focused;
  const connected = paths.some((p) => p.from === active || p.to === active);
  return (
    <svg className="board-links pointer-events-none absolute inset-0 z-[6]" width="100%" height="100%" aria-hidden>
      <defs>
        {LINK_COLORS.map((c, i) => <marker key={c} id={`arrow-${i}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill={`var(--color-${c})`} /></marker>)}
      </defs>
      {paths.map((p) => (
        <g key={`${p.kind}:${p.from}>${p.to}`} data-emphasis={connected ? p.from === active || p.to === active ? "active" : "muted" : undefined}>
          <path d={p.d} fill="none" stroke="var(--color-bg-0)" strokeWidth={5} opacity={0.85} />
          {p.kind === "after" ? (
            <path d={p.d} fill="none" stroke={p.color} strokeWidth={2} strokeDasharray={p.done ? undefined : "6 4"} markerEnd={`url(#arrow-${p.hubIdx % LINK_COLORS.length})`} opacity={0.95} />
          ) : (
            <g stroke={p.color} fill={p.color} opacity={0.95}>
              <path d={p.d} fill="none" strokeWidth={2} />
              <circle cx={p.x1} cy={p.y1} r={3.5} /><circle cx={p.x2} cy={p.y2} r={3.5} />
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

/** Редактор связей задачи: список существующих + добавить (поиск по названию, вид связи). */
export function LinkEditor({ task, all, onClose }: { task: Task; all: Task[]; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<DepKind>("after");
  const byId = useMemo(() => new Map(all.map((t) => [t.id, t])), [all]);
  const linked = useMemo(() => {
    const mine = (task.deps ?? []).map((d) => ({ other: byId.get(d.taskId), kind: d.kind, dir: "out" as const }));
    const theirs = all.filter((t) => (t.deps ?? []).some((d) => d.taskId === task.id)).map((t) => ({ other: t, kind: t.deps!.find((d) => d.taskId === task.id)!.kind, dir: "in" as const }));
    return [...mine, ...theirs].filter((x) => x.other);
  }, [task, all, byId]);
  const linkedIds = new Set(linked.map((l) => l.other!.id));
  const options = all.filter((t) => t.id !== task.id && !t.parentId && !linkedIds.has(t.id) && (!q || t.title.toLowerCase().includes(q.toLowerCase()))).slice(0, 8);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="fixed inset-0 z-[var(--z-dialog)] grid place-items-center bg-bg-0/60 p-4" role="presentation" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Связи: ${task.title}`} onClick={(e) => e.stopPropagation()} className="glass anim-drawer w-full max-w-md space-y-3 p-4">
        <div className="relative flex items-start gap-2">
          <div className="min-w-0 flex-1"><div className="caps text-text-muted"><Link2 className="mr-1 inline size-3.5" aria-hidden />Связи</div><div className="truncate font-display text-base font-semibold">{task.title}</div></div>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="rounded-md p-1 text-text-muted hover:bg-surface-2 hover:text-text"><X className="size-4" /></button>
        </div>
        {linked.length > 0 && (
          <ul className="relative space-y-1 text-sm">
            {linked.map((l) => (
              <li key={l.other!.id} className="flex items-center gap-2 rounded-md bg-surface-1 px-2.5 py-1.5">
                <span className={cx("shrink-0 rounded-sm px-1 text-[10px] font-semibold", l.kind === "after" ? "bg-nebula-bg text-nebula-fg" : "bg-plasma-bg text-plasma-fg")}>{l.kind === "after" ? (l.dir === "out" ? "после" : "перед") : "часть"}</span>
                <span className={cx("min-w-0 flex-1 truncate", l.other!.status === "done" && "text-text-subtle line-through")}>{l.other!.title}</span>
                <button type="button" onClick={() => unlinkTasks(task.id, l.other!.id)} aria-label={`Убрать связь с «${l.other!.title}»`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button>
              </li>
            ))}
          </ul>
        )}
        <div className="relative space-y-2">
          <div role="radiogroup" aria-label="Вид связи" className="inline-flex rounded-pill border border-border bg-surface-2 p-0.5 text-xs">
            <button type="button" role="radio" aria-checked={kind === "after"} onClick={() => setKind("after")} className={cx("rounded-pill px-3 py-1 font-medium", kind === "after" ? "bg-nebula-fg text-ink-on-fill" : "text-text-muted")}>→ эта после…</button>
            <button type="button" role="radio" aria-checked={kind === "part"} onClick={() => setKind("part")} className={cx("rounded-pill px-3 py-1 font-medium", kind === "part" ? "bg-plasma-fg text-ink-on-fill" : "text-text-muted")}>● часть одного с…</button>
          </div>
          <label className="pane-search"><Search className="size-4 shrink-0" aria-hidden /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти дело" aria-label="Найти дело" /></label>
          <ul className="max-h-56 space-y-0.5 overflow-y-auto text-sm">
            {options.map((t) => <li key={t.id}><button type="button" onClick={async () => { await linkTasks(task.id, t.id, kind); setQ(""); }} className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-surface-2"><span className="min-w-0 flex-1 truncate">{t.title}</span><span className="text-[11px] text-text-subtle">{t.status === "done" ? "готово" : t.status === "doing" ? "в работе" : ""}</span></button></li>)}
            {options.length === 0 && <li className="px-2.5 py-3 text-center text-xs text-text-subtle">Ничего не найдено</li>}
          </ul>
          <p className="text-[11px] text-text-subtle">«После» — стрелка на доске, задача ждёт предшественника. «Часть одного» — линия без направления: несколько дел одного задания.</p>
        </div>
        <div className="relative flex justify-end"><Button size="sm" variant="primary" onClick={onClose}>Готово</Button></div>
      </div>
    </div>
  );
}
