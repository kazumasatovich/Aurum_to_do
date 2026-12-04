import type { LucideIcon } from "lucide-react";

type Metric = { label: string; value: string | number; icon: LucideIcon; urgent?: boolean };

export function MetricStrip({ items }: { items: Metric[] }) {
  return <dl className="metric-strip" aria-label="Показатели">
    {items.map(({ label, value, urgent, icon: Icon }) => <div key={label} data-urgent={urgent || undefined}>
      <dt><Icon size={16} aria-hidden />{label}</dt>
      <dd className={urgent ? "text-danger-fg" : undefined}>{value}</dd>
    </div>)}
  </dl>;
}
