"use client";
import { useEffect, useMemo, useState, type RefObject } from "react";
import { Link2, Search, Trash2, X } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { linkTasks, unlinkTasks } from "@/lib/db/actions";
import type { DepKind, Task } from "@/lib/db/types";

export interface Edge { from: string; to: string; kind: DepKind; done: boolean }

/** Все рёбра графа: after — стрелка от предшественника к задаче; part — линия без направления (дедуп по паре). */
export function collectEdges(tasks: Task[]): Edge[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const out: Edge[] = []; const seen = new Set<string>();
  for (const t of tasks) for (const d of t.deps ?? []) {
    const o = byId.get(d.taskId); if (!o) continue;
    const key = d.kind === "part" ? [t.id, o.id].sort().join("|") : `${o.id}>${t.id}`;
    if (seen.has(key)) continue; seen.add(key);
    out.push(d.kind === "after" ? { from: o.id, to: t.id, kind: "after", done: o.status === "done" } : { from: o.id, to: t.id, kind: "part", done: false });
  }
  return out;
}

/** Задача заблокирована, если хоть один предшественник («после») не закрыт. */
export function blockers(t: Task, byId: Map<string, Task>): Task[] {
  return (t.deps ?? []).filter((d) => d.kind === "after").map((d) => byId.get(d.taskId)).filter((x): x is Task => !!x && x.status !== "done");
}

type Pt = { x: number; y: number; w: number; h: number };

/** SVG-слой связей поверх колонок: считает прямоугольники карточек относительно контейнера и рисует кривые.
    after → стрелка (сплошная, зелёная когда предшественник закрыт); part → линия с кружками на концах (маджента). */
export function LinkLayer({ container, edges, tick }: { container: RefObject<HTMLDivElement | null>; edges: Edge[]; tick: number }) {
  const [rects, setRects] = useState<Map<string, Pt>>(new Map());
  const [size, setSize] = useState({ w: 0, h: 0 });
  const measure = () => {
    const root = container.current; if (!root) return;
    const base = root.getBoundingClientRect();
    const m = new Map<string, Pt>();
    root.querySelectorAll<HTMLElement>("[data-task-id]").forEach((el) => { const r = el.getBoundingClientRect(); m.set(el.dataset.taskId!, { x: r.left - base.left + root.scrollLeft, y: r.top - base.top + root.scrollTop, w: r.width, h: r.height }); });
    setRects(m); setSize({ w: root.scrollWidth, h: root.scrollHeight });
  };
  useEffect(() => {
    const root = container.current; if (!root) return;
    let raf = 0;
    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    schedule();
    const ro = new ResizeObserver(schedule); ro.observe(root);
    root.querySelectorAll<HTMLElement>("[data-task-id]").forEach((el) => ro.observe(el));
    window.addEventListener("resize", schedule);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("resize", schedule); };
  }, [edges, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const paths = useMemo(() => edges.map((e) => {
    const a = rects.get(e.from), b = rects.get(e.to); if (!a || !b) return null;
    const sameCol = Math.abs(a.x - b.x) < 8;
    let x1: number, y1: number, x2: number, y2: number, d: string;
    if (sameCol) {
      const top = a.y < b.y ? a : b, bottom = a.y < b.y ? b : a;
      x1 = top.x + 10; y1 = top.y + top.h; x2 = bottom.x + 10; y2 = bottom.y;
      if (a.y > b.y) [x1, y1, x2, y2] = [x2, y2, x1, y1];
      const c = Math.max(24, Math.abs(y2 - y1) / 2);
      d = `M ${x1} ${y1} C ${x1 - c} ${y1 + (y2 > y1 ? c / 2 : -c / 2)}, ${x2 - c} ${y2 - (y2 > y1 ? c / 2 : -c / 2)}, ${x2} ${y2}`;
    } else {
      const leftFirst = a.x < b.x;
      x1 = leftFirst ? a.x + a.w : a.x; y1 = a.y + a.h / 2; x2 = leftFirst ? b.x : b.x + b.w; y2 = b.y + b.h / 2;
      const c = Math.max(40, Math.abs(x2 - x1) / 2);
      d = `M ${x1} ${y1} C ${x1 + (leftFirst ? c : -c)} ${y1}, ${x2 - (leftFirst ? c : -c)} ${y2}, ${x2} ${y2}`;
    }
    return { ...e, d, x1, y1, x2, y2 };
  }).filter((p): p is NonNullable<typeof p> => !!p), [edges, rects]);
  if (!paths.length) return null;
  return (
    <svg className="pointer-events-none absolute left-0 top-0 z-[6]" width={size.w} height={size.h} aria-hidden>
      <defs>
        <marker id="arrow-wait" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-nebula-fg)" /></marker>
        <marker id="arrow-done" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-ok-fg)" /></marker>
      </defs>
      {paths.map((p) => p.kind === "after" ? (
        <path key={`${p.from}>${p.to}`} d={p.d} fill="none" stroke={p.done ? "var(--color-ok-fg)" : "var(--color-nebula-fg)"} strokeWidth={2} strokeDasharray={p.done ? undefined : "6 4"} markerEnd={p.done ? "url(#arrow-done)" : "url(#arrow-wait)"} opacity={0.9} />
      ) : (
        <g key={`${p.from}|${p.to}`} stroke="var(--color-plasma-fg)" fill="var(--color-plasma-fg)" opacity={0.85}>
          <path d={p.d} fill="none" strokeWidth={2} />
          <circle cx={p.x1} cy={p.y1} r={3.5} /><circle cx={p.x2} cy={p.y2} r={3.5} />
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
