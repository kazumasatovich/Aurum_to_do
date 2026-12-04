"use client";
import type { TaskColorMode } from "@/lib/db/types";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BookHeart, Bot, CalendarDays, Dumbbell, ListChecks, Moon, Plus, Search, Settings, SquareKanban, Sun, Timer, Wallet } from "lucide-react";
import { taskBackground, TaskColorMark } from "@/components/tasks/TaskColor";
import { startFocus } from "@/lib/focus/store";
import { cx } from "@/components/ui/primitives";
import { useTheme } from "@/components/shell/Sidebar";
import { useTasks, useSportEnabled } from "@/lib/db/hooks";
import { deadlineLabel } from "@/lib/domain/tasks";
import { todayISO } from "@/lib/domain/dates";

type Item = { id: string; color?: string; colorMode?: TaskColorMode; label: string; hint?: string; icon?: React.ComponentType<{ className?: string }>; run: () => void; group: "Переходы" | "Действия" | "Задачи" };

/** ⌘K / Ctrl+K: переходы, действия и поиск по задачам. Выбор задачи открывает её в «Списке» (?open=id). */
export function CommandPalette() {
  const router = useRouter();
  const path = usePathname()?.replace(/\/$/, "");
  const { theme, toggle } = useTheme();
  const tasks = useTasks();
  const sport = useSportEnabled();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const today = todayISO();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const editing = e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable=true]");
      const slash = e.key === "/" && !editing && !e.altKey && !e.ctrlKey && !e.metaKey && !document.querySelector("[role=dialog]");
      if (slash || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); setOpen(o => !o); setQ(""); setIdx(0); }
      else if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);

  const items = useMemo<Item[]>(() => {
    const go = (href: string) => () => { setOpen(false); router.push(href); };
    const base: Item[] = [
      { id: "today", label: "Мой день", hint: "G T", icon: Sun, run: go("/today"), group: "Переходы" },
      { id: "calendar", label: "Календарь", hint: "G C", icon: CalendarDays, run: go("/calendar"), group: "Переходы" },
      { id: "list", label: "Список задач", hint: "G L", icon: ListChecks, run: go("/list"), group: "Переходы" },
      { id: "board", label: "Доска", hint: "G B", icon: SquareKanban, run: go("/board"), group: "Переходы" },
      { id: "training", label: "Тренировки", hint: "G W", icon: Dumbbell, run: go("/training"), group: "Переходы" },
      { id: "mentor", label: "Ментор", hint: "G M", icon: Bot, run: go("/mentor"), group: "Переходы" },
      { id: "finance", label: "Финансы (отдельное окно)", hint: "G F", icon: Wallet, run: go("/finance"), group: "Переходы" },
      { id: "settings", label: "Настройки", hint: "G S", icon: Settings, run: go("/settings"), group: "Переходы" },
      { id: "new", label: "Новая задача", hint: "N", icon: Plus, run: () => {
        setOpen(false);
        if (path === "/today" || path === "/list") requestAnimationFrame(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "n" })));
        else router.push("/list?new=1");
      }, group: "Действия" },
      { id: "focus", label: "Помидор 25 минут", hint: "фокус", icon: Timer, run: () => { setOpen(false); startFocus({ minutes: 25 }); }, group: "Действия" },
      { id: "reflect", label: "Рефлексия — дневник с мыслями", hint: "сегодня", icon: BookHeart, run: go("/today?sel=reflect"), group: "Действия" },
      { id: "theme", label: theme === "dark" ? "Светлая тема" : "Тёмная тема", icon: theme === "dark" ? Sun : Moon, run: () => { setOpen(false); toggle(); }, group: "Действия" },
    ];
    const needle = q.trim().toLowerCase();
    const found = needle.length >= 2 ? tasks.filter(t => !t.parentId && t.status !== "done" &&
      [t.title, t.notes, ...t.tags].some(value => value?.toLowerCase().includes(needle))).slice(0, 8).map<Item>(t => ({
        id: `task:${t.id}`, label: t.title, color: t.color, colorMode: t.colorMode, group: "Задачи", icon: ListChecks,
        hint: t.due ? deadlineLabel(t.due.date, today) : undefined,
        run: () => {
          setOpen(false);
          if (path === "/list") window.dispatchEvent(new CustomEvent("aurum:open-task", { detail: t.id }));
          else router.push(`/list?open=${encodeURIComponent(t.id)}`);
        },
      })) : [];
    const filtered = base.filter(b => (sport || b.id !== "training") && b.label.toLowerCase().includes(needle));
    return [...filtered, ...found];
  }, [q, tasks, router, path, theme, toggle, today, sport]);

  const selected = items[idx]?.id;
  useEffect(() => {
    if (open && selected) document.getElementById(`cmdk-${selected}`)?.scrollIntoView({ block: "nearest" });
  }, [open, selected]);
  if (!open) return null;
  const groups = [...new Set(items.map((i) => i.group))];
  let flat = -1;
  return (
    <div className="fixed inset-0 z-[var(--z-dialog)] flex items-start justify-center bg-bg-0/60 p-4 pt-[12vh]" role="presentation" onClick={() => setOpen(false)}>
      <div className="glass w-full max-w-lg overflow-hidden" role="dialog" aria-modal="true" aria-label="Командная палитра" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search className="size-4 text-text-subtle" aria-hidden />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setIdx(0); }} placeholder="Куда перейти или что найти…" aria-label="Поиск команд и задач" role="combobox" aria-expanded aria-controls="cmdk-list" aria-activedescendant={items[idx] ? `cmdk-${items[idx].id}` : undefined}
            onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(items.length - 1, i + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); } else if (e.key === "Enter") { e.preventDefault(); items[idx]?.run(); } }}
            className="h-11 w-full bg-transparent text-[15px] outline-none placeholder:text-text-subtle" />
          <span className="kbd" aria-hidden>Esc</span>
        </div>
        <ul id="cmdk-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-text-muted">Ничего не найдено</li>}
          {groups.map((g) => (
            <li key={g} role="presentation">
              <div className="caps px-2.5 pb-1 pt-2 text-text-subtle">{g}</div>
              <ul role="group" aria-label={g}>
                {items.filter((i) => i.group === g).map((it) => { flat += 1; const active = flat === idx; const I = it.icon; return (
                  <li style={taskBackground(it.color, it.colorMode)} key={it.id} id={`cmdk-${it.id}`} role="option" aria-selected={active} onMouseEnter={() => setIdx(items.indexOf(it))} onClick={it.run}
                    className={cx("flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm", active ? "bg-accent text-accent-fg" : "text-text hover:bg-surface-2")}>
                    {I && <I className={cx("size-4", active ? "text-accent-fg" : "text-text-muted")} />}
                    <span className="min-w-0 flex-1 truncate"><TaskColorMark mode={it.colorMode} color={it.color} />{it.label}</span>
                    {it.hint && <span className={cx("text-xs tnum", active ? "text-accent-fg/80" : "text-text-subtle")}>{it.hint}</span>}
                  </li>
                ); })}
              </ul>
            </li>
          ))}
        </ul>
        <div className="palette-keys"><span><kbd>↑ ↓</kbd> Выбрать</span><span><kbd>Enter</kbd> Открыть</span><span><kbd>/</kbd> Поиск</span></div>
      </div>
    </div>
  );
}
