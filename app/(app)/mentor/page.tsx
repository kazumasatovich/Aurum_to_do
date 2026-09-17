import type { Metadata } from "next";
import { MentorView } from "@/components/mentor/MentorView";

export const metadata: Metadata = { title: "Ментор" };

export default function MentorPage() {
  return <MentorView />;
}
