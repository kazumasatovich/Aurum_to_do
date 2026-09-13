"use client";
import { useEffect } from "react";

/** Регистрирует service worker и просит браузер не вычищать хранилище. Только в production-сборке. */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    navigator.storage?.persist?.().catch(() => undefined);
  }, []);
  return null;
}
