import type { Metadata } from "next";
import { Budget } from "@/components/finance/Budget";

export const metadata: Metadata = { title: "Бюджет" };

export default function BudgetPage() {
  return <Budget />;
}
