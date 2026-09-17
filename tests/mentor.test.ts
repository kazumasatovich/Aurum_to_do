import { describe, expect, it } from "vitest";
import { normalizeProposals, PROPOSE_TOOL } from "@/lib/mentor/proposals";

describe("ментор: предложения из инструмента", () => {
  it("строгая схема требует все ключи — пустые отбрасываются, битые пропускаются", () => {
    const raw = { proposals: [
      { kind: "add", title: "Сдать лабу 2", taskId: "", otherId: "", linkKind: "", due: "2026-09-22", priority: "A", goal: false, category: "Учёба", subtasks: ["Прочитать методичку", ""], why: "дедлайн через 5 дней" },
      { kind: "reschedule", title: "", taskId: "abc", otherId: "", linkKind: "", due: "2026-09-25", priority: "", goal: false, category: "", subtasks: [], why: "окно в пятницу" },
      { kind: "link", title: "", taskId: "a", otherId: "b", linkKind: "after", due: "", priority: "", goal: false, category: "", subtasks: [], why: "" },
      { kind: "reschedule", title: "", taskId: "", otherId: "", linkKind: "", due: "", priority: "", goal: false, category: "", subtasks: [], why: "битое" },
      { kind: "split", title: "", taskId: "x", otherId: "", linkKind: "", due: "", priority: "", goal: false, category: "", subtasks: [], why: "нет подзадач" },
    ] };
    const p = normalizeProposals(raw);
    expect(p.map((x) => x.kind)).toEqual(["add", "reschedule", "link"]);
    expect(p[0]).toMatchObject({ kind: "add", title: "Сдать лабу 2", due: "2026-09-22", priority: "A", category: "Учёба", subtasks: ["Прочитать методичку"] });
    expect(p[2]).toMatchObject({ kind: "link", taskId: "a", otherId: "b", linkKind: "after" });
    expect(PROPOSE_TOOL.strict).toBe(true);
    expect(PROPOSE_TOOL.input_schema.properties.proposals.items.required).toContain("why");
  });
  it("мусор на входе → пустой список", () => {
    expect(normalizeProposals(null)).toEqual([]);
    expect(normalizeProposals({ proposals: "nope" })).toEqual([]);
  });
});
