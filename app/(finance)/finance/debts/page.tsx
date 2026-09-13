import type { Metadata } from "next";
import { Debts } from "@/components/finance/Debts";

export const metadata: Metadata = { title: "Рассрочка" };

export default function DebtsPage() {
  return <Debts />;
}
