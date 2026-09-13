"use client";
// Recharts (~150 кБ) грузится отдельным чанком после первого рендера — TBT страниц финансов ниже.
import dynamic from "next/dynamic";

const Skeleton = () => <div className="surface h-64 animate-pulse" aria-hidden />;
export const ExpenseStructure = dynamic(() => import("./charts").then((m) => m.ExpenseStructure), { ssr: false, loading: Skeleton });
export const PlanVsFact = dynamic(() => import("./charts").then((m) => m.PlanVsFact), { ssr: false, loading: Skeleton });
export const BalanceByMonth = dynamic(() => import("./charts").then((m) => m.BalanceByMonth), { ssr: false, loading: Skeleton });
export const ForecastChart = dynamic(() => import("./charts").then((m) => m.ForecastChart), { ssr: false, loading: Skeleton });
