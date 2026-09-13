import type { Metadata } from "next";
import { TodayTraining } from "@/components/training/TodayTraining";

export const metadata: Metadata = { title: "Тренировки" };

export default function Page() {
  return <TodayTraining />;
}
