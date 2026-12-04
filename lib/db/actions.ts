// Мутации: одна функция = одна транзакция. Любая правка задачи со slot пишет Outbox (проекция в календарь).
import { addISODays, daysBetween } from "@/lib/domain/dates";
import { groupDateShift, shiftTaskDates } from "@/lib/domain/task-calendar";
import { nanoid } from "nanoid";
import { db } from "./index";
import { nextOccurrence, parseRRule } from "@/lib/domain/recurrence";
import { makeThumb } from "@/lib/attachments/image";
import type { Attachment, AttendanceStatus, Category, CategoryKey, Task, TaskStatus, Transaction, DepKind, Habit } from "./types";

const now = () => new Date().toISOString();

export async function setAttendance(ruleId: string, date: string, status: AttendanceStatus | null) {
  const id = `${ruleId}:${date}`;
  if (!status) return db.classAttendance.delete(id);
  return db.classAttendance.put({ id, ruleId, date, status, updatedAt: now() });
}

export async function setTaskStatus(id: string, status: TaskStatus) {
  return db.transaction("rw", [db.tasks, db.outbox], async () => {
    const t = await db.tasks.get(id);
    if (!t || t.deletedAt || t.status === status) return;
    const patch: Partial<Task> = { status, ...(status !== "doing" ? { focus: false } : {}), updatedAt: now(), completedAt: status === "done" ? now() : undefined };
    await db.tasks.update(id, patch);
    if (t.slot) await db.outbox.add({ entity: "task", entityId: id, op: "upsert", attempts: 0, createdAt: now() });
    if (status === "done" && t.rrule && !t.parentId) await spawnNextOccurrence(t);
  });
}

/** Скользящий повтор: закрытая задача остаётся историей, следующая создаётся с новым дедлайном и «чистыми» подзадачами. */
async function spawnNextOccurrence(t: Task) {
  const rule = parseRRule(t.rrule);
  if (!rule) return;
  const base = t.due?.date ?? now().slice(0, 10);
  const due = nextOccurrence(rule, base, t.start ?? base);
  const seriesId = t.seriesId ?? t.id;
  const exists = await db.tasks.filter((x) => x.seriesId === seriesId && x.status !== "done" && !x.deletedAt).count();
  if (exists) return;
  const shiftDays = Math.round((Date.parse(due) - Date.parse(base)) / 86_400_000);
  const shiftIso = (iso: string) => { const d = new Date(iso); d.setUTCDate(d.getUTCDate() + shiftDays); return d.toISOString(); };
  const next: Task = {
    ...t, id: nanoid(), seriesId, status: "todo", completedAt: undefined, createdAt: now(), updatedAt: now(),
    due: { ...(t.due ?? {}), date: due },
    periodStart: t.periodStart && addISODays(t.periodStart, shiftDays),
    slot: t.slot ? { ...t.slot, start: shiftIso(t.slot.start), end: shiftIso(t.slot.end) } : undefined,
    reminders: t.reminders.map((r) => ({ at: shiftIso(r.at), fired: false })),
    attachmentIds: [], sync: undefined,
  };
  await db.tasks.add(next);
  const kids = await db.tasks.filter((x) => x.parentId === t.id && !x.deletedAt).toArray();
  if (kids.length) await db.tasks.bulkAdd(kids.map((k) => ({ ...k, id: nanoid(), parentId: next.id, status: "todo" as const, completedAt: undefined, createdAt: now(), updatedAt: now(), attachmentIds: [] })));
  if (next.slot) await db.outbox.add({ entity: "task", entityId: next.id, op: "upsert", attempts: 0, createdAt: now() });
}

export async function toggleTaskDone(id: string) {
  const t = await db.tasks.get(id);
  if (!t) return;
  return setTaskStatus(id, t.status === "done" ? "todo" : "done");
}

export async function createTask(input: Partial<Task> & { title: string }) {
  const count = await db.tasks.count();
  const t: Task = {
    id: nanoid(), kind: "task", status: "todo", priority: null, tags: [], order: count, reminders: [], links: [], attachmentIds: [],
    createdAt: now(), updatedAt: now(), ...input,
  };
  await db.transaction("rw", [db.tasks, db.outbox], async () => {
    await db.tasks.add(t);
    if (t.slot) await db.outbox.add({ entity: "task", entityId: t.id, op: "upsert", attempts: 0, createdAt: now() });
  });
  return t;
}

export async function updateTask(id: string, patch: Partial<Task>) {
  return db.transaction("rw", [db.tasks, db.outbox], async () => {
    const current = await db.tasks.get(id);
    if (!current || current.deletedAt) return;
    if ("due" in patch && !("periodStart" in patch) && current.periodStart && current.due) {
      // A caller rescheduling just the deadline moves the entire period.
      patch = { ...patch, periodStart: patch.due && addISODays(current.periodStart, daysBetween(current.due.date, patch.due.date)) };
    }
    await db.tasks.update(id, { ...patch, updatedAt: now() });
    const t = await db.tasks.get(id);
    if (t?.slot || patch.slot) await db.outbox.add({ entity: "task", entityId: id, op: "upsert", attempts: 0, createdAt: now() });
  });
}

/** Доска: перенос в колонку (статус) + новый порядок колонки одним батчем; при переносе в «Готово» срабатывает повтор. */
export async function moveTaskOnBoard(id: string, status: TaskStatus, orderedIds: string[]) {
  return db.transaction("rw", [db.tasks, db.outbox], async () => {
    const t = await db.tasks.get(id);
    if (!t) return;
    if (t.status !== status) {
      // фокус живёт только в «В работе»
      await db.tasks.update(id, { status, updatedAt: now(), completedAt: status === "done" ? now() : undefined, ...(status !== "doing" && t.focus ? { focus: false } : {}) });
      if (t.slot) await db.outbox.add({ entity: "task", entityId: id, op: "upsert", attempts: 0, createdAt: now() });
      if (status === "done" && t.rrule && !t.parentId) await spawnNextOccurrence({ ...t, status });
    }
    await Promise.all(orderedIds.map((tid, i) => db.tasks.update(tid, { order: i })));
  });
}

export async function moveSelectedTasks(ids: string[], target: { date: string } | { status: TaskStatus }) {
  return db.transaction("rw", [db.tasks, db.outbox], async () => {
    const rows = (await db.tasks.bulkGet([...new Set(ids)])).filter((t): t is Task => !!t && !t.deletedAt);
    if ("date" in target) {
      const shift = groupDateShift(rows, target.date);
      for (const t of rows) await updateTask(t.id, shiftTaskDates(t, shift, target.date));
    } else {
      const column = await db.tasks.where("status").equals(target.status).toArray();
      let order = column.reduce((last, t) => Math.max(last, t.order), -1);
      for (const t of rows) {
        if (t.status === target.status) continue;
        await setTaskStatus(t.id, target.status);
        await db.tasks.update(t.id, { order: ++order });
      }
    }
    return rows.length;
  });
}

/** Связать дела: after — `id` после `otherId`; part — части одного задания (хранится на одной стороне, читается с обеих). */
export async function linkTasks(id: string, otherId: string, kind: DepKind) {
  if (id === otherId) return;
  const t = await db.tasks.get(id); if (!t) return;
  const other = await db.tasks.get(otherId); if (!other) return;
  const deps = (t.deps ?? []).filter((d) => d.taskId !== otherId);
  const mirror = (other.deps ?? []).filter((d) => d.taskId !== id);
  await db.transaction("rw", db.tasks, async () => {
    await db.tasks.update(id, { deps: [...deps, { taskId: otherId, kind }], updatedAt: now() });
    await db.tasks.update(otherId, { deps: mirror, updatedAt: now() }); // связь живёт на одной стороне
  });
}
export async function unlinkTasks(id: string, otherId: string) {
  const [t, o] = await Promise.all([db.tasks.get(id), db.tasks.get(otherId)]);
  await db.transaction("rw", db.tasks, async () => {
    if (t) await db.tasks.update(id, { deps: (t.deps ?? []).filter((d) => d.taskId !== otherId), updatedAt: now() });
    if (o) await db.tasks.update(otherId, { deps: (o.deps ?? []).filter((d) => d.taskId !== id), updatedAt: now() });
  });
}

export const FOCUS_LIMIT = 3;
/** Фокус на доске: до 3 дел «В работе». Возвращает false, если лимит исчерпан. */
export async function setTaskFocus(id: string, on: boolean) {
  if (on) {
    const n = await db.tasks.filter((t) => !t.deletedAt && t.status === "doing" && !!t.focus && t.id !== id).count();
    if (n >= FOCUS_LIMIT) return false;
  }
  await db.tasks.update(id, { focus: on, updatedAt: now() });
  return true;
}

/** Удаление «в корзину»: задача и её подзадачи получают одну метку времени — restoreTask вернёт ровно их. */
export async function softDeleteTask(id: string) {
  const stamp = now();
  await db.transaction("rw", db.tasks, async () => {
    await db.tasks.update(id, { deletedAt: stamp, updatedAt: stamp });
    await db.tasks.where("parentId").equals(id).filter((k) => !k.deletedAt).modify({ deletedAt: stamp, updatedAt: stamp });
  });
  return stamp;
}

export async function deleteSelectedTasks(ids: string[]) {
  return db.transaction("rw", db.tasks, async () => {
    const stamp = now();
    const roots = (await db.tasks.bulkGet([...new Set(ids)])).filter((t): t is Task => !!t && !t.deletedAt);
    const children = await db.tasks.where("parentId").anyOf(roots.map((t) => t.id)).filter((t) => !t.deletedAt).primaryKeys();
    const deleted = [...new Set([...roots.map((t) => t.id), ...children])];
    await db.tasks.where("id").anyOf(deleted).modify({ deletedAt: stamp, updatedAt: stamp });
    return { stamp, deleted, count: roots.length };
  });
}

export function restoreSelectedTasks(ids: string[], stamp: string) {
  return db.tasks.where("id").anyOf(ids).filter((t) => t.deletedAt === stamp).modify({ deletedAt: undefined, updatedAt: now() });
}

/** Отмена удаления (тост «Вернуть»). */
export async function restoreTask(id: string, stamp?: string) {
  await db.transaction("rw", db.tasks, async () => {
    await db.tasks.update(id, { deletedAt: undefined, updatedAt: now() });
    if (stamp) await db.tasks.where("parentId").equals(id).filter((k) => k.deletedAt === stamp).modify({ deletedAt: undefined, updatedAt: now() });
  });
}

export async function toggleHabit(habitId: string, date: string) {
  const id = `${habitId}:${date}`;
  const existing = await db.habitChecks.get(id);
  if (existing) return db.habitChecks.delete(id);
  return db.habitChecks.put({ id, habitId, date });
}

// ---------- Привычки: создать, переименовать, «зачем», порядок, архив ----------
export async function createHabit(name: string, why?: string) {
  const n = name.trim(); if (!n) return;
  const count = await db.habits.count();
  return db.habits.add({ id: `habit-${nanoid(6)}`, name: n, why: why?.trim() || undefined, order: count });
}
export const updateHabit = (id: string, patch: Partial<Pick<Habit, "name" | "why" | "archived" | "taskId">>) => db.habits.update(id, patch);
/** Удалить привычку вместе с отметками. */
export async function deleteHabit(id: string) {
  await db.transaction("rw", [db.habits, db.habitChecks], async () => {
    await db.habitChecks.where("habitId").equals(id).delete();
    await db.habits.delete(id);
  });
}
export async function moveHabit(id: string, dir: -1 | 1) {
  const list = (await db.habits.orderBy("order").toArray()).filter((h) => !h.archived);
  const i = list.findIndex((h) => h.id === id); const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  await db.transaction("rw", db.habits, async () => { await db.habits.update(list[i].id, { order: list[j].order }); await db.habits.update(list[j].id, { order: list[i].order }); });
}

export async function addTransaction(input: Omit<Transaction, "id" | "createdAt" | "updatedAt">) {
  const t: Transaction = { id: nanoid(), createdAt: now(), updatedAt: now(), ...input };
  await db.transaction("rw", [db.transactions, db.habits, db.habitChecks], async () => {
    await db.transactions.add(t);
    // привычка «Записать расходы дня» отмечается автоматически
    const linked = await db.habits.filter((h) => h.linked === "log_expenses").first();
    if (linked) await db.habitChecks.put({ id: `${linked.id}:${t.date}`, habitId: linked.id, date: t.date });
  });
  return t;
}

export const deleteTransaction = (id: string) => db.transactions.update(id, { deletedAt: now(), updatedAt: now() });

export async function setBudgetPlan(month: string, categoryId: string, planned: number) {
  return db.budgetPlans.put({ id: `${month}:${categoryId}`, month, categoryId, planned });
}

/** Скопировать план предыдущего месяца, если у месяца ещё нет плана. */
export async function ensureMonthPlan(month: string) {
  const has = await db.budgetPlans.where("month").equals(month).count();
  if (has) return false;
  const months = (await db.budgetPlans.orderBy("month").uniqueKeys()) as string[];
  const prev = months.filter((m) => m < month).pop();
  if (!prev) return false;
  const rows = await db.budgetPlans.where("month").equals(prev).toArray();
  await db.budgetPlans.bulkPut(rows.map((r) => ({ ...r, id: `${month}:${r.categoryId}`, month })));
  return true;
}

// ---------- Вложения и ссылки ----------
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

async function prepareAttachments(files: FileList | File[]) {
  const list = [...files];
  const tooBig = list.filter((f) => f.size > MAX_ATTACHMENT_BYTES).map((f) => f.name);
  const ok = list.filter((f) => f.size <= MAX_ATTACHMENT_BYTES);
  // превью считаем до транзакции: await не-IndexedDB промиса внутри неё закрыл бы транзакцию
  const previews = await Promise.all(ok.map((f) => (f.type.startsWith("image/") ? makeThumb(f) : Promise.resolve({}))));
  return { ok, tooBig, previews };
}

async function storeAttachments(taskId: string, { ok, tooBig, previews }: Awaited<ReturnType<typeof prepareAttachments>>) {
  const ids: string[] = [];
  await db.transaction("rw", [db.attachments, db.tasks], async () => {
    for (const [i, f] of ok.entries()) {
      const id = nanoid();
      await db.attachments.add({ id, taskId, name: f.name, mime: f.type || "application/octet-stream", size: f.size, blob: f, createdAt: now(), ...previews[i] });
      ids.push(id);
    }
    const t = await db.tasks.get(taskId);
    if (t) await db.tasks.update(taskId, { attachmentIds: [...t.attachmentIds, ...ids], updatedAt: now() });
  });
  return { added: ok.length, tooBig, ids };
}

export async function addAttachments(taskId: string, files: FileList | File[]) {
  return storeAttachments(taskId, await prepareAttachments(files));
}

export async function createTaskWithDetails(input: Parameters<typeof createTask>[0], details: {
  subtasks: string[]; dependencies: { taskId: string; kind: DepKind }[]; urls: string[]; files: File[];
}) {
  const prepared = await prepareAttachments(details.files);
  return db.transaction("rw", [db.tasks, db.outbox, db.attachments], async () => {
    const parent = await createTask(input);
    for (const [order, title] of details.subtasks.entries()) {
      await createTask({ title, parentId: parent.id, categoryId: input.categoryId, order });
    }
    for (const dep of details.dependencies) await linkTasks(parent.id, dep.taskId, dep.kind);
    for (const url of details.urls) await addLink(parent.id, url);
    if (prepared.ok.length) await storeAttachments(parent.id, prepared);
    return parent;
  });
}

/** Удаляет вложение и возвращает его запись — для «Вернуть» в тосте. */
export async function removeAttachment(id: string): Promise<Attachment | undefined> {
  let removed: Attachment | undefined;
  await db.transaction("rw", [db.attachments, db.tasks], async () => {
    const a = await db.attachments.get(id);
    if (!a) return;
    removed = a;
    await db.attachments.delete(id);
    const t = await db.tasks.get(a.taskId);
    if (t) await db.tasks.update(t.id, { attachmentIds: t.attachmentIds.filter((x) => x !== id), updatedAt: now() });
  });
  return removed;
}

export async function restoreAttachment(a: Attachment) {
  await db.transaction("rw", [db.attachments, db.tasks], async () => {
    await db.attachments.put(a);
    const t = await db.tasks.get(a.taskId);
    if (t && !t.attachmentIds.includes(a.id)) await db.tasks.update(t.id, { attachmentIds: [...t.attachmentIds, a.id], updatedAt: now() });
  });
}

export async function addLink(taskId: string, url: string, title?: string) {
  const t = await db.tasks.get(taskId);
  if (!t) return;
  let normalized = url.trim();
  if (!/^https?:\/\//i.test(normalized)) normalized = `https://${normalized}`;
  return db.tasks.update(taskId, { links: [...t.links, { url: normalized, title: title?.trim() || undefined }], updatedAt: now() });
}

export async function removeLink(taskId: string, url: string) {
  const t = await db.tasks.get(taskId);
  if (!t) return;
  return db.tasks.update(taskId, { links: t.links.filter((l) => l.url !== url), updatedAt: now() });
}

// ---------- Категории ----------
export async function createCategory(name: string, color: CategoryKey) {
  const count = await db.categories.count();
  const c: Category = { id: `cat-${nanoid(6)}`, name: name.trim(), color, order: count };
  await db.categories.add(c);
  return c;
}
export const updateCategory = (id: string, patch: Partial<Category>) => db.categories.update(id, patch);
export async function deleteCategory(id: string) {
  await db.transaction("rw", [db.categories, db.tasks], async () => {
    await db.categories.delete(id);
    await db.tasks.where("categoryId").equals(id).modify({ categoryId: undefined });
  });
}

// ---------- Предметы и потоки ----------
export const setRuleEnabled = (id: string, enabled: boolean) => db.classRules.update(id, { enabled });
export async function setCourseEnabled(code: string, enabled: boolean) {
  await db.transaction("rw", [db.courses, db.classRules], async () => {
    await db.courses.update(code, { enabled });
    await db.classRules.where("courseCode").equals(code).modify({ enabled });
  });
}

// ---------- Финансы: фонды, категории, настройки ----------
export async function upsertFund(input: Partial<import("./types").SinkingFund> & { name: string; target: number; due: string }) {
  const { id: given, ...rest } = input;
  const id = given ?? nanoid();
  const prev = await db.sinkingFunds.get(id);
  await db.sinkingFunds.put({ saved: 0, ...prev, ...rest, id });
  return id;
}
export const archiveFund = (id: string) => db.sinkingFunds.update(id, { archived: true });

/** Пополнение фонда — операция «сбережение» с fundId; сумма фонда = база из Excel + все такие операции. */
export async function contributeToFund(fund: import("./types").SinkingFund, amount: number, date: string, categoryId: string, note?: string) {
  return addTransaction({ date, type: "saving", categoryId, amount, method: "transfer", note: note ?? `Фонд «${fund.name}»`, tags: ["фонд"], fundId: fund.id });
}

export async function upsertFinCategory(input: Partial<import("./types").FinCategory> & { name: string; group: import("./types").FinGroup }) {
  const { id: given, ...rest } = input;
  const id = given ?? nanoid();
  const prev = await db.finCategories.get(id);
  const order = prev?.order ?? (await db.finCategories.count());
  await db.finCategories.put({ order, ...prev, ...rest, id });
  return id;
}
export const archiveFinCategory = (id: string, archived = true) => db.finCategories.update(id, { archived });

/** Регулярные операции: внести за месяц те, которых ещё нет (дедуп по тегу recurring:<id>:<month>). */
export async function applyRecurring(month: string) {
  const s = await db.finSettings.get("default");
  const list = (s?.recurring ?? []).filter((r) => r.active);
  let added = 0;
  for (const r of list) {
    const tag = `recurring:${r.id}:${month}`;
    const exists = await db.transactions.filter((t) => t.tags.includes(tag)).count();
    if (exists) continue;
    const day = Math.min(r.day, new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate());
    await addTransaction({ date: `${month}-${String(day).padStart(2, "0")}`, type: r.type, categoryId: r.categoryId, amount: r.amount, method: r.type === "income" ? "account" : "card", note: r.name, tags: [tag] });
    added++;
  }
  return added;
}

export async function updateFinSettings(patch: Partial<Omit<import("./types").FinSettings, "key">>) {
  const cur = await db.finSettings.get("default");
  await db.finSettings.put({ key: "default", currency: "RUB", rule: { needs: 0.5, wants: 0.3, savings: 0.2 }, savingsGoal: 0.2, monthStartDay: 1, ...cur, ...patch });
}

export const putSetting = (key: string, value: unknown) => db.settings.put({ key, value });

/** Фокус дня: пометить/снять задачу на дату (undefined — снять). */
export const setFocusDay = (id: string, date: string | undefined) => db.tasks.update(id, { focusDate: date, updatedAt: now() });
