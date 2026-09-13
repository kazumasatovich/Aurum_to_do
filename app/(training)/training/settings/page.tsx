import type { Metadata } from "next";
import { TrainingSettingsView } from "@/components/training/TrainingSettings";

export const metadata: Metadata = { title: "Настройки тренировок" };

export default function Page() {
  return <TrainingSettingsView />;
}
