"use client";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, Trash2, X } from "lucide-react";
import { BlobImg } from "@/components/ui/BlobImg";
import { fmtSize } from "@/lib/attachments/naming";
import type { Attachment } from "@/lib/db/types";

/** Просмотр картинок задачи во весь экран: ← → листают, Esc закрывает, оригинал (не превью).
    В портале: панель задачи со стеклом (backdrop-filter) стала бы контейнером для fixed и зажала бы просмотр в свою ширину. */
export function ImageViewer({ images, index, onIndex, onClose, onDelete }: { images: Attachment[]; index: number; onIndex: (i: number) => void; onClose: () => void; onDelete: (a: Attachment) => void }) {
  const a = images[Math.min(index, images.length - 1)];
  const closeRef = useRef<HTMLButtonElement>(null);
  const n = images.length;
  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); }
      else if (e.key === "ArrowRight" && n > 1) onIndex((index + 1) % n);
      else if (e.key === "ArrowLeft" && n > 1) onIndex((index - 1 + n) % n);
    };
    window.addEventListener("keydown", k, true); // capture: Esc закрывает просмотр, а не панель задачи под ним
    return () => window.removeEventListener("keydown", k, true);
  }, [index, n, onClose, onIndex]);
  if (!a) return null;
  const download = () => { const url = URL.createObjectURL(a.blob); const l = document.createElement("a"); l.href = url; l.download = a.name; l.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); };
  const btn = "grid size-10 place-items-center rounded-pill bg-surface-2 text-text hover:bg-surface-3";
  return createPortal(
    <div className="fixed inset-0 z-[calc(var(--z-dialog)+1)] flex flex-col bg-bg-0/95" role="dialog" aria-modal="true" aria-label={`Картинка: ${a.name}`} onClick={onClose}>
      <div className="flex items-center gap-2 p-3" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{a.name}</p>
          <p className="text-xs text-text-muted tnum">{n > 1 ? `${index + 1} из ${n} · ` : ""}{a.width && a.height ? `${a.width}×${a.height} · ` : ""}{fmtSize(a.size)}</p>
        </div>
        <button type="button" onClick={download} className={btn} aria-label="Сохранить файл" title="Сохранить"><Download className="size-4" /></button>
        <button type="button" onClick={() => onDelete(a)} className={btn} aria-label={`Удалить ${a.name}`} title="Удалить"><Trash2 className="size-4" /></button>
        <button ref={closeRef} type="button" onClick={onClose} className={btn} aria-label="Закрыть просмотр"><X className="size-4" /></button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-3">
        <BlobImg key={a.id} blob={a.blob} alt={a.name} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full rounded-md object-contain shadow-3" />
        {n > 1 && <>
          <button type="button" onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + n) % n); }} className={`${btn} absolute left-3 top-1/2 -translate-y-1/2`} aria-label="Предыдущая"><ChevronLeft className="size-5" /></button>
          <button type="button" onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % n); }} className={`${btn} absolute right-3 top-1/2 -translate-y-1/2`} aria-label="Следующая"><ChevronRight className="size-5" /></button>
        </>}
      </div>
    </div>,
    document.body,
  );
}
