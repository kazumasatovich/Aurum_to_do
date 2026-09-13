// Правила расчёта финансового планера — 1:1 с листом «Бюджет» (docs/modules/finance.md §2).
import type { BudgetPlan, FinCategory, FinGroup, FinSettings, SinkingFund, Transaction, TxType } from "@/lib/db/types";

export const GROUP_LABEL: Record<FinGroup, string> = { income: "Доходы", needs: "Обязательные", wants: "Переменные", savings: "Сбережения" };
export const TYPE_OF_GROUP: Record<FinGroup, TxType> = { income: "income", needs: "expense", wants: "expense", savings: "saving" };
export const METHOD_LABEL = { cash: "Наличные", card: "Карта", account: "Банковский счёт", transfer: "Перевод", wallet: "Онлайн-кошелёк", credit_card: "Кредитная карта" } as const;

const inMonth = (t: Transaction, month: string) => !t.deletedAt && t.date.startsWith(month);

export interface CategoryRow {
  category: FinCategory;
  planned: number;
  fact: number;
  diff: number; // доходы: факт − план; расходы/сбережения: план − факт
  pctOfPlan: number | null;
  shareOfIncome: number | null;
  comment?: string;
}

export interface GroupTotals { planned: number; fact: number; diff: number; pctOfPlan: number | null; shareOfIncome: number | null }

export interface MonthSummary {
  month: string;
  rows: Record<FinGroup, CategoryRow[]>;
  totals: Record<FinGroup, GroupTotals>;
  incomeFact: number;
  expensesFact: number; // needs + wants
  savingsFact: number;
  free: number; // свободные средства = доходы − (все расходы + сбережения)
  savingsRate: number; // сбережения / доходы
  planBalance: number; // план доходов − план (расходов + целей)
  planMessage: string;
  rule: { group: Exclude<FinGroup, "income">; norm: number; recommended: number; fact: number; deviation: number; share: number | null }[];
}

export function monthSummary(month: string, categories: FinCategory[], plans: BudgetPlan[], txs: Transaction[], settings: FinSettings): MonthSummary {
  const planBy = new Map(plans.filter((p) => p.month === month).map((p) => [p.categoryId, p]));
  const factBy = new Map<string, number>();
  for (const t of txs) if (inMonth(t, month)) factBy.set(t.categoryId, (factBy.get(t.categoryId) ?? 0) + t.amount);
  const rows = { income: [], needs: [], wants: [], savings: [] } as Record<FinGroup, CategoryRow[]>;
  for (const c of [...categories].sort((a, b) => a.order - b.order)) {
    if (c.archived && !factBy.get(c.id)) continue;
    const planned = planBy.get(c.id)?.planned ?? 0;
    const fact = factBy.get(c.id) ?? 0;
    rows[c.group].push({ category: c, planned, fact, diff: c.group === "income" ? fact - planned : planned - fact, pctOfPlan: planned ? fact / planned : null, shareOfIncome: null, comment: planBy.get(c.id)?.comment });
  }
  const sum = (g: FinGroup, k: "planned" | "fact") => rows[g].reduce((s, r) => s + r[k], 0);
  const incomeFact = sum("income", "fact");
  for (const g of ["needs", "wants", "savings"] as FinGroup[]) for (const r of rows[g]) r.shareOfIncome = incomeFact ? r.fact / incomeFact : null;
  const totals = {} as Record<FinGroup, GroupTotals>;
  for (const g of ["income", "needs", "wants", "savings"] as FinGroup[]) {
    const planned = sum(g, "planned"), fact = sum(g, "fact");
    totals[g] = { planned, fact, diff: g === "income" ? fact - planned : planned - fact, pctOfPlan: planned ? fact / planned : null, shareOfIncome: g === "income" ? null : incomeFact ? fact / incomeFact : null };
  }
  const expensesFact = totals.needs.fact + totals.wants.fact;
  const savingsFact = totals.savings.fact;
  const planExpenses = totals.needs.planned + totals.wants.planned + totals.savings.planned;
  const planBalance = totals.income.planned - planExpenses;
  const fmt = (n: number) => new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(Math.round(n));
  const planMessage = totals.income.planned === 0
    ? "Начните с плана: впишите ожидаемый доход и распределите его по категориям"
    : planBalance > 0 ? `Не распределено по плану: ${fmt(planBalance)} ₽ — раздайте эти деньги категориям (нулевой бюджет)`
    : planBalance < 0 ? `План в минусе на ${fmt(-planBalance)} ₽ — сократите расходы или увеличьте доход`
    : "План сведён в ноль ✓ — каждый рубль получил назначение";
  const rule = (["needs", "wants", "savings"] as const).map((g) => {
    const norm = settings.rule[g]; const recommended = incomeFact * norm; const fact = totals[g].fact;
    return { group: g, norm, recommended, fact, deviation: fact - recommended, share: incomeFact ? fact / incomeFact : null };
  });
  return { month, rows, totals, incomeFact, expensesFact, savingsFact, free: incomeFact - expensesFact - savingsFact, savingsRate: incomeFact ? savingsFact / incomeFact : 0, planBalance, planMessage, rule };
}

export interface YearRow { month: string; income: number; expense: number; saving: number; balance: number; savingsRate: number | null }

/** Годовая динамика по типу операции за календарный год. */
export function yearDynamics(year: number, txs: Transaction[]): YearRow[] {
  const rows: YearRow[] = [];
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, "0")}`;
    const r = { month: key, income: 0, expense: 0, saving: 0, balance: 0, savingsRate: null as number | null };
    for (const t of txs) if (inMonth(t, key)) r[t.type] += t.amount;
    r.balance = r.income - r.expense - r.saving;
    r.savingsRate = r.income ? r.saving / r.income : null;
    rows.push(r);
  }
  return rows;
}

/** Фонд накопления: осталось, взнос/мес (осталось / max(1, месяцев до срока от текущего месяца)), прогресс. */
export function fundMath(f: SinkingFund, currentMonth: string) {
  const remaining = Math.max(0, f.target - f.saved);
  const [cy, cm] = currentMonth.split("-").map(Number);
  const [dy, dm] = f.due.slice(0, 7).split("-").map(Number);
  const months = Math.max(1, (dy - cy) * 12 + (dm - cm));
  return { remaining, monthly: remaining / months, progress: f.target ? f.saved / f.target : 0, months };
}

/** Теги из комментария транзакции: #рассрочка, слово «рассрочка» → тег. */
export function tagsFromNote(note?: string): string[] {
  if (!note) return [];
  const tags = new Set<string>();
  for (const m of note.matchAll(/#([\p{L}\p{N}_-]+)/gu)) tags.add(m[1].toLowerCase());
  if (/рассрочк/i.test(note)) tags.add("рассрочка");
  return [...tags];
}
