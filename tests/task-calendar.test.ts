import { expect, it } from "vitest";
import type { Task } from "@/lib/db/types";
import { calendarDays, groupDateShift, shiftTaskDates, taskOnDay, timelineSpan } from "@/lib/domain/task-calendar";
import { buildIcs } from "@/lib/ics/write";

const range: Task = {
  id: "p", title: "Курс", kind: "task", status: "todo", priority: null,
  tags: [], order: 0, links: [], attachmentIds: [], createdAt: "", updatedAt: "",
  periodStart: "2028-02-28", due: { date: "2028-03-01", time: "15:00" },
  slot: { start: "2028-02-29T11:00:00+03:00", end: "2028-02-29T12:00:00+03:00" },
  reminders: [{ at: "2028-02-29T09:00:00+03:00" }],
};

it("shows both endpoints and leap day, clipped to the displayed calendar", () => {
  expect([...calendarDays([range], "2028-01-01", "2028-03-31").keys()]).toEqual(["2028-02-28", "2028-02-29", "2028-03-01"]);
  expect([...calendarDays([range], "2028-02-29", "2028-02-29").keys()]).toEqual(["2028-02-29"]);
  expect(taskOnDay(range, "2028-03-02")).toBe(false);
  expect(taskOnDay(range, "2028-02-29")).toBe(true);
});

it("plots the explicit period and keeps single dates independent of creation and recurrence", () => {
  const today = "2028-02-29";
  expect(timelineSpan(range, "period", today)).toEqual({ start: "2028-02-28", end: "2028-03-01" });
  const single = { ...range, periodStart: undefined, createdAt: "2026-01-01" };
  expect(timelineSpan(single, "period", today)).toEqual({ start: "2028-03-01", end: "2028-03-01" });
  expect(timelineSpan({ ...single, start: "2026-01-01", rrule: "FREQ=WEEKLY" }, "period", today)).toEqual(timelineSpan(single, "period", today));
  expect(timelineSpan({ ...single, start: "2028-02-01" }, "period", today)?.start).toBe("2028-02-01");
  expect(timelineSpan({ ...single, due: undefined }, "period", today)).toEqual({ start: today, end: today });
});

it("uses today and the actual deadline in either order, including a deadline today", () => {
  const today = "2028-02-29";
  expect(timelineSpan(range, "deadline", today)).toEqual({ start: today, end: "2028-03-01" });
  expect(timelineSpan({ ...range, due: { date: today } }, "deadline", today)).toEqual({ start: today, end: today });
  expect(timelineSpan({ ...range, due: { date: "2027-12-31" } }, "deadline", today)).toEqual({ start: "2027-12-31", end: today });
  expect(timelineSpan({ ...range, due: undefined }, "deadline", today)).toBeNull();
});

it("keeps an existing recurrence anchor separate from a calendar range", () => {
  const ordinary = { ...range, start: "2026-01-01", rrule: "FREQ=WEEKLY", periodStart: undefined, slot: undefined };
  expect([...calendarDays([ordinary], "2028-02-01", "2028-03-31").keys()]).toEqual(["2028-03-01"]);
  expect(calendarDays([{ ...ordinary, deletedAt: "yesterday" }], "2028-02-01", "2028-03-31").size).toBe(0);
});

it("moves a mixed selection as a group, preserving duration, clock times and reminders", () => {
  const later = { ...range, periodStart: undefined, slot: undefined, due: { date: "2028-03-03" } };
  const blank = { ...later, due: undefined };
  const destination = "2028-03-01";
  const delta = groupDateShift([blank, later, range], destination);
  expect(delta).toBe(2);
  expect(shiftTaskDates(range, delta, destination)).toMatchObject({
    periodStart: destination, due: { date: "2028-03-03", time: "15:00" },
    slot: { start: "2028-03-02T11:00:00+03:00", end: "2028-03-02T12:00:00+03:00" },
    reminders: [{ at: "2028-03-02T09:00:00+03:00" }],
  });
  expect(shiftTaskDates(later, delta, destination).due?.date).toBe("2028-03-05");
  expect(shiftTaskDates(blank, delta, destination).due?.date).toBe(destination);
});

it("exports an inclusive period with an exclusive ICS end and a separate timed appointment", () => {
  const text = buildIcs({ tasks: [range] });
  expect(text).toContain("DTSTART;VALUE=DATE:20280228\r\nDTEND;VALUE=DATE:20280302");
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
});
