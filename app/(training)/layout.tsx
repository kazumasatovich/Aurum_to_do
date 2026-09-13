import { TrainingShell } from "@/components/training/TrainingShell";

export default function TrainingLayout({ children }: LayoutProps<"/">) {
  return <TrainingShell>{children}</TrainingShell>;
}
