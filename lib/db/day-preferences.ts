import { useSetting } from "./hooks";

const clockTime = (value: string, fallback: string) =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fallback;

export function useDayPreferences() {
  const name = useSetting("day.name", "");
  const wake = clockTime(useSetting("day.wake", "08:00"), "08:00");
  const bed = clockTime(useSetting("day.bed", "23:00"), "23:00");
  const minimum = useSetting<number>("day.minimumWindow", 45);
  return { name: typeof name === "string" ? name : "", wake, bed,
    minimum: [15, 30, 45, 60].includes(minimum) ? minimum : 45 };
}
