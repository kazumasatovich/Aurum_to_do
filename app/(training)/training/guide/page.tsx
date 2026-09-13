import type { Metadata } from "next";
import { Guide } from "@/components/training/Guide";

export const metadata: Metadata = { title: "Гид по программе" };

export default function Page() {
  return <Guide />;
}
