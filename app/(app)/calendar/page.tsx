import type { Metadata } from "next";
import { WeekView } from "@/components/calendar/WeekView";

export const metadata: Metadata = { title: "Календарь" };

export default function CalendarPage() {
  return <WeekView />;
}
