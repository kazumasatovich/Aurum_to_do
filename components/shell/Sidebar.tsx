"use client";
import { useSportEnabled } from "@/lib/db/hooks";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Bot, CalendarDays, ListChecks, LayoutGrid, Sun, Wallet, Moon, SunMedium, ExternalLink, Settings, Dumbbell, SquareKanban } from "lucide-react";
import { Search } from "lucide-react";
import { cx } from "@/components/ui/primitives";

const NAV = [
  { href: "/today", label: "Мой день", key: "T", icon: Sun },
  { href: "/calendar", label: "Календарь", key: "C", icon: CalendarDays },
  { href: "/list", label: "Список", key: "L", icon: ListChecks },
  { href: "/board", label: "Доска", key: "B", icon: SquareKanban },
  { href: "/training", label: "Тренировки", key: "W", icon: Dumbbell },
  { href: "/settings", label: "Настройки", key: "S", icon: Settings },
] as const;

type Theme = "dark" | "light";
export type ThemePref = Theme | "system";
const listeners = new Set<() => void>();
const readPref = (): ThemePref => { try { const s = localStorage.getItem("aurum.theme"); if (s === "light" || s === "dark" || s === "system") return s; } catch {} return "dark"; };
const systemTheme = (): Theme => (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark");
const resolve = (p: ThemePref): Theme => (p === "system" ? systemTheme() : p);
const subscribe = (cb: () => void) => {
  listeners.add(cb); window.addEventListener("storage", cb);
  const mq = window.matchMedia?.("(prefers-color-scheme: light)"); mq?.addEventListener("change", cb);
  return () => { listeners.delete(cb); window.removeEventListener("storage", cb); mq?.removeEventListener("change", cb); };
};

/** Тема через useSyncExternalStore: серверный снимок — dark (как в <html>), клиент читает localStorage; «system» следует prefers-color-scheme. */
export function useTheme() {
  const pref = useSyncExternalStore(subscribe, readPref, () => "dark" as ThemePref);
  const theme = useSyncExternalStore(subscribe, () => resolve(readPref()), () => "dark" as Theme);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const setPref = (n: ThemePref) => { try { localStorage.setItem("aurum.theme", n); } catch {} listeners.forEach((cb) => cb()); };
  const toggle = () => setPref(theme === "dark" ? "light" : "dark");
  return { theme, pref, setPref, toggle };
}

/** Хоткеи навигации в стиле Linear: G затем T/C/L/F; ? — подсказка. */
export function useNavHotkeys() {
  const router = useRouter();
  const sport = useSportEnabled();
  useEffect(() => {
    let armed = false, timer: ReturnType<typeof setTimeout> | undefined;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "g" || e.key === "G") { armed = true; clearTimeout(timer); timer = setTimeout(() => (armed = false), 1200); return; }
      if (!armed) return;
      const map: Record<string, string> = { t: "/today", c: "/calendar", l: "/list", b: "/board", f: "/finance", s: "/settings", w: "/training", m: "/mentor" };
      const to = map[e.key.toLowerCase()];
      if (to && (to !== "/training" || sport)) { e.preventDefault(); router.push(to); }
      armed = false;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, sport]);
}

export function Sidebar() {
  const path = usePathname();
  const sport = useSportEnabled();
  const { theme, toggle } = useTheme();
  useNavHotkeys();
  return (
    <>
      <aside className="glass fixed inset-y-3 left-3 z-[var(--z-sidebar)] hidden w-[var(--sidebar-w)] flex-col p-3 md:flex" aria-label="Навигация">
        <Link href="/today" className="mb-4 flex items-center gap-2 px-2 py-1.5">
          <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-fg font-display text-sm font-bold shadow-glow">Au</span>
          <span className="font-display text-lg font-bold tracking-display">Aurum</span>
        </Link>
        <nav className="flex flex-col gap-0.5">
          {NAV.filter(item => sport || item.href !== "/training").map(({ href, label, key, icon: Icon }) => {
            const active = path?.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={cx("flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors", active ? "bg-accent-soft text-text" : "text-text-muted hover:bg-surface-2 hover:text-text")}>
                <Icon className="size-4" aria-hidden />
                <span className="flex-1">{label}</span>
                <span className="kbd" aria-hidden>G {key}</span>
              </Link>
            );
          })}
          <Link href="/finance" className="mt-2 flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-text-muted transition-colors hover:bg-surface-2 hover:text-text">
            <Wallet className="size-4" aria-hidden />
            <span className="flex-1">Финансы</span>
            <ExternalLink className="size-3.5 text-text-subtle" aria-hidden />
          </Link>
        </nav>
        <div className="mt-auto flex items-center justify-between px-1 pt-3 text-xs text-text-subtle">
          <span>ЛЭТИ · 5382</span>
          <button type="button" onClick={toggle} aria-label={theme === "dark" ? "Светлая тема" : "Тёмная тема"} className="rounded-md p-1.5 hover:bg-surface-2 hover:text-text">
            {theme === "dark" ? <SunMedium className="size-4" /> : <Moon className="size-4" />}
          </button>
        </div>
      </aside>
      <MobileNav />
    </>
  );
}

/** Нижняя навигация для телефона: четыре главных раздела + «Ещё» (Спорт, Финансы, Ментор, Настройки, тема) —
    раньше Ментор и Настройки с телефона были недоступны вовсе. Общая для основного приложения, тренировок и финансов. */
const MOBILE_MAIN = NAV.filter((n) => ["/today", "/calendar", "/list", "/board"].includes(n.href));
const MOBILE_MORE = [
  { href: "/training", label: "Спорт", icon: Dumbbell },
  { href: "/finance", label: "Финансы", icon: Wallet },
  { href: "/mentor", label: "Ментор", icon: Bot },
  { href: "/settings", label: "Настройки", icon: Settings },
];
export function MobileNav() {
  const path = usePathname();
  const sport = useSportEnabled();
  const { theme, toggle } = useTheme();
  const [more, setMore] = useState(false);
  const moreActive = MOBILE_MORE.some((n) => path?.startsWith(n.href));
  useEffect(() => {
    if (!more) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setMore(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [more]);
  const item = "flex min-w-14 flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-[11px]";
  return (
    <>
      {more && (
        <div className="fixed inset-0 z-[var(--z-sidebar)] md:hidden" role="presentation" onClick={() => setMore(false)}>
          <div role="dialog" aria-modal="true" aria-label="Ещё разделы" onClick={(e) => e.stopPropagation()} className="surface anim-drawer absolute inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] grid grid-cols-4 gap-1 p-2 shadow-3">
            {MOBILE_MORE.filter(item => sport || item.href !== "/training").map(({ href, label, icon: Icon }) => {
              const active = path?.startsWith(href);
              return <Link key={href} href={href} onClick={() => setMore(false)} aria-current={active ? "page" : undefined} className={cx(item, "py-2.5", active ? "bg-accent-soft text-accent-text" : "text-text-muted hover:bg-surface-2 hover:text-text")}><Icon className="size-5" aria-hidden />{label}</Link>;
            })}
            <button type="button" onClick={() => { setMore(false); window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true })); }} className={cx(item, "col-span-2 flex-row justify-center gap-2 py-2 text-xs text-text-muted hover:bg-surface-2 hover:text-text")}><Search size={16} aria-hidden />Поиск</button>
            <button type="button" onClick={toggle} className={cx(item, "col-span-2 flex-row justify-center gap-2 py-2 text-xs text-text-muted hover:bg-surface-2 hover:text-text")}>{theme === "dark" ? <SunMedium className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}{theme === "dark" ? "Светлая тема" : "Тёмная тема"}</button>
          </div>
        </div>
      )}
      <nav className="glass fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-[var(--z-sidebar)] flex justify-around p-1 md:hidden" aria-label="Навигация">
        {MOBILE_MAIN.map(({ href, label, icon: Icon }) => {
          const active = path?.startsWith(href);
          return (
            <Link key={href} href={href} onClick={() => setMore(false)} aria-current={active ? "page" : undefined} className={cx(item, active ? "text-accent-text" : "text-text-muted")}>
              <Icon className="size-5" aria-hidden />{label}
            </Link>
          );
        })}
        <button type="button" onClick={() => setMore(!more)} aria-expanded={more} aria-haspopup="dialog" className={cx(item, more || moreActive ? "text-accent-text" : "text-text-muted")}>
          <LayoutGrid className="size-5" aria-hidden />Ещё
        </button>
      </nav>
    </>
  );
}
