"use client";
import { useSportEnabled } from "@/lib/db/hooks";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Bot, CalendarDays, Dumbbell, ListChecks, Moon, Search, Settings, SquareKanban, Sun, SunMedium, Wallet } from "lucide-react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { usePref } from "@/lib/prefs";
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
  { href: "/finance", label: "Финансы", key: "F", icon: Wallet },
  { href: "/mentor", label: "Ментор", key: "M", icon: Bot },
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
  const sport = useSportEnabled();
  const badges = useRailBadges();
  const [compact, setCompact] = usePref<boolean>("aurum.rail.compact", false);
  const CollapseIcon = compact ? PanelLeftOpen : PanelLeftClose;
  useNavHotkeys();
  const openPalette = () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
  return (
    <aside className="rail hidden md:flex" data-compact={compact} aria-label="Разделы">
      <Link href="/today" className="rail-brand" aria-label="Aurum — Мой день"><span>Au</span><strong>Aurum</strong></Link>
      <button type="button" onClick={openPalette} className="rail-item rail-search" title="Поиск и команды · Ctrl+K / ⌘K">
        <Search className="size-5 shrink-0" aria-hidden /><span className="rail-label">Поиск</span><kbd aria-hidden>Ctrl K</kbd>
      </button>
      <nav className="rail-sections flex w-full flex-1 flex-col gap-0.5">
        {RAIL_NAV.filter(item => sport || item.href !== "/training").map(({ href, label, key, icon: Icon }) => {
          const active = path?.startsWith(href);
          const badge = badges[href];
          const cls = cx("rail-item", active && "rail-item--active");
          const inner = (<><Icon className="size-5 shrink-0" aria-hidden /><span className="rail-label">{label}</span>{badge ? <span className="rail-badge" aria-label={`${badge}`}>{badge > 99 ? "99+" : badge}</span> : null}</>);
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cls} title={`${label} · G ${key}`}>{inner}</Link>;
        })}
      </nav>

      <button type="button" onClick={toggle} className="rail-item" aria-label={theme === "dark" ? "Светлая тема" : "Тёмная тема"}>{theme === "dark" ? <SunMedium className="size-[22px]" aria-hidden /> : <Moon className="size-[22px]" aria-hidden />}<span className="rail-label">Тема</span></button>
      <button type="button" className="rail-item rail-size" onClick={() => setCompact(!compact)} aria-pressed={compact} aria-label="Компактная навигация" title={compact ? "Развернуть сайдбар" : "Свернуть сайдбар"}>
        <CollapseIcon size={18} aria-hidden /><span className="rail-label">Свернуть</span>
      </button>
    </aside>
  );
}
