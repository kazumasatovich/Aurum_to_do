// Предложения ментора — структурированный ответ Claude (tool `propose_changes`), которые пользователь применяет по одному.
import type { Priority } from "@/lib/db/types";

export type Proposal =
  | { kind: "add"; title: string; due?: string; priority?: Exclude<Priority, null>; goal?: boolean; category?: string; why: string; subtasks?: string[] }
  | { kind: "reschedule"; taskId: string; due: string; why: string }
  | { kind: "priority"; taskId: string; priority: Exclude<Priority, null>; why: string }
  | { kind: "defer"; taskId: string; why: string }
  | { kind: "focus"; taskId: string; why: string }
  | { kind: "done"; taskId: string; why: string }
  | { kind: "link"; taskId: string; otherId: string; linkKind: "after" | "part"; why: string }
  | { kind: "split"; taskId: string; subtasks: string[]; why: string };

export interface MentorTurn { role: "user" | "assistant"; text: string; proposals?: Proposal[]; at: string; applied?: number[] }

/** JSON-схема инструмента для Claude: одно предложение = одно действие с обоснованием. */
export const PROPOSE_TOOL = {
  name: "propose_changes",
  description: "Предложить конкретные изменения в планах студента: добавить/перенести/отложить/сфокусировать/закрыть/связать/разбить дела. Вызывай один раз в конце ответа, только с теми действиями, которые реально советуешь; пустой список — если менять нечего. Тексты — по-русски, коротко.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      proposals: {
        type: "array",
        items: {
          type: "object",
          properties: {
            kind: { type: "string", enum: ["add", "reschedule", "priority", "defer", "focus", "done", "link", "split"] },
            title: { type: "string", description: "для add: название нового дела" },
            taskId: { type: "string", description: "id существующего дела из снимка (кроме add)" },
            otherId: { type: "string", description: "для link: id второго дела" },
            linkKind: { type: "string", enum: ["after", "part"], description: "для link: after — taskId идёт после otherId; part — части одного задания" },
            due: { type: "string", description: "YYYY-MM-DD для add/reschedule" },
            priority: { type: "string", enum: ["A", "B", "C", "D"], description: "квадрант Эйзенхауэра: A срочно+важно, B важно, C срочно, D шум" },
            goal: { type: "boolean", description: "для add: это долгосрочная цель, а не задача" },
            category: { type: "string", description: "для add: название категории из снимка" },
            subtasks: { type: "array", items: { type: "string" }, description: "для add/split: подзадачи" },
            why: { type: "string", description: "одна фраза: почему именно это и сейчас" },
          },
          required: ["kind", "title", "taskId", "otherId", "linkKind", "due", "priority", "goal", "category", "subtasks", "why"],
          additionalProperties: false,
        },
      },
    },
    required: ["proposals"],
    additionalProperties: false,
  },
} as const;

/** Сырой вход инструмента (strict-схема требует все ключи, поэтому пустые — ""/false/[]) → чистые предложения. */
export function normalizeProposals(raw: unknown): Proposal[] {
  const list = (raw as { proposals?: Record<string, unknown>[] } | null)?.proposals ?? [];
  const out: Proposal[] = [];
  for (const p of list) {
    const why = String(p.why ?? "").trim();
    const kind = String(p.kind ?? "");
    const s = (k: string) => { const v = p[k]; return typeof v === "string" && v.trim() ? v.trim() : undefined; };
    const subs = Array.isArray(p.subtasks) ? (p.subtasks as unknown[]).map(String).map((x) => x.trim()).filter(Boolean) : [];
    if (kind === "add" && s("title")) out.push({ kind, title: s("title")!, due: s("due"), priority: s("priority") as Exclude<Priority, null> | undefined, goal: !!p.goal, category: s("category"), why, subtasks: subs.length ? subs : undefined });
    else if (kind === "reschedule" && s("taskId") && s("due")) out.push({ kind, taskId: s("taskId")!, due: s("due")!, why });
    else if (kind === "priority" && s("taskId") && s("priority")) out.push({ kind, taskId: s("taskId")!, priority: s("priority") as Exclude<Priority, null>, why });
    else if ((kind === "defer" || kind === "focus" || kind === "done") && s("taskId")) out.push({ kind, taskId: s("taskId")!, why });
    else if (kind === "link" && s("taskId") && s("otherId")) out.push({ kind, taskId: s("taskId")!, otherId: s("otherId")!, linkKind: s("linkKind") === "after" ? "after" : "part", why });
    else if (kind === "split" && s("taskId") && subs.length) out.push({ kind, taskId: s("taskId")!, subtasks: subs, why });
  }
  return out;
}

export const PROPOSAL_LABEL: Record<Proposal["kind"], string> = { add: "Добавить", reschedule: "Перенести", priority: "Приоритет", defer: "Отложить", focus: "В фокус", done: "Закрыть", link: "Связать", split: "Разбить" };
