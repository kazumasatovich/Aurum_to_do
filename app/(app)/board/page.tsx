import type { Metadata } from "next";
import { BoardView } from "@/components/board/BoardView";

export const metadata: Metadata = { title: "Доска" };

export default function BoardPage() {
  return <section className="content-pane"><BoardView /></section>;
}
