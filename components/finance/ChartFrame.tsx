"use client";
// Рамка диаграммы: заголовок, подзаголовок, переключатель «график / таблица» (таблица — a11y-альтернатива).
import { useId, useState } from "react";
import { cx } from "@/components/ui/primitives";

export function ChartFrame({ title, subtitle, children, table }: { title: string; subtitle?: string; children: React.ReactNode; table: { head: string[]; rows: (string | number)[][] } }) {
  const [showTable, setShowTable] = useState(false);
  const id = useId();
  return (
    <figure className="surface flex flex-col gap-2 p-4" aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`}>
      <figcaption className="flex items-start justify-between gap-2">
        <div><div id={`${id}-t`} className="font-display text-base font-semibold">{title}</div>{subtitle && <div id={`${id}-d`} className="text-xs text-text-muted">{subtitle}</div>}</div>
        <button type="button" onClick={() => setShowTable(!showTable)} className="text-xs text-text-muted underline-offset-2 hover:text-text hover:underline" aria-pressed={showTable}>{showTable ? "график" : "таблица"}</button>
      </figcaption>
      {showTable ? (
        <table className="text-sm"><thead><tr className="text-left text-xs text-text-muted">{table.head.map((h) => <th key={h} className="py-1 pr-3 font-medium">{h}</th>)}</tr></thead>
          <tbody>{table.rows.map((r, i) => <tr key={i} className="border-t border-border">{r.map((c, j) => <td key={j} className={cx("py-1 pr-3 tnum", j > 0 && "text-right")}>{c}</td>)}</tr>)}</tbody></table>
      ) : children}
    </figure>
  );
}

