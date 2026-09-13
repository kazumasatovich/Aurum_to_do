import Dexie, { type EntityTable } from "dexie";
import type {
  Attachment, BodyWeight, BudgetPlan, Measurement, NutritionDay, TrainingSession, TrainingSet, CalendarEvent, Category, ClassAttendance, ClassException, ClassRule, Course, FinCategory, FinSettings,
  Habit, HabitCheck, Outbox, Pomodoro, Semester, Setting, SinkingFund, Task, Transaction,
} from "./types";

export class AurumDB extends Dexie {
  tasks!: EntityTable<Task, "id">;
  categories!: EntityTable<Category, "id">;
  courses!: EntityTable<Course, "code">;
  classRules!: EntityTable<ClassRule, "id">;
  classExceptions!: EntityTable<ClassException, "id">;
  classAttendance!: EntityTable<ClassAttendance, "id">;
  semesters!: EntityTable<Semester, "key">;
  events!: EntityTable<CalendarEvent, "id">;
  attachments!: EntityTable<Attachment, "id">;
  outbox!: EntityTable<Outbox, "id">;
  settings!: EntityTable<Setting, "key">;
  finCategories!: EntityTable<FinCategory, "id">;
  budgetPlans!: EntityTable<BudgetPlan, "id">;
  transactions!: EntityTable<Transaction, "id">;
  sinkingFunds!: EntityTable<SinkingFund, "id">;
  finSettings!: EntityTable<FinSettings, "key">;
  habits!: EntityTable<Habit, "id">;
  habitChecks!: EntityTable<HabitCheck, "id">;
  trSessions!: EntityTable<TrainingSession, "id">;
  trSets!: EntityTable<TrainingSet, "id">;
  trBodyWeights!: EntityTable<BodyWeight, "date">;
  trMeasurements!: EntityTable<Measurement, "date">;
  trNutrition!: EntityTable<NutritionDay, "date">;
  pomodoros!: EntityTable<Pomodoro, "id">;

  constructor() {
    super("aurum");
    this.version(1).stores({
      tasks: "id, status, kind, parentId, categoryId, courseCode, due.date, slot.start, updatedAt, deletedAt",
      categories: "id, order",
      courses: "code",
      classRules: "id, courseCode, weekday, enabled",
      classExceptions: "id, ruleId, date",
      classAttendance: "id, [ruleId+date], date",
      semesters: "key",
      events: "id, start, source",
      outbox: "++id, entity, entityId",
      settings: "key",
      finCategories: "id, group, order",
      budgetPlans: "id, [month+categoryId], month",
      transactions: "id, date, categoryId, type, [date+categoryId], deletedAt",
      sinkingFunds: "id",
      finSettings: "key",
      habits: "id, order",
      habitChecks: "id, [habitId+date], date",
    });
    // v2: вложения к задачам (Blob в IndexedDB, никуда не отправляются)
    this.version(2).stores({ attachments: "id, taskId" });
    // v3: тренировки (мезоцикл) — схема как в massanabor, с префиксом tr
    this.version(3).stores({
      trSessions: "++id, date, day, week, finishedAt",
      trSets: "++id, sessionId, exerciseId, [sessionId+exerciseId], updatedAt",
      trBodyWeights: "date",
      trMeasurements: "date",
      trNutrition: "date",
    });
    this.version(4).stores({ pomodoros: "++id, date, taskId, kind" });
  }
}

export const db = new AurumDB();
