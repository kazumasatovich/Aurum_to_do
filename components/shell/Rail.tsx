"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { CalendarDays, Dumbbell, ListChecks, Moon, Search, Settings, SquareKanban, Sun, SunMedium, Wallet } from "lucide-react";
import { cx } from "@/components/ui/primitives";
import { useNavHotkeys, useTheme } from "@/components/shell/Sidebar";
import { db } from "@/lib/db";
import { todayISO } from "@/lib/domain/dates";
import { deadlineTone } from "@/lib/domain/tasks";

export const RAIL_NAV = [
  { href: "/today", label: "Мой день", key: "T", icon: Sun },
  { href: "/calendar", label: "Календарь", key: "C", icon: CalendarDays },
  { href: "/list", label: "Список", key: "L", icon: ListChecks },
  { href: "/board", label: "Доска", key: "B", icon: SquareKanban },
  { href: "/training", label: "Спорт", key: "W", icon: Dumbbell },
  { href: "/finance", label: "Финансы", key: "F", icon: Wallet, external: true },
  { href: "/settings", label: "Настройки", key: "S", icon: Settings },
] as const;

/** Бейджи рельсы: просрочено (Мой день), открытых задач (Список), в работе сверх лимита (Доска). */
function useRailBadges() {
  const today = todayISO();
  return useLiveQuery(async () => {
    const tasks = await db.tasks.filter((t) => !t.deletedAt && !t.parentId && t.status !== "done").toArray();
    const overdue = tasks.filter((t) => deadlineTone(t.due?.date, today) === "overdue").length;
    const doing = tasks.filter((t) => t.status === "doing").length;
    return { "/today": overdue, "/list": tasks.length, "/board": doing > 3 ? doing : 0 } as Record<string, number>;
  }, [today]) ?? {};
}

/** Рельса слева, как папки в Telegram: иконка + подпись, бейдж-счётчик, внизу тема и ⌘K. */
export function Rail() {
  const path = usePathname();
  const { theme, toggle } = useTheme();
  const badges = useRailBadges();
  useNavHotkeys();
  const openPalette = () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
  return (
    <aside className="rail hidden md:flex" aria-label="Разделы">
      <Link href="/today" className="mb-2 grid size-10 place-items-center rounded-md bg-accent font-display text-sm font-bold text-accent-fg shadow-glow" aria-label="Aurum — Мой день">Au</Link>
      <nav className="flex w-full flex-1 flex-col gap-0.5">
        {RAIL_NAV.map(({ href, label, key, icon: Icon, ...rest }) => {
          const active = path?.startsWith(href);
          const badge = badges[href];
          const external = "external" in rest && rest.external;
          const cls = cx("rail-item", active && "rail-item--active");
          const inner = (<><span className="relative"><Icon className="size-[22px]" aria-hidden />{badge ? <span className="rail-badge" aria-label={`${badge}`}>{badge > 99 ? "99+" : badge}</span> : null}</span><span className="rail-label">{label}</span></>);
          return external
            ? <button key={href} type="button" onClick={() => window.open("/finance", "aurum-finance", "width=1180,height=820")} className={cls} title={`${label} · G ${key} · отдельное окно`}>{inner}</button>
            : <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cls} title={`${label} · G ${key}`}>{inner}</Link>;
        })}
      </nav>
      <button type="button" onClick={openPalette} className="rail-item" title="Поиск и команды · Ctrl K"><Search className="size-[22px]" aria-hidden /><span className="rail-label">Поиск</span></button>
      <button type="button" onClick={toggle} className="rail-item" aria-label={theme === "dark" ? "Светлая тема" : "Тёмная тема"}>{theme === "dark" ? <SunMedium className="size-[22px]" aria-hidden /> : <Moon className="size-[22px]" aria-hidden />}<span className="rail-label">Тема</span></button>
    </aside>
  );
}
