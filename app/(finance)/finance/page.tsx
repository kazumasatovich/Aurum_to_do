import type { Metadata } from "next";
import { Overview } from "@/components/finance/Overview";

export const metadata: Metadata = { title: "Финансы" };

export default function FinancePage() {
  return <Overview />;
}
