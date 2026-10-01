"use client";
// Картинки из буфера обмена: Ctrl+V (событие paste) и кнопка «Из буфера» (Clipboard API, где он разрешён).
import { useEffect, useRef } from "react";
import { pastedName } from "./naming";

const rename = (f: File, at: Date) => { const name = pastedName(f, at); return name === f.name ? f : new File([f], name, { type: f.type, lastModified: at.getTime() }); };

/** Файлы из события вставки. Если фокус в текстовом поле и в буфере есть текст — это вставка текста, не трогаем
    (Word/Excel кладут рядом с текстом ещё и картинку-рендер, её прикреплять не надо). */
export function filesFromPaste(e: ClipboardEvent): File[] {
  const dt = e.clipboardData; if (!dt) return [];
  const el = e.target as HTMLElement | null;
  const editable = !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
  if (editable && dt.types.includes("text/plain")) return [];
  const at = new Date();
  const out: File[] = [];
  for (const item of Array.from(dt.items)) if (item.kind === "file") { const f = item.getAsFile(); if (f) out.push(rename(f, at)); }
  return out;
}

// Стек получателей: вставка уходит только верхнему (диалог «Новое дело» поверх открытой задачи — в диалог, не в задачу).
const stack: symbol[] = [];

/** Пока компонент смонтирован, Ctrl+V с файлом/скриншотом вызывает onFiles. */
export function usePasteFiles(onFiles: (files: File[]) => void, enabled = true) {
  const cb = useRef(onFiles);
  useEffect(() => { cb.current = onFiles; });
  useEffect(() => {
    if (!enabled) return;
    const me = Symbol("paste");
    stack.push(me);
    const onPaste = (e: ClipboardEvent) => {
      if (stack[stack.length - 1] !== me) return;
      const files = filesFromPaste(e);
      if (!files.length) return;
      e.preventDefault();
      cb.current(files);
    };
    window.addEventListener("paste", onPaste);
    return () => { window.removeEventListener("paste", onPaste); const i = stack.indexOf(me); if (i >= 0) stack.splice(i, 1); };
  }, [enabled]);
}

export const canReadClipboard = () => typeof navigator !== "undefined" && typeof navigator.clipboard?.read === "function";

/** Кнопка «Из буфера»: читает картинки через Clipboard API. Бросает понятную ошибку, если доступа нет или картинки нет. */
export async function readClipboardImages(): Promise<File[]> {
  if (!canReadClipboard()) throw new Error("Браузер не даёт читать буфер — нажми Ctrl+V");
  let items: ClipboardItems;
  try { items = await navigator.clipboard.read(); } catch { throw new Error("Нет доступа к буферу — нажми Ctrl+V"); }
  const at = new Date();
  const out: File[] = [];
  for (const it of items) {
    const type = it.types.find((t) => t.startsWith("image/"));
    if (!type) continue;
    const blob = await it.getType(type);
    out.push(rename(new File([blob], "", { type }), at));
  }
  if (!out.length) throw new Error("В буфере нет картинки — скопируй скриншот (Win+Shift+S) и повтори");
  return out;
}
