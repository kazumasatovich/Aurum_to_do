import { describe, expect, it } from "vitest";
import type { Task } from "@/lib/db/types";
import { buildHints } from "@/lib/domain/hints";

const base = (p: Partial<Task>): Task => ({ id: p.id ?? Math.random().toString(36).slice(2), title: "t", kind: "task", status: "todo", priority: null, tags: [], order: 0, reminders: [], links: [], attachmentIds: [], createdAt: "", updatedAt: "", ...p });
const TODAY = "2026-09-14";

describe("smart hints", () => {
  it("просроченное → перенос на завтра; скорый дедлайн + окно → слот; WIP → доска", () => {
    const tasks = [
      base({ id: "a", title: "Старая", due: { date: "2026-09-10" } }),
      base({ id: "b", title: "Скоро", due: { date: "2026-09-15" } }),
      ...[1, 2, 3, 4].map((i) => base({ id: `d${i}`, title: `В работе ${i}`, status: "doing" })),
    ];
    const h = buildHints({ today: TODAY, minutes: 10 * 60, tasks, windows: [{ start: "13:10", end: "15:30", minutes: 140 }], focusMinToday: 0 });
    expect(h.map((x) => x.id)).toEqual(["overdue", "soon-b", "wip"]);
    expect(h[0].action).toMatchObject({ kind: "reschedule-overdue", taskIds: ["a"], date: "2026-09-15" });
    expect(h[1].action).toMatchObject({ kind: "schedule", taskId: "b", date: TODAY, start: "13:10", end: "14:10" });
  });
  it("после 14:00 без фокуса — совет начать; окно позже текущего времени сдвигает старт", () => {
    const tasks = [base({ id: "b", title: "Скоро", due: { date: "2026-09-20" } })];
    const h = buildHints({ today: TODAY, minutes: 15 * 60, tasks, windows: [{ start: "13:10", end: "18:00", minutes: 290 }], focusMinToday: 0 });
    expect(h.map((x) => x.id)).toEqual(["no-focus", "big-b"]);
    expect(h[1].action).toMatchObject({ kind: "schedule", start: "15:05", end: "16:35" });
  });
  it("нет проблем — нет подсказок", () => {
    expect(buildHints({ today: TODAY, minutes: 9 * 60, tasks: [], windows: [], focusMinToday: 30 })).toEqual([]);
  });
});
