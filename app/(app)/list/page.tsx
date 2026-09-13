import type { Metadata } from "next";
import { ListView } from "@/components/tasks/ListView";

export const metadata: Metadata = { title: "Список" };

export default function ListPage() {
  return <ListView />;
}
