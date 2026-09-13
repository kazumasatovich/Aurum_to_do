import type { Metadata } from "next";
import { Funds } from "@/components/finance/Funds";

export const metadata: Metadata = { title: "Фонды" };

export default function FundsPage() {
  return <Funds />;
}
