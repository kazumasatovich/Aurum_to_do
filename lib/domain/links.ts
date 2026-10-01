// Граф связей между делами (доска): рёбра, блокировки, хабы для раскраски и что показывать.
import type { DepKind, Task } from "@/lib/db/types";

/** done — предшественник «после» закрыт (линия сплошная); closed — хотя бы один конец ребра в «Готово». */
export interface Edge { from: string; to: string; kind: DepKind; done: boolean; closed: boolean }

/** Все рёбра графа: after — стрелка от предшественника к задаче; part — линия без направления (дедуп по паре). */
export function collectEdges(tasks: Task[]): Edge[] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const out: Edge[] = []; const seen = new Set<string>();
  for (const t of tasks) for (const d of t.deps ?? []) {
    const o = byId.get(d.taskId); if (!o) continue;
    const key = d.kind === "part" ? [t.id, o.id].sort().join("|") : `${o.id}>${t.id}`;
    if (seen.has(key)) continue; seen.add(key);
    const closed = o.status === "done" || t.status === "done";
    out.push(d.kind === "after" ? { from: o.id, to: t.id, kind: "after", done: o.status === "done", closed } : { from: o.id, to: t.id, kind: "part", done: false, closed });
  }
  return out;
}

/** По умолчанию связи с готовыми делами скрыты — они больше ничего не блокируют и только путают линии. */
export const visibleEdges = (edges: Edge[], showClosed: boolean) => (showClosed ? edges : edges.filter((e) => !e.closed));

/** Задача заблокирована, если хоть один предшественник («после») не закрыт. */
export function blockers(t: Task, byId: Map<string, Task>): Task[] {
  return (t.deps ?? []).filter((d) => d.kind === "after").map((d) => byId.get(d.taskId)).filter((x): x is Task => !!x && x.status !== "done");
}

/** Узлы-«хабы» в порядке первого появления — стабильная раскраска. */
export const hubsOf = (edges: Edge[]) => { const out: string[] = []; for (const e of edges) if (!out.includes(e.from)) out.push(e.from); return out; };
