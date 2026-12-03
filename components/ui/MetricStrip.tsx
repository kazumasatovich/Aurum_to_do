type Metric = { label: string; value: string | number; urgent?: boolean };

export function MetricStrip({ items }: { items: Metric[] }) {
  return <dl className="metric-strip" aria-label="Показатели">
    {items.map(({ label, value, urgent }) => <div key={label}>
      <dt>{label}</dt>
      <dd className={urgent ? "text-danger-fg" : undefined}>{value}</dd>
    </div>)}
  </dl>;
}
