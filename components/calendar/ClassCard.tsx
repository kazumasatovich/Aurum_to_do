"use client";
import { MapPin, Wifi } from "lucide-react";
import { Segmented, cx } from "@/components/ui/primitives";
import { setAttendance } from "@/lib/db/actions";
import type { AttendanceStatus, CategoryKey } from "@/lib/db/types";
import type { ClassOccurrence } from "@/lib/domain/schedule";

export type ClassState = "past" | "now" | "next" | "future";

const short = (teacher?: string) => {
  if (!teacher) return null;
  const [last, first, patr] = teacher.split(" ");
  return [last, first?.[0] && `${first[0]}.`, patr?.[0] && `${patr[0]}.`].filter(Boolean).join(" ");
};

export function ClassCard({ occ, state, color, title, compact }: { occ: ClassOccurrence; state: ClassState; color: CategoryKey; title?: string; compact?: boolean }) {
  const skipped = occ.attendance === "skipping";
  const now = state === "now";
  return (
    <article
      className={cx(
        "relative flex items-center gap-3.5 rounded-lg border px-3.5 py-3 transition-[opacity,transform,box-shadow] duration-[var(--duration-base)] ease-[var(--ease-out)]",
        now ? "glass border-accent shadow-glow" : "surface",
        skipped && "opacity-55",
        state === "past" && !skipped && "opacity-70",
      )}
      aria-label={`${occ.courseCode} ${occ.kind}, ${occ.start}–${occ.end}${skipped ? ", не пойду" : ""}`}
    >
      <div className="relative w-14 shrink-0 tnum">
        <div className={cx("font-display text-[15px] font-bold leading-tight", now ? "text-accent-text" : "text-text")}>{occ.start}</div>
        <div className="text-xs text-text-muted">{occ.end}</div>
      </div>
      <span className="relative h-10 w-[3px] shrink-0 rounded-full" style={{ background: `var(--color-cat-${color}-fill)` }} aria-hidden />
      <div className="relative min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-base font-semibold">{occ.courseCode}</span>
          <span className="rounded-sm bg-surface-3 px-1.5 py-px text-[11px] font-medium text-text-muted">{occ.kind}</span>
          {now && <span className="text-[11px] font-medium text-accent-text">● сейчас</span>}
          {state === "next" && <span className="text-[11px] font-medium text-text-muted">следующая</span>}
          {occ.moved && <span className="text-[11px] font-medium text-caution-fg">перенос</span>}
        </div>
        {!compact && title && <div className="truncate text-xs text-text-subtle">{title}</div>}
        <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-text-muted">
          {occ.online ? <><Wifi className="size-3" aria-hidden /> {occ.online}</> : occ.room ? <><MapPin className="size-3" aria-hidden /> ауд. {occ.room}</> : null}
          {short(occ.teacher) && <span>· {short(occ.teacher)}</span>}
        </div>
      </div>
      {state !== "past" && (
        <div className="relative shrink-0">
          <Segmented<AttendanceStatus>
            ariaLabel={`Посещение: ${occ.courseCode} ${occ.start}`}
            value={occ.attendance ?? null}
            options={[{ value: "going", label: "Пойду" }, { value: "skipping", label: "Не пойду", tone: "muted" }]}
            onChange={(v) => setAttendance(occ.ruleId, occ.date, v)}
          />
        </div>
      )}
    </article>
  );
}
