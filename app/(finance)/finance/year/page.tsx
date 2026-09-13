import type { Metadata } from "next";
import { Year } from "@/components/finance/Year";

export const metadata: Metadata = { title: "Год" };

export default function YearPage() {
  return <Year />;
}
