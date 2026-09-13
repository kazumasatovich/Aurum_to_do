// Прогноз денежного потока и сценарии рассрочки — 1:1 с листами «Прогноз» и «Рассрочка»
// книги «Финансовый план · авг 2026 — май 2027.xlsx».

export interface ForecastInputs {
  startMonth: string;        // 'YYYY-MM' — первый месяц прогноза (в книге: август 2026)
  months: number;            // горизонт (в книге: 10)
  startBalance: number;      // остаток на счету на начало (C6)
  startDebt: number;         // долг по рассрочкам на начало (C7)
  firstIncome: number;       // доход первого месяца (C8)
  firstExpenses: number;     // расходы первого месяца без рассрочки (C9)
  firstPayment: number;      // платёж в рассрочку в первом месяце (C10)
  income: number;            // доход в месяц со второго месяца (C11)
  expenses: number;          // расходы в месяц со второго месяца (C12)
  payment: number;           // платёж в рассрочку со второго месяца (C13)
  extras: { month: string; amount: number; note?: string }[]; // разовые расходы (C14: общежитие в мае)
  notes?: Record<string, string>; // комментарии к месяцам
}

export interface ForecastRow { month: string; income: number; expenses: number; payment: number; change: number; balance: number; debt: number; note?: string }

export const shiftMonth = (m: string, n: number) => { const [y, mo] = m.split("-").map(Number); const d = new Date(Date.UTC(y, mo - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };

/** Вводные из книги — стартовые значения формы. */
export const EXCEL_FORECAST: ForecastInputs = {
  startMonth: "2026-08", months: 10, startBalance: 33045, startDebt: 54413.84,
  firstIncome: 62535, firstExpenses: 56530, firstPayment: 20000,
  income: 33135, expenses: 21830, payment: 12924,
  extras: [{ month: "2027-05", amount: 15000, note: "Общежитие за следующий семестр" }],
};

/** Строки прогноза: платёж = min(долг, план); долг не уходит в минус (формулы E/F/G/H листа «Прогноз»). */
export function forecast(inp: ForecastInputs): { rows: ForecastRow[]; total: { income: number; expenses: number; payment: number; change: number }; debtClosedMonth: string | null; minBalance: number; minBalanceMonth: string } {
  const rows: ForecastRow[] = [];
  let balance = inp.startBalance, debt = inp.startDebt;
  let debtClosedMonth: string | null = null;
  for (let i = 0; i < Math.max(1, inp.months); i++) {
    const month = shiftMonth(inp.startMonth, i);
    const income = i === 0 ? inp.firstIncome : inp.income;
    const extra = inp.extras.filter((e) => e.month === month).reduce((s, e) => s + e.amount, 0);
    const expenses = (i === 0 ? inp.firstExpenses : inp.expenses) + extra;
    const payment = Math.min(debt, i === 0 ? inp.firstPayment : inp.payment);
    const change = income - expenses - payment;
    balance += change;
    const prevDebt = debt;
    debt = Math.max(0, debt - payment);
    if (prevDebt > 0 && debt === 0 && !debtClosedMonth) debtClosedMonth = month;
    rows.push({ month, income, expenses, payment, change, balance, debt, note: inp.notes?.[month] ?? inp.extras.find((e) => e.month === month)?.note });
  }
  const total = rows.reduce((t, r) => ({ income: t.income + r.income, expenses: t.expenses + r.expenses, payment: t.payment + r.payment, change: t.change + r.change }), { income: 0, expenses: 0, payment: 0, change: 0 });
  const min = rows.reduce((m, r) => (r.balance < m.balance ? r : m), rows[0]);
  return { rows, total, debtClosedMonth, minBalance: min.balance, minBalanceMonth: min.month };
}

// ---------- Рассрочка: три сценария ----------
export interface DebtInputs { startMonth: string; debt: number; minimum: number; elevated: number; extraFirst: number; horizon?: number }
export interface Scenario { key: "A" | "B" | "C"; title: string; description: string; payments: number[]; remaining: { month: string; debt: number }[]; closedMonth: string | null; totalPaid: number }

/** A — повышенный + досрочный в первый месяц; B — только повышенный; C — только минимум (формулы листа «Рассрочка»). */
export function debtScenarios(inp: DebtInputs): Scenario[] {
  const horizon = inp.horizon ?? 24;
  const build = (key: Scenario["key"], title: string, description: string, planFor: (i: number) => number): Scenario => {
    const remaining: Scenario["remaining"] = []; const payments: number[] = [];
    let debt = inp.debt, closed: string | null = null;
    for (let i = 0; i < horizon && (debt > 0 || i < 1); i++) {
      const month = shiftMonth(inp.startMonth, i);
      const pay = Math.min(debt, planFor(i));
      payments.push(pay);
      debt = Math.max(0, debt - pay);
      remaining.push({ month, debt });
      if (debt === 0) { closed = month; break; }
    }
    return { key, title, description, payments, remaining, closedMonth: closed, totalPaid: payments.reduce((s, p) => s + p, 0) };
  };
  return [
    build("A", `A · ${fmtInt(inp.elevated + inp.extraFirst)} в первый месяц, далее ${fmtInt(inp.elevated)}`, "Рекомендуемый: долг закрывается раньше, беспроцентный период точно не рвётся; подушка на старте меньше на сумму досрочного платежа.", (i) => (i === 0 ? inp.elevated + inp.extraFirst : inp.elevated)),
    build("B", `B · только повышенный ${fmtInt(inp.elevated)}`, "Денег на руках больше на досрочный платёж, но долг тянется дольше. Разумно, если банк берёт комиссию за досрочное погашение.", () => inp.elevated),
    build("C", `C · только минимум ${fmtInt(inp.minimum)}`, "Аварийный режим: если повышенный платёж держит беспроцентный период, переход на минимум может включить проценты.", () => inp.minimum),
  ];
}

export const EXCEL_DEBT: DebtInputs = { startMonth: "2026-08", debt: 54413.84, minimum: 9306, elevated: 12924, extraFirst: 7076 };

const fmtInt = (n: number) => new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(Math.round(n));
