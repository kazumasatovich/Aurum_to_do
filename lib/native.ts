// Где мы запущены: веб (dev/Vercel-подобный сервер), Windows (Electron, preload кладёт window.aurumNative) или Android (Capacitor, мост кладёт window.Capacitor).
export type Platform = "web" | "windows" | "android";

type NativeWindow = Window & { aurumNative?: { platform: Platform; version?: string }; Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } };

export function platform(): Platform {
  if (typeof window === "undefined") return "web";
  const w = window as NativeWindow;
  if (w.aurumNative?.platform) return w.aurumNative.platform;
  if (w.Capacitor?.isNativePlatform?.()) return w.Capacitor.getPlatform?.() === "android" ? "android" : "web";
  return "web";
}

/** Нативная сборка: нет Next-сервера, значит нет /api/*, service worker не нужен, ключи и знания живут в IndexedDB. */
export const isNative = () => platform() !== "web";

export const PLATFORM_LABEL: Record<Platform, string> = { web: "веб", windows: "Windows", android: "Android" };
