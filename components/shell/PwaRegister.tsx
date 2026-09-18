"use client";
import { useEffect } from "react";
import { isNative } from "@/lib/native";

/** Регистрирует service worker (только веб, production) и просит движок не вычищать хранилище — в нативных сборках это главное: данные живут в IndexedDB приложения. */
export function PwaRegister() {
  useEffect(() => {
    navigator.storage?.persist?.().catch(() => undefined);
    if (process.env.NODE_ENV !== "production" || isNative() || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return null;
}
