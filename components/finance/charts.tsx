"use client";
// Диаграммы финансов по правилам dataviz: тонкие марки, зазор 2px, легенда + прямые подписи, таблица-альтернатива, tooltip.
import { useId, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cx } from "@/components/ui/primitives";
import { fmtMoney } from "@/lib/domain/dates";

const GROUP_COLOR = { needs: "var(--color-chart-needs)", wants: "var(--color-chart-wants)", savings: "var(--color-chart-savings)", income: "var(--color-chart-income)" } as const;
const money = (v: unknown) => fmtMoney(Number(v ?? 0));
const tooltipStyle = { background: "var(--color-surface-3)", border: "1px solid var(--color-border-strong)", borderRadius: 12, color: "var(--color-text)", fontSize: 12, boxShadow: "var(--shadow-2)" };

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

/** «Структура расходов за месяц» — кольцо: обязательные / переменные / сбережения. */
export function ExpenseStructure({ needs, wants, savings }: { needs: number; wants: number; savings: number }) {
  const data = [{ key: "needs", name: "Обязательные", value: needs }, { key: "wants", name: "Переменные", value: wants }, { key: "savings", name: "Сбережения", value: savings }].filter((d) => d.value > 0);
  const total = needs + wants + savings;
  return (
    <ChartFrame title="Структура расходов" subtitle="какая группа съедает бюджет — доли фактических расходов" table={{ head: ["Группа", "Факт", "Доля"], rows: data.map((d) => [d.name, fmtMoney(d.value), `${Math.round((d.value / total) * 100)}%`]) }}>
      {total === 0 ? <p className="py-10 text-center text-sm text-text-muted">Нет расходов за месяц</p> : (
        <div className="flex items-center gap-4">
          <div className="relative h-44 w-44 shrink-0">
            <ResponsiveContainer><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={56} outerRadius={80} paddingAngle={2} stroke="var(--color-surface-1)" strokeWidth={2} cornerRadius={4} isAnimationActive={false}>
              {data.map((d) => <Cell key={d.key} fill={GROUP_COLOR[d.key as keyof typeof GROUP_COLOR]} />)}
            </Pie><Tooltip contentStyle={tooltipStyle} formatter={money} /></PieChart></ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><div className="font-display text-lg font-bold tnum">{fmtMoney(total)}</div><div className="text-[10px] text-text-muted">всего</div></div></div>
          </div>
          <ul className="flex-1 space-y-2 text-sm" aria-label="Легенда">
            {data.map((d) => <li key={d.key} className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: GROUP_COLOR[d.key as keyof typeof GROUP_COLOR] }} aria-hidden />{d.name}</span><span className="tnum text-text-muted">{fmtMoney(d.value)} · {Math.round((d.value / total) * 100)}%</span></li>)}
          </ul>
        </div>
      )}
    </ChartFrame>
  );
}

/** «План против факта» — горизонтальные бары по группам; план — контур. */
export function PlanVsFact({ rows }: { rows: { key: "needs" | "wants" | "savings"; name: string; planned: number; fact: number }[] }) {
  return (
    <ChartFrame title="План против факта" subtitle="где вы вышли за рамки плана" table={{ head: ["Группа", "План", "Факт"], rows: rows.map((r) => [r.name, fmtMoney(r.planned), fmtMoney(r.fact)]) }}>
      <div className="h-44">
        <ResponsiveContainer>
          <BarChart data={rows} layout="vertical" margin={{ left: 4, right: 48, top: 4, bottom: 4 }} barGap={2} barCategoryGap={14}>
            <CartesianGrid horizontal={false} stroke="var(--color-chart-grid)" />
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="name" width={96} tick={{ fill: "var(--color-text-muted)", fontSize: 12 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--color-accent-soft)" }} formatter={(v, n) => [money(v), n === "planned" ? "План" : "Факт"]} />
            <Bar dataKey="planned" name="planned" isAnimationActive={false} fill="transparent" stroke="var(--color-chart-plan)" strokeWidth={1.5} radius={4} barSize={10} />
            <Bar dataKey="fact" name="fact" isAnimationActive={false} radius={4} barSize={10} label={{ position: "right", fill: "var(--color-text-muted)", fontSize: 11, formatter: money }}>
              {rows.map((r) => <Cell key={r.key} fill={GROUP_COLOR[r.key]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex gap-4 text-xs text-text-muted"><span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm border" style={{ borderColor: "var(--color-chart-plan)" }} />план</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-chart-wants" />факт</span></div>
    </ChartFrame>
  );
}

/** «Баланс по месяцам» — 12 столбцов, отрицательные — danger. */
export function BalanceByMonth({ rows }: { rows: { month: string; balance: number; income: number; expense: number; saving: number }[] }) {
  const M = ["Янв", "Фев", "Мар", "Апр", "Май", "Июн", "Июл", "Авг", "Сен", "Окт", "Ноя", "Дек"];
  const data = rows.map((r, i) => ({ ...r, name: M[i] }));
  return (
    <ChartFrame title="Баланс по месяцам" subtitle="доходы − расходы − сбережения" table={{ head: ["Месяц", "Доходы", "Расходы", "Сбережения", "Баланс"], rows: data.map((r) => [r.name, fmtMoney(r.income), fmtMoney(r.expense), fmtMoney(r.saving), fmtMoney(r.balance)]) }}>
      <div className="h-56">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ left: 8, right: 8, top: 8, bottom: 0 }} barCategoryGap={6}>
            <CartesianGrid vertical={false} stroke="var(--color-chart-grid)" />
            <XAxis dataKey="name" tick={{ fill: "var(--color-text-muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "var(--color-text-subtle)", fontSize: 10 }} axisLine={false} tickLine={false} width={44} tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--color-accent-soft)" }} formatter={money} />
            <Bar dataKey="balance" name="Баланс" isAnimationActive={false} radius={4} barSize={14}>
              {data.map((r) => <Cell key={r.month} fill={r.balance < 0 ? "var(--color-danger-fg)" : "var(--color-chart-income)"} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}
