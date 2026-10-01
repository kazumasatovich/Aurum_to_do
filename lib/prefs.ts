"use client";
// Настройки вида на этом устройстве (вкладка доски, показ связей) — localStorage через useSyncExternalStore:
// без мигания после загрузки и без записи в базу на каждый клик. Только примитивы — снимок должен быть стабильным.
import { useSyncExternalStore } from "react";

const subs = new Set<() => void>();
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const subscribe = (cb: () => void) => { subs.add(cb); window.addEventListener("storage", cb); return () => { subs.delete(cb); window.removeEventListener("storage", cb); }; };

export function setPref(key: string, value: string | boolean) {
  try { localStorage.setItem(key, typeof value === "boolean" ? (value ? "1" : "0") : value); } catch { /* приватный режим — живём без памяти */ }
  subs.forEach((cb) => cb());
}

export function usePref<T extends string | boolean>(key: string, fallback: T): [T, (v: T) => void] {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null);
  const value = (raw === null ? fallback : typeof fallback === "boolean" ? raw === "1" : raw) as T;
  return [value, (v: T) => setPref(key, v)];
}
