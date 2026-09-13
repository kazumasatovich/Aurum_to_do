import type { Metadata } from "next";
import { Diary } from "@/components/training/Diary";

export const metadata: Metadata = { title: "Дневник тренировок" };

export default function Page() {
  return <Diary />;
}
