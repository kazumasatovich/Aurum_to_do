// Чистые мапперы seed-JSON (data/schedule, data/finance) → сущности БД. Используются сидером и тестами.
import { nanoid } from "nanoid";
import type {
  BudgetPlan, Category, CategoryKey, ClassRule, Course, FinCategory, FinSettings, Habit, HabitCheck, Semester, SinkingFund, Task, Transaction,
} from "@/lib/db/types";
import { tagsFromNote } from "@/lib/domain/finance";
import { addISODays, mondayOf } from "@/lib/domain/dates";

// ---------- Расписание ----------
export interface ScheduleSeed {
  source: { university: string; group: string | null; exportedAt?: string; file?: string };
  timezone: string;
  semester: { start: string; end: string; parityAnchor: string; parityLabels: Record<string, string> };
  location: { name: string; lat: number | null; lon: number | null };
  courses: { code: string; title: string; kinds: string[]; teachers: string[]; enabled?: boolean }[];
  classes: {
    id: string; course: string; kind: string; weekday: number; parity: number; start: string; end: string; actualStart: string | null;
    room: string | null; teacher: string | null; online: boolean; form: string | null; note: string | null; firstDate: string; until: string; enabled?: boolean;
  }[];
}

const COURSE_COLORS: CategoryKey[] = ["study", "work", "projects", "health", "finance", "home", "family", "rest", "personal"];

export function mapSchedule(seed: ScheduleSeed): { semester: Semester; courses: Course[]; rules: ClassRule[] } {
  const semester: Semester = {
    key: "current", university: seed.source.university, group: seed.source.group ?? "", timezone: seed.timezone,
    start: seed.semester.start, end: seed.semester.end, parityAnchor: seed.semester.parityAnchor,
    parityLabels: { "1": seed.semester.parityLabels["1"] ?? "Неделя 1", "2": seed.semester.parityLabels["2"] ?? "Неделя 2" },
    location: { name: seed.location.name, lat: seed.location.lat ?? undefined, lon: seed.location.lon ?? undefined },
  };
  const courses: Course[] = seed.courses.map((c, i) => ({ code: c.code, title: c.title, teachers: c.teachers, color: COURSE_COLORS[i % COURSE_COLORS.length], enabled: c.enabled ?? true }));
  const rules: ClassRule[] = seed.classes.map((c) => ({
    id: c.id, courseCode: c.course, kind: c.kind as ClassRule["kind"], weekday: c.weekday, parity: c.parity as 1 | 2,
    start: c.start, end: c.end, actualStart: c.actualStart ?? undefined, room: c.room ?? undefined, teacher: c.teacher ?? undefined,
    online: c.online ? c.form : null, firstDate: c.firstDate,
    until: c.until.includes("-") ? c.until : `${c.until.slice(0, 4)}-${c.until.slice(4, 6)}-${c.until.slice(6, 8)}`,
    enabled: c.enabled ?? true,
  }));
  return { semester, courses, rules };
}

// ---------- Категории задач ----------
export const DEFAULT_CATEGORIES: Category[] = [
  { id: "cat-study", name: "Учёба", color: "study", order: 0 },
  { id: "cat-personal", name: "Личное", color: "personal", order: 1 },
  { id: "cat-work", name: "Работа", color: "work", order: 2 },
  { id: "cat-projects", name: "Проекты", color: "projects", order: 3 },
  { id: "cat-health", name: "Здоровье", color: "health", order: 4 },
  { id: "cat-finance", name: "Финансы", color: "finance", order: 5 },
  { id: "cat-home", name: "Дом", color: "home", order: 6 },
  { id: "cat-family", name: "Семья", color: "family", order: 7 },
  { id: "cat-rest", name: "Отдых", color: "rest", order: 8 },
  { id: "cat-other", name: "Другое", color: "other", order: 9 },
];
const SPHERE_TO_CATEGORY: Record<string, string> = {
  "Обучение": "cat-study", "Карьера": "cat-work", "Финансы": "cat-finance", "Здоровье": "cat-health", "Семья": "cat-family",
  "Дом": "cat-home", "Личное": "cat-personal", "Проект": "cat-projects", "Отдых": "cat-rest",
};

// ---------- Финансы + планер дел ----------
export interface FinanceSeed {
  source: { file: string; reportMonth: string; currency: string };
  settings: { rule: { needs: number; wants: number; savings: number }; savingsGoal: number; monthStartDay: number };
  categories: { id: string; name: string; group: FinCategory["group"]; order: number }[];
  budgetPlans: { month: string; categoryId: string; planned: number; comment: string | null }[];
  funds: { name: string; target: number; due: string | null; saved: number }[];
  transactions: { date: string; type: Transaction["type"]; categoryId: string | null; categoryName: string; amount: number; method: Transaction["method"]; note: string | null; tags: string[] }[];
  goals: PlannerTask[]; tasks: PlannerTask[];
  subtasks: { parent: string; title: string; status: Task["status"]; due: string | null; notes: string | null }[];
  habits: { name: string; checksThisWeek: boolean[] }[];
}
interface PlannerTask { title: string; kind: "goal" | "task"; sphere: string | null; priority: Task["priority"]; start: string | null; due: string | null; status: Task["status"]; notes: string | null }

export function mapFinance(seed: FinanceSeed, now: string) {
  const finCategories: FinCategory[] = seed.categories.map((c) => ({ id: c.id, name: c.name, group: c.group, order: c.order }));
  const budgetPlans: BudgetPlan[] = seed.budgetPlans.map((p) => ({ id: `${p.month}:${p.categoryId}`, month: p.month, categoryId: p.categoryId, planned: p.planned, comment: p.comment ?? undefined }));
  const transactions: Transaction[] = seed.transactions.filter((t) => t.categoryId).map((t) => ({
    id: nanoid(), date: t.date, type: t.type, categoryId: t.categoryId!, amount: t.amount, method: t.method, note: t.note ?? undefined,
    tags: [...new Set([...t.tags, ...tagsFromNote(t.note ?? undefined)])], createdAt: now, updatedAt: now,
  }));
  const funds: SinkingFund[] = seed.funds.map((f) => ({ id: nanoid(), name: f.name, target: f.target, due: f.due ?? `${now.slice(0, 4)}-12-31`, saved: f.saved }));
  const finSettings: FinSettings = { key: "default", currency: "RUB", rule: seed.settings.rule, savingsGoal: seed.settings.savingsGoal, monthStartDay: seed.settings.monthStartDay };
  return { finCategories, budgetPlans, transactions, funds, finSettings };
}

export function mapPlanner(seed: FinanceSeed, now: string, todayISO: string) {
  const tasks: Task[] = [];
  const byTitle = new Map<string, Task>();
  let order = 0;
  for (const p of [...seed.goals, ...seed.tasks]) {
    const t: Task = {
      id: nanoid(), title: p.title, kind: p.kind, status: p.status, priority: p.priority ?? null,
      categoryId: p.sphere ? SPHERE_TO_CATEGORY[p.sphere] : undefined, tags: [], order: order++,
      start: p.start ?? undefined, due: p.due ? { date: p.due } : undefined, notes: p.notes ?? undefined,
      reminders: [], links: [], attachmentIds: [], createdAt: now, updatedAt: now,
      completedAt: p.status === "done" ? now : undefined,
    };
    tasks.push(t); byTitle.set(p.title, t);
  }
  for (const s of seed.subtasks) {
    const parent = byTitle.get(s.parent);
    if (!parent) continue;
    tasks.push({
      id: nanoid(), title: s.title, kind: "task", status: s.status, priority: null, parentId: parent.id, categoryId: parent.categoryId, tags: [], order: order++,
      due: s.due ? { date: s.due } : undefined, notes: s.notes ?? undefined, reminders: [], links: [], attachmentIds: [], createdAt: now, updatedAt: now,
    });
  }
  const habits: Habit[] = seed.habits.map((h, i) => ({ id: nanoid(), name: h.name, order: i, linked: /расход/i.test(h.name) ? "log_expenses" : undefined }));
  const monday = mondayOf(todayISO);
  const habitChecks: HabitCheck[] = [];
  seed.habits.forEach((h, i) => h.checksThisWeek.forEach((on, d) => { if (on) { const date = addISODays(monday, d); habitChecks.push({ id: `${habits[i].id}:${date}`, habitId: habits[i].id, date }); } }));
  return { tasks, habits, habitChecks };
}
