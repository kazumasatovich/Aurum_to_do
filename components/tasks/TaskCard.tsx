"use client";
import { taskBackground, TaskColorMark } from "@/components/tasks/TaskColor";
import { Checkbox, Chip, DeadlineBadge, ProgressRing, cx } from "@/components/ui/primitives";
import { AttachmentBadge, useFileDrop } from "@/components/tasks/Attachments";
import { toggleTaskDone } from "@/lib/db/actions";
import type { Category, Task } from "@/lib/db/types";
import { describeRRule, parseRRule } from "@/lib/domain/recurrence";
import { deadlineLabel, deadlineTone, taskProgress } from "@/lib/domain/tasks";

const PRIORITY: Record<NonNullable<Task["priority"]>, string> = { A: "A · срочно и важно", B: "B · важно", C: "C · срочно", D: "D · шум" };

export function TaskCard({ task, all, category, today, onOpen, dense }: { task: Task; all: Task[]; category?: Category; today: string; onOpen?: (t: Task) => void; dense?: boolean }) {
  const done = task.status === "done";
  const progress = taskProgress(task, all);
  const tone = deadlineTone(task.due?.date, today, done);
  const { over, handlers } = useFileDrop(task.id);
  return (
    <article style={taskBackground(task.color, task.colorMode)} {...handlers} className={cx("surface lift flex items-center gap-3 px-3.5", dense ? "py-2.5" : "py-3", over && "border-accent bg-accent-soft")} aria-dropeffect="copy">
      <Checkbox checked={done} onChange={() => toggleTaskDone(task.id)} label={done ? `Вернуть «${task.title}» в работу` : `Выполнить «${task.title}»`} />
      <button type="button" onClick={() => onOpen?.(task)} className="min-w-0 flex-1 text-left">
        <div className={cx("truncate font-medium", done && "text-text-muted line-through decoration-text-subtle")}><TaskColorMark mode={task.colorMode} color={task.color} />{task.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-muted">
          {task.kind === "goal" && <span className="rounded-sm bg-nebula-bg px-1.5 py-px text-[11px] font-medium text-nebula-fg">цель</span>}
          {category && <Chip color={category.color}>{category.name}</Chip>}
          {(task.due || done) && <DeadlineBadge tone={tone} label={deadlineLabel(task.due?.date, today, done)} />}
          {task.priority && <span title={PRIORITY[task.priority]} className="font-medium text-text-subtle">{task.priority}</span>}
          {task.rrule && <span className="text-text-subtle" title={`Повтор: ${describeRRule(parseRRule(task.rrule))}`}>↻ {describeRRule(parseRRule(task.rrule))}</span>}
          {task.reminders.some((r) => !r.fired) && <span className="text-text-subtle" aria-label="Есть напоминание">🔔</span>}
          {progress.total > 0 && <span className="tnum">{progress.done} из {progress.total} подзадач</span>}
          <AttachmentBadge task={task} files={task.attachmentIds.length} />
        </div>
      </button>
      {(progress.total > 0 || task.kind === "goal") && <ProgressRing ratio={progress.ratio} size={40} label={`${task.title}: выполнено ${Math.round(progress.ratio * 100)}%`} />}
    </article>
  );
}
