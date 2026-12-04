// Модель данных Aurum (Dexie, схема v1). См. docs/01-architecture.md §5 и docs/modules/finance.md §3.
export type Id = string;
export type ISODate = string; // '2026-09-16'
export type ISODateTime = string; // '2026-09-16T15:00:00+03:00'
export type HHMM = string; // '13:40'

export type TaskStatus = "todo" | "doing" | "done" | "deferred";
export type TaskColorMode = "dot" | "avatar" | "background";
export type TaskKind = "task" | "goal";
export type Priority = "A" | "B" | "C" | "D" | null; // квадрант Эйзенхауэра
export type DepKind = "after" | "part";
export type CategoryKey = "study" | "personal" | "work" | "projects" | "health" | "finance" | "home" | "family" | "rest" | "other";

export interface Task {
  id: Id;
  title: string;
  notes?: string;
  kind: TaskKind;
  status: TaskStatus;
  completedAt?: ISODateTime;
  priority: Priority;
  categoryId?: Id;
  colorMode?: TaskColorMode;
  color?: string; // #RRGGBB; отсутствие значения — автоматический цвет
  tags: string[];
  courseCode?: string;
  parentId?: Id;
  order: number;
  start?: ISODate; // «Начало» из планера дел
  periodStart?: ISODate; // Первый день показа в календаре, последний — due.date включительно
  due?: { date: ISODate; time?: HHMM };
  slot?: { start: ISODateTime; end: ISODateTime; allDay?: boolean };
  rrule?: string;
  seriesId?: Id;
  focusDate?: ISODate; // «фокус дня» из утреннего обзора
  /** Постоянный фокус среди «В работе»: не больше 3 (лимит на доске), остальные в работе — без фокуса. */
  focus?: boolean;
  reminders: { at: ISODateTime; fired?: boolean }[];
  links: { url: string; title?: string }[];
  /** Связи с другими делами: after — эта задача идёт после taskId (последовательность), part — части одного задания (по смыслу). */
  deps?: { taskId: Id; kind: DepKind }[];
  attachmentIds: Id[];
  fundId?: Id;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  deletedAt?: ISODateTime;
  sync?: { google?: { calendarId: string; eventId: string; etag: string; syncedAt: ISODateTime } };
}

export interface Category {
  id: Id;
  name: string;
  color: CategoryKey;
  icon?: string;
  order: number;
}

export interface Course {
  code: string;
  title: string;
  teachers: string[];
  color: CategoryKey;
  enabled: boolean;
}

export type ClassKind = "Лек" | "Пр" | "Лаб";
export interface ClassRule {
  id: Id;
  courseCode: string;
  kind: ClassKind;
  weekday: number; // 0 = Пн … 6 = Вс
  parity: 1 | 2;
  start: HHMM;
  end: HHMM;
  actualStart?: HHMM;
  room?: string;
  teacher?: string;
  online?: string | null; // 'Онлайн-курс' | 'Дистанционная'
  firstDate: ISODate;
  until: ISODate;
  enabled: boolean;
}

export interface ClassException {
  id: Id;
  ruleId: Id;
  date: ISODate;
  kind: "cancelled" | "moved";
  to?: { date: ISODate; start: HHMM; end: HHMM; room?: string };
}

export type AttendanceStatus = "going" | "skipping";
export interface ClassAttendance {
  id: Id;
  ruleId: Id;
  date: ISODate;
  status: AttendanceStatus;
  note?: string;
  updatedAt: ISODateTime;
}

export interface Semester {
  key: "current";
  university: string;
  group: string;
  timezone: string;
  start: ISODate;
  end: ISODate;
  parityAnchor: ISODate; // понедельник недели 1
  parityLabels: Record<"1" | "2", string>;
  location?: { name: string; lat?: number; lon?: number };
}

export interface CalendarEvent {
  id: Id;
  source: "google" | "local";
  title: string;
  start: ISODateTime;
  end: ISODateTime;
  allDay?: boolean;
  rrule?: string;
  googleId?: string;
  etag?: string;
  calendarId?: string;
  updatedAt: ISODateTime;
}

export interface Attachment {
  id: Id;
  taskId: Id;
  name: string;
  mime: string;
  size: number;
  blob: Blob;
  /** превью картинки (WebP ≤ 480 px) — для доски и галереи; у старых вложений и не-картинок нет */
  thumb?: Blob;
  width?: number;
  height?: number;
  createdAt: ISODateTime;
}

export interface Outbox {
  id?: number;
  entity: "task" | "event";
  entityId: Id;
  op: "upsert" | "delete";
  attempts: number;
  lastError?: string;
  createdAt: ISODateTime;
}

export interface Setting<T = unknown> {
  key: string;
  value: T;
}

// ---------- Финансы ----------
export type FinGroup = "income" | "needs" | "wants" | "savings";
export type TxType = "income" | "expense" | "saving";
export type PayMethod = "cash" | "card" | "account" | "transfer" | "wallet" | "credit_card";

export interface FinCategory {
  id: Id;
  name: string;
  group: FinGroup;
  order: number;
  archived?: boolean;
  icon?: string;
}

export interface BudgetPlan {
  id: Id; // `${month}:${categoryId}`
  month: string; // 'YYYY-MM'
  categoryId: Id;
  planned: number;
  comment?: string;
}

export interface Transaction {
  id: Id;
  date: ISODate;
  type: TxType;
  categoryId: Id;
  amount: number;
  method: PayMethod;
  note?: string;
  tags: string[];
  taskId?: Id;
  fundId?: Id;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  deletedAt?: ISODateTime;
}

export interface SinkingFund {
  id: Id;
  name: string;
  target: number;
  due: ISODate;
  saved: number;
  categoryId?: Id;
  taskId?: Id;
  archived?: boolean;
}

export interface FinSettings {
  key: "default";
  currency: "RUB";
  rule: { needs: number; wants: number; savings: number };
  savingsGoal: number;
  monthStartDay: number;
  /** Остатки на счетах (вводятся руками по выписке банка). */
  accounts?: { name: string; balance: number }[];
  accountsAsOf?: ISODate;
  /** Регулярные операции: доходы (пособие, стипендия) и траты (общежитие, абонемент) — «внести за месяц» одной кнопкой. */
  recurring?: RecurringOp[];
}
export interface RecurringOp { id: Id; name: string; type: TxType; categoryId: Id; amount: number; day: number; active: boolean }

export interface Habit {
  id: Id;
  name: string;
  why?: string;
  order: number;
  archived?: boolean;
  linked?: "log_expenses";
  /** Цель/задача, к которой привычка ведёт («Чтение 20 страниц» → «Прочитать „Чёрный лебедь“»). */
  taskId?: Id;
}

export interface HabitCheck {
  id: Id; // `${habitId}:${date}`
  habitId: Id;
  date: ISODate;
}

// ---------- Тренировки (мезоцикл гипертрофии, перенос vibecode/massanabor) ----------
export type TrainingDayId = "A" | "B" | "C";

export interface TrainingSession {
  id: number;
  date: ISODate;
  day: TrainingDayId;
  week: number;
  startedAt: number;
  finishedAt: number | null;
  note: string;
  /** Самочувствие 1-5, спрашивается при завершении. */
  feeling: number | null;
}

export interface TrainingSet {
  id: number;
  sessionId: number;
  exerciseId: string;
  setIndex: number;
  weight: number | null;
  reps: number | null;
  rir: number | null;
  done: 0 | 1;
  updatedAt: number;
}

export interface BodyWeight { date: ISODate; kg: number }
export interface Measurement { date: ISODate; chest: number | null; waist: number | null; arm: number | null; thigh: number | null; hips: number | null; bodyFat: number | null }
export interface NutritionDay { date: ISODate; eaten: string[]; extraKcal: number; water: number }

/** Помидор: фокус-сессия (или перерыв) с привязкой к задаче; minutes — фактически отработанные. */
export interface Pomodoro {
  id?: number;
  date: ISODate;
  taskId?: Id;
  kind: "focus" | "break";
  plannedMin: number;
  minutes: number;
  startedAt: ISODateTime;
  endedAt: ISODateTime;
  completed: boolean; // дошёл до конца, а не остановлен вручную
}

export interface TrainingSettings {
  cycleStart: ISODate;
  /** Дни недели тренировок: 1 — понедельник … 7 — воскресенье. */
  trainingDays: number[];
  weightKg: number;
  bodyFatPct: number;
  heightCm: number;
  activityFactor: number;
  surplusPct: number;
  timerSound: boolean;
  timerVibrate: boolean;
  timerVolume: number;
  mesocycle: number;
  startWeights: Record<string, number>;
  gymReminder: boolean; // напоминание «в зал» за 15 мин до свободного окна
  /** Даты, когда тренировка сознательно пропущена (отметка в календаре); ротацию не двигает. */
  skippedDates: string[];
}
