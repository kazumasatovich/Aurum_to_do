import { describe, expect, it } from "vitest";
import type { Task } from "@/lib/db/types";
import { isUrgent, matrixBuckets, suggestQuadrant } from "@/lib/domain/eisenhower";
import { collectEdges, visibleEdges } from "@/lib/domain/links";
import { pastedName } from "@/lib/attachments/naming";

const T = "2026-10-01";
const mk = (id: string, p: Partial<Task> = {}) => ({ id, title: id, kind: "task", status: "todo", priority: null, tags: [], order: 0, reminders: [], links: [], attachmentIds: [], createdAt: "", updatedAt: "", ...p }) as Task;

describe("матрица Эйзенхауэра", () => {
  it("срочно — дедлайн в ближайшие 3 дня, просрочен или фокус сегодня", () => {
    expect(isUrgent(mk("a", { due: { date: "2026-10-04" } }), T)).toBe(true);
    expect(isUrgent(mk("a", { due: { date: "2026-10-05" } }), T)).toBe(false);
    expect(isUrgent(mk("a", { due: { date: "2026-09-20" } }), T)).toBe(true);
    expect(isUrgent(mk("a", { focusDate: T }), T)).toBe(true);
    expect(isUrgent(mk("a"), T)).toBe(false);
  });
  it("подсказка только при расхождении срочности: B→A, D→C при близком сроке; A→B, C→D когда срока нет или он дальше недели", () => {
    expect(suggestQuadrant(mk("a", { priority: "B", due: { date: "2026-10-02" } }), T)).toEqual({ to: "A", reason: "дедлайн завтра" });
    expect(suggestQuadrant(mk("a", { priority: "D", due: { date: "2026-09-29" } }), T)).toEqual({ to: "C", reason: "просрочено на 2 дн." });
    expect(suggestQuadrant(mk("a", { priority: "A" }), T)).toEqual({ to: "B", reason: "срока нет" });
    expect(suggestQuadrant(mk("a", { priority: "C", due: { date: "2026-10-20" } }), T)).toEqual({ to: "D", reason: "до дедлайна 19 дн." });
    // в пределах недели A остаётся A, без оценки и готовые — без подсказок
    expect(suggestQuadrant(mk("a", { priority: "A", due: { date: "2026-10-07" } }), T)).toBeNull();
    expect(suggestQuadrant(mk("a", { due: { date: "2026-10-02" } }), T)).toBeNull();
    expect(suggestQuadrant(mk("a", { priority: "B", status: "done", due: { date: "2026-10-02" } }), T)).toBeNull();
  });
  it("раскладка: готовые и удалённые не попадают, внутри квадранта — по дедлайну, без срока в конце", () => {
    const b = matrixBuckets([
      mk("x", { priority: "A", due: { date: "2026-10-09" } }), mk("y", { priority: "A" }), mk("z", { priority: "A", due: { date: "2026-10-03" } }),
      mk("n"), mk("d", { priority: "B", status: "done" }), mk("del", { priority: "B", deletedAt: T }),
    ]);
    expect(b.A.map((t) => t.id)).toEqual(["z", "x", "y"]);
    expect(b.none.map((t) => t.id)).toEqual(["n"]);
    expect(b.B).toEqual([]);
  });
});

describe("связи: готовые скрыты по умолчанию", () => {
  it("ребро закрыто, если любой конец в «Готово»; visibleEdges прячет их, пока не попросили", () => {
    const a = mk("a", { status: "done" }), b = mk("b", { deps: [{ taskId: "a", kind: "after" }] }), c = mk("c", { deps: [{ taskId: "b", kind: "part" }] }), d = mk("d", { status: "done", deps: [{ taskId: "c", kind: "after" }] });
    const edges = collectEdges([a, b, c, d]);
    expect(edges.map((e) => [e.from, e.to, e.closed])).toEqual([["a", "b", true], ["b", "c", false], ["c", "d", true]]);
    expect(visibleEdges(edges, false).map((e) => `${e.from}>${e.to}`)).toEqual(["b>c"]);
    expect(visibleEdges(edges, true)).toHaveLength(3);
  });
});

describe("имена вставленных картинок", () => {
  const at = new Date(2026, 9, 1, 14, 32, 5);
  it("«image.png» из буфера → «Скриншот <дата время>.png», своё имя файла сохраняется", () => {
    expect(pastedName({ name: "image.png", type: "image/png" }, at)).toBe("Скриншот 2026-10-01 14.32.05.png");
    expect(pastedName({ name: "", type: "image/jpeg" }, at)).toBe("Скриншот 2026-10-01 14.32.05.jpg");
    expect(pastedName({ name: "лаба-схема.png", type: "image/png" }, at)).toBe("лаба-схема.png");
  });
});
