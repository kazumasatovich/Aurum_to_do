"use client";
// Крошечное хранилище тостов: toast() из любого места, useToasts() в <Toaster/>.
import { useSyncExternalStore } from "react";

/** action: href — переход, run — действие на месте (например «Вернуть» после удаления). */
export interface Toast { id: number; title: string; body?: string; tone?: "info" | "ok" | "warn"; action?: { label: string; href?: string; run?: () => void } }
let list: Toast[] = [];
let seq = 1;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function toast(t: Omit<Toast, "id">, ttlMs = 8000) {
  const id = seq++;
  list = [...list, { id, ...t }];
  emit();
  setTimeout(() => dismiss(id), ttlMs);
  return id;
}
export function dismiss(id: number) { if (list.some((t) => t.id === id)) { list = list.filter((t) => t.id !== id); emit(); } }
export function useToasts() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => list, () => list); }
