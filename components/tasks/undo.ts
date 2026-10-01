"use client";
// Удаление без диалога «Вы уверены?»: действие сразу, а в тосте — «Вернуть» на 8 секунд.
import { removeAttachment, restoreAttachment, restoreTask, softDeleteTask } from "@/lib/db/actions";
import type { Task } from "@/lib/db/types";
import { toast } from "@/lib/reminders/toast";

export async function deleteTaskWithUndo(task: Pick<Task, "id" | "title" | "parentId">) {
  const stamp = await softDeleteTask(task.id);
  toast({ title: task.parentId ? "Подзадача удалена" : "Дело удалено", body: `«${task.title}»`, action: { label: "Вернуть", run: () => restoreTask(task.id, stamp) } });
}

export async function removeAttachmentWithUndo(id: string) {
  const a = await removeAttachment(id);
  if (a) toast({ title: "Вложение удалено", body: a.name, action: { label: "Вернуть", run: () => restoreAttachment(a) } });
}
