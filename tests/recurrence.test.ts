import { describe, expect, it } from "vitest";
import { describeRRule, formatRRule, nextOccurrence, parseRRule, parseRepeatPhrase, presetKey } from "@/lib/domain/recurrence";
import { parseQuickAdd } from "@/lib/nlp/quickadd";

describe("recurrence", () => {
  it("parse/format round-trip", () => {
    const r = parseRRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE")!;
    expect(r).toEqual({ freq: "WEEKLY", interval: 2, byDay: [0, 2] });
    expect(formatRRule(r)).toBe("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE");
    expect(parseRRule("FREQ=YEARLY")).toBeNull();
  });
  it("next occurrence: daily / monthly clamp / weekly byday / biweekly", () => {
    expect(nextOccurrence({ freq: "DAILY", interval: 1 }, "2026-09-13")).toBe("2026-09-14");
    expect(nextOccurrence({ freq: "MONTHLY", interval: 1 }, "2026-01-31")).toBe("2026-02-28");
    // 2026-09-13 — воскресенье; будни → понедельник 14-го
    expect(nextOccurrence({ freq: "WEEKLY", interval: 1, byDay: [0, 1, 2, 3, 4] }, "2026-09-13")).toBe("2026-09-14");
    // раз в две недели по средам от опорной среды 2026-09-09: следующая — 23-го, не 16-го
    expect(nextOccurrence({ freq: "WEEKLY", interval: 2, byDay: [2] }, "2026-09-09", "2026-09-09")).toBe("2026-09-23");
    // еженедельно без BYDAY — день недели опорной даты
    expect(nextOccurrence({ freq: "WEEKLY", interval: 1 }, "2026-09-11", "2026-09-11")).toBe("2026-09-18");
  });
  it("presets and descriptions", () => {
    expect(presetKey(parseRRule("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"))).toBe("weekdays");
    expect(describeRRule(parseRRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=FR"))).toBe("раз в две недели (пт)");
    expect(describeRRule(parseRRule("FREQ=MONTHLY"))).toBe("каждый месяц");
  });
  it("quick-add понимает фразы повтора", () => {
    expect(parseRepeatPhrase("отчёт каждый понедельник")?.rule).toEqual({ freq: "WEEKLY", interval: 1, byDay: [0] });
    const q = parseQuickAdd("Стирка каждую неделю в 19:00", "2026-09-13");
    expect(q.title).toBe("Стирка");
    expect(q.rrule).toBe("FREQ=WEEKLY");
    expect(q.due).toBe("2026-09-13");
    expect(q.time).toBe("19:00");
    const w = parseQuickAdd("Зал каждый вторник", "2026-09-13");
    expect(w.due).toBe("2026-09-15");
    expect(w.rrule).toBe("FREQ=WEEKLY;BYDAY=TU");
  });
});
