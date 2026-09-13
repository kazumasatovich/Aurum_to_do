import type { Metadata } from "next";
import { Progress } from "@/components/training/Progress";

export const metadata: Metadata = { title: "Прогресс" };

export default function Page() {
  return <Progress />;
}
