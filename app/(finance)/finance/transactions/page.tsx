import type { Metadata } from "next";
import { Transactions } from "@/components/finance/Transactions";

export const metadata: Metadata = { title: "Транзакции" };

export default function TransactionsPage() {
  return <Transactions />;
}
