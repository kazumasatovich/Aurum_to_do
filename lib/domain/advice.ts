// Советы по финансам — чистая функция от текущего месяца: считаются заново при каждом изменении транзакций/плана/счетов.
import type { FinCategory, FinSettings, Transaction } from "@/lib/db/types";
import type { MonthSummary } from "@/lib/domain/finance";

export interface Advice { id: string; tone: "danger" | "warn" | "ok" | "info"; title: string; text: string; href?: string }
export interface AdviceInput { month: string; today: string; txs: Transaction[]; categories: FinCategory[]; summary: MonthSummary; settings: FinSettings; monthlyExpensePlan: number }

const fmt = (n: number) => `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(Math.round(n))} ₽`;
const pct = (n: number) => `${Math.round(n * 100)} %`;
const daysInMonth = (m: string) => new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate();

/** До 5 советов, самые важные первыми. Правила — из финансового планера и ТЗ (50/30/20, нулевой бюджет, подушка, темп трат). */
export function buildAdvice({ month, today, txs, categories, summary: s, settings, monthlyExpensePlan }: AdviceInput): Advice[] {
  const out: Advice[] = [];
  const inMonth = txs.filter((t) => t.date.startsWith(month));
  const exp = inMonth.filter((t) => t.type === "expense");
  const dim = daysInMonth(month);
  const dayNo = today.startsWith(month) ? Number(today.slice(8, 10)) : dim;
  const progress = dayNo / dim;
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? "категория";
  const byCat = new Map<string, number>(); for (const t of exp) byCat.set(t.categoryId, (byCat.get(t.categoryId) ?? 0) + t.amount);
  const totalExp = s.expensesFact;
  const regularIncome = inMonth.filter((t) => t.type === "income" && !["cat-37", "cat-39"].includes(t.categoryId)).reduce((a, t) => a + t.amount, 0);
  const oneOff = s.incomeFact - regularIncome;

  // 1. Темп трат: сколько потрачено к этому дню против доли месяца
  if (monthlyExpensePlan > 0 && dayNo < dim) {
    const pace = totalExp / monthlyExpensePlan;
    if (pace > progress + 0.15) out.push({ id: "pace", tone: "danger", title: `Тратишь быстрее плана: ${pct(pace)} бюджета за ${pct(progress)} месяца`, text: `При таком темпе к концу месяца выйдет ${fmt(totalExp / progress)} при плане ${fmt(monthlyExpensePlan)}. Дневной лимит до конца месяца — ${fmt(Math.max(0, monthlyExpensePlan - totalExp) / Math.max(1, dim - dayNo))}.`, href: "/finance/budget" });
    else if (pace < progress - 0.15) out.push({ id: "pace-ok", tone: "ok", title: `Идёшь ниже плана: ${pct(pace)} бюджета за ${pct(progress)} месяца`, text: `Запас ${fmt(monthlyExpensePlan * progress - totalExp)} относительно графика — можно перевести часть в подушку, не дожидаясь конца месяца.`, href: "/finance/funds" });
  }
  // 2. Категория-обжора: > 30 % расходов месяца (кроме аренды/общежития)
  const top = [...byCat.entries()].filter(([id]) => id !== "cat-06").sort((a, b) => b[1] - a[1])[0];
  if (top && totalExp > 0 && top[1] / totalExp > 0.3) out.push({ id: "top-cat", tone: "warn", title: `«${catName(top[0])}» — ${pct(top[1] / totalExp)} всех трат`, text: `${fmt(top[1])} за месяц. Если это не план, а инерция — поставь этой категории лимит в бюджете и смотри на него раз в неделю.`, href: "/finance/budget" });
  // 3. Фастфуд + доставка против продуктов
  const fast = (byCat.get("cat-31") ?? 0) + (byCat.get("cat-16") ?? 0), grocery = byCat.get("cat-09") ?? 0;
  if (fast > 0 && grocery > 0 && fast / grocery > 0.4) out.push({ id: "fastfood", tone: "warn", title: `Кафе и фастфуд — ${pct(fast / (fast + grocery))} от еды`, text: `${fmt(fast)} против ${fmt(grocery)} на продукты. Каждые 500 ₽ столовой — это два обеда из магазина; готовые контейнеры на 2 дня режут эту статью вдвое.` });
  // 4. Плата за рассрочки
  const fees = byCat.get("cat-34") ?? 0;
  if (fees > 0) out.push({ id: "fees", tone: fees / Math.max(1, totalExp) > 0.08 ? "danger" : "warn", title: `Платы за оформление рассрочек: ${fmt(fees)}`, text: `Это ${pct(fees / Math.max(1, totalExp))} расходов месяца — чистая переплата за удобство. Три сценария закрытия — в «Рассрочке»; одно досрочное погашение обычно окупает себя за месяц.`, href: "/finance/debts" });
  // 5. Норма сбережений
  if (s.incomeFact > 0) {
    if (s.savingsRate < settings.savingsGoal) out.push({ id: "savings", tone: s.savingsRate <= 0 ? "danger" : "warn", title: `Норма сбережений ${pct(s.savingsRate)} при цели ${pct(settings.savingsGoal)}`, text: `Чтобы попасть в цель, до конца месяца нужно отложить ещё ${fmt(Math.max(0, s.incomeFact * settings.savingsGoal - s.totals.savings.fact))}. Правило «сначала себе»: переводи в подушку в день поступления дохода, а не остаток в конце.`, href: "/finance/funds" });
    else out.push({ id: "savings-ok", tone: "ok", title: `Норма сбережений ${pct(s.savingsRate)} — цель ${pct(settings.savingsGoal)} выполнена`, text: "Держи темп: ещё один такой месяц — и подушка закроет месяц расходов." });
  }
  // 6. Разовые доходы (подарки, возвраты) — не считать регулярными
  if (oneOff > 0 && s.incomeFact > 0 && oneOff / s.incomeFact > 0.25) out.push({ id: "one-off", tone: "info", title: `${pct(oneOff / s.incomeFact)} дохода месяца — разовые поступления`, text: `${fmt(oneOff)} подарков и возвратов. Планируй следующий месяц от регулярных ${fmt(regularIncome)}, а разовое — сразу в подушку или на цель.`, href: "/finance/forecast" });
  // 7. Подушка: месяцев жизни на счетах
  const balance = (settings.accounts ?? []).reduce((a, x) => a + x.balance, 0);
  const burn = monthlyExpensePlan > 0 ? monthlyExpensePlan : totalExp / Math.max(progress, 0.2);
  if (balance > 0 && burn > 0) {
    const months = balance / burn;
    out.push({ id: "cushion", tone: months < 1 ? "danger" : months < 3 ? "warn" : "ok", title: `На счетах ${fmt(balance)} — ${months.toFixed(1)} мес. расходов`, text: months < 3 ? `Цель подушки — 3 месяца (${fmt(burn * 3)}). Не хватает ${fmt(burn * 3 - balance)}.` : "Подушка на 3+ месяца собрана — следующий уровень: отдельный счёт под цели, чтобы подушка не таяла на желания.", href: "/finance/settings" });
  }
  // 8. Нулевой бюджет
  if (s.totals.income.planned > 0 && Math.abs(s.planBalance) > 0) out.push({ id: "zero", tone: "info", title: s.planBalance > 0 ? `Не распределено по плану: ${fmt(s.planBalance)}` : `План в минусе на ${fmt(-s.planBalance)}`, text: s.planBalance > 0 ? "Раздай эти деньги категориям или сбережениям — нераспределённое обычно утекает в «прочее»." : "Урежь план по желаниям или добавь доход — иначе месяц закончится в долг.", href: "/finance/budget" });
  // 9. Микротраты: много мелких операций в одной категории
  const scoot = exp.filter((t) => t.categoryId === "cat-10" && t.amount <= 100).length;
  if (scoot >= 5) out.push({ id: "micro", tone: "info", title: `${scoot} мелких поездок на самокате за месяц`, text: `По 55 ₽ незаметно, вместе — ${fmt(exp.filter((t) => t.categoryId === "cat-10").reduce((a, t) => a + t.amount, 0))}. Проездной или пешие 15 минут закрывают половину.` });
  const order = { danger: 0, warn: 1, info: 2, ok: 3 };
  return out.sort((a, b) => order[a.tone] - order[b.tone]).slice(0, 5);
}
