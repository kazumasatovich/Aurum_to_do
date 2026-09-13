import type { Metadata } from "next";
import { Nutrition } from "@/components/training/Nutrition";

export const metadata: Metadata = { title: "Питание" };

export default function Page() {
  return <Nutrition />;
}
