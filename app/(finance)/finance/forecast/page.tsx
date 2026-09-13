import type { Metadata } from "next";
import { Forecast } from "@/components/finance/Forecast";

export const metadata: Metadata = { title: "Прогноз" };

export default function ForecastPage() {
  return <Forecast />;
}
