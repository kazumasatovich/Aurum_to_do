// Electron сообщает платформу через preload, Capacitor через window.Capacitor.
export type Platform = "web" | "windows" | "macos" | "android";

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

export const PLATFORM_LABEL: Record<Platform, string> = { web: "веб", windows: "Windows", macos: "macOS", android: "Android" };
