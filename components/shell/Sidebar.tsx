"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { CalendarDays, ListChecks, Sun, Wallet, Moon, SunMedium, ExternalLink, Settings, Dumbbell, SquareKanban } from "lucide-react";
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
  useEffect(() => {
    let armed = false, timer: ReturnType<typeof setTimeout> | undefined;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "g" || e.key === "G") { armed = true; clearTimeout(timer); timer = setTimeout(() => (armed = false), 1200); return; }
      if (!armed) return;
      const map: Record<string, string> = { t: "/today", c: "/calendar", l: "/list", b: "/board", f: "/finance", s: "/settings", w: "/training" };
      const to = map[e.key.toLowerCase()];
      if (to) { e.preventDefault(); router.push(to); }
      armed = false;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
}

export function Sidebar() {
  const path = usePathname();
  const { theme, toggle } = useTheme();
  useNavHotkeys();
  const openFinance = () => window.open("/finance", "aurum-finance", "width=1180,height=820");
  return (
    <>
      <aside className="glass fixed inset-y-3 left-3 z-[var(--z-sidebar)] hidden w-[var(--sidebar-w)] flex-col p-3 md:flex" aria-label="Навигация">
        <Link href="/today" className="mb-4 flex items-center gap-2 px-2 py-1.5">
          <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-fg font-display text-sm font-bold shadow-glow">Au</span>
          <span className="font-display text-lg font-bold tracking-display">Aurum</span>
        </Link>
        <nav className="flex flex-col gap-0.5">
          {NAV.map(({ href, label, key, icon: Icon }) => {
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
          <button type="button" onClick={openFinance} className="mt-2 flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-text-muted transition-colors hover:bg-surface-2 hover:text-text">
            <Wallet className="size-4" aria-hidden />
            <span className="flex-1">Финансы</span>
            <ExternalLink className="size-3.5 text-text-subtle" aria-hidden />
          </button>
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

/** Нижняя навигация для телефона — общая для основного приложения, тренировок и финансов. */
export function MobileNav() {
  const path = usePathname();
  return (
    <nav className="glass fixed inset-x-3 bottom-3 z-[var(--z-sidebar)] flex justify-around p-1 md:hidden" aria-label="Навигация">
        {[...NAV.filter((n) => n.href !== "/settings"), { href: "/finance", label: "Финансы", key: "F", icon: Wallet }].map(({ href, label, icon: Icon }) => {
          const active = path?.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cx("flex min-w-12 flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-[11px]", active ? "text-accent-text" : "text-text-muted")}>
              <Icon className="size-5" aria-hidden />{label}
            </Link>
          );
        })}
    </nav>
  );
}
