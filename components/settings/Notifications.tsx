"use client";
import { useState, useSyncExternalStore } from "react";
import { Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { notificationState, notify, requestNotifications } from "@/lib/reminders/notify";

const noop = () => () => {};

/** Разрешение на системные уведомления + тестовое. Без пуша: напоминания работают, пока приложение открыто (вкладка или PWA). */
export function Notifications() {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [state, setState] = useState<ReturnType<typeof notificationState>>("default");
  const cur = mounted ? (state === "default" ? notificationState() : state) : "default";
  const label = { unsupported: "браузер не поддерживает", default: "не запрошено", granted: "разрешены", denied: "запрещены в браузере" }[cur];
  return (
    <section aria-labelledby="notif-h" className="space-y-3">
      <h2 id="notif-h" className="font-display text-xl font-semibold">Напоминания</h2>
      <div className="surface flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
        {cur === "granted" ? <Bell className="size-5 text-ok-fg" aria-hidden /> : <BellOff className="size-5 text-text-subtle" aria-hidden />}
        <div className="min-w-0 flex-1">
          <p>Системные уведомления: <span className="font-medium">{label}</span></p>
          <p className="text-xs text-text-muted">Напоминания по задачам и «в зал» приходят, пока Aurum открыт (вкладка или установленное PWA). Push-уведомления в фоне — в дорожной карте v2.</p>
        </div>
        {cur === "default" && <Button variant="primary" size="sm" onClick={async () => setState(await requestNotifications())}>Разрешить</Button>}
        {cur === "granted" && <Button size="sm" onClick={() => notify("Aurum · проверка", "Так выглядит напоминание.", { tag: "test" })}>Проверить</Button>}
      </div>
    </section>
  );
}
