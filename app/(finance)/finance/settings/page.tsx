import type { Metadata } from "next";
import { FinSettingsView } from "@/components/finance/FinSettings";

export const metadata: Metadata = { title: "Настройки финансов" };

export default function FinSettingsPage() {
  return <FinSettingsView />;
}
