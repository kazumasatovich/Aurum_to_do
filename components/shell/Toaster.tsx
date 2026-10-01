"use client";
import Link from "next/link";
import { X } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import { dismiss, useToasts } from "@/lib/reminders/toast";

export function Toaster() {
  const toasts = useToasts();
  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-20 z-[var(--z-toast)] flex flex-col items-center gap-2 md:inset-x-auto md:bottom-4 md:right-4 md:items-end" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={cx("surface pointer-events-auto flex w-full max-w-sm items-start gap-3 px-3.5 py-3 shadow-2", t.tone === "warn" && "border-accent/50")}>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{t.title}</p>
            {t.body && <p className="text-xs text-text-muted">{t.body}</p>}
            {t.action?.href && <Link href={t.action.href} onClick={() => dismiss(t.id)} className="mt-1 inline-block text-xs font-medium text-accent-text underline underline-offset-2">{t.action.label}</Link>}
            {t.action?.run && <button type="button" onClick={() => { t.action!.run!(); dismiss(t.id); }} className="mt-1 inline-block text-xs font-semibold text-accent-text underline underline-offset-2">{t.action.label}</button>}
          </div>
          <button type="button" onClick={() => dismiss(t.id)} aria-label="Закрыть уведомление" className="text-text-subtle hover:text-text"><X className="size-4" /></button>
        </div>
      ))}
    </div>
  );
}
