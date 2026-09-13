import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import scheduleSeed from "@/data/schedule/leti-5382-2026-autumn.json";
import { mapSchedule, type ScheduleSeed } from "@/lib/seed/mappers";
import { diffRules, mergeRules, normalizeLeti, parseIcs } from "@/lib/schedule-import";

const text = readFileSync(new URL("../data/schedule/calendar-group-5382.ics", import.meta.url), "utf8");
const raw = parseIcs(text);
const res = normalizeLeti(raw, { group: "5382" });
const seed = mapSchedule(scheduleSeed as unknown as ScheduleSeed);

describe("schedule-import: .ics ЛЭТИ → правила (эталон — scripts/inspect-ics.py)", () => {
  it("47 событий, 47 правил, 13 предметов, 4 группы наложений (пятница), семестр 31.08–30.12", () => {
    expect(raw).toHaveLength(47);
    expect(res.rules).toHaveLength(47);
    expect(res.courses).toHaveLength(13);
    expect(res.conflicts).toHaveLength(4);
    expect(res.conflicts.map((g) => g.length).sort()).toEqual([2, 2, 2, 3]);
    expect(res.semester.start).toBe("2026-08-31");
    expect(res.semester.end).toBe("2026-12-30");
    expect(res.warnings).toEqual([]);
  });
  it("правила совпадают с seed по id, времени, дню, парности, аудитории, преподавателю", () => {
    const bySeed = new Map(seed.rules.map((r) => [r.id, r]));
    for (const r of res.rules) {
      const s = bySeed.get(r.id)!;
      expect(s).toBeDefined();
      expect([r.courseCode, r.kind, r.weekday, r.parity, r.start, r.end, r.actualStart ?? null, r.room ?? null, r.teacher ?? null, r.online ?? null, r.firstDate, r.until])
        .toEqual([s.courseCode, s.kind, s.weekday, s.parity, s.start, s.end, s.actualStart ?? null, s.room ?? null, s.teacher ?? null, s.online ?? null, s.firstDate, s.until]);
    }
  });
  it("повторный импорт того же файла: 0 добавлено/удалено/изменено, тумблеры сохраняются", () => {
    const d = diffRules(seed.rules, res.rules);
    expect([d.added.length, d.removed.length, d.changed.length, d.same]).toEqual([0, 0, 0, 47]);
    const merged = mergeRules(seed.rules, res.rules, new Map());
    expect(merged.filter((r) => r.enabled)).toHaveLength(34);
    const forced = mergeRules(seed.rules, res.rules, new Map(res.rules.filter((r) => r.courseCode === "ТПО").map((r) => [r.id, true])));
    expect(forced.filter((r) => r.enabled)).toHaveLength(38);
  });
  it("изменение аудитории и удаление события видны в diff", () => {
    const changed = res.rules.map((r) => (r.courseCode === "ОП" && r.kind === "Лек" ? { ...r, room: "9999" } : r)).slice(1);
    const d = diffRules(seed.rules, changed);
    expect(d.removed).toHaveLength(1);
    expect(d.changed).toHaveLength(2);
    expect(d.changed[0].after.room).toBe("9999");
  });
});
