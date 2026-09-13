"use client";
import { toast } from "@/lib/reminders/toast";

/** Показывает системное уведомление, если разрешено; иначе — тост внутри приложения. */
export async function notify(title: string, body?: string, opts: { tag?: string; href?: string } = {}) {
  if (typeof window === "undefined") return;
  if ("Notification" in window && Notification.permission === "granted") {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const options: NotificationOptions = { body, tag: opts.tag, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", data: { href: opts.href } };
      if (reg) await reg.showNotification(title, options);
      else new Notification(title, options);
      return;
    } catch { /* падаем в тост */ }
  }
  toast({ title, body, tone: "warn", action: opts.href ? { label: "Открыть", href: opts.href } : undefined }, 12000);
}

export function notificationState(): "unsupported" | "default" | "granted" | "denied" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export async function requestNotifications(): Promise<ReturnType<typeof notificationState>> {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}
