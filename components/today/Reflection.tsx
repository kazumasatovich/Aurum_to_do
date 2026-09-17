"use client";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { BookHeart, Search } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { MiniCalendar } from "@/components/ui/MiniCalendar";
import { db } from "@/lib/db";
import { putSetting } from "@/lib/db/actions";
import { fmtDay } from "@/lib/domain/dates";

/** Запись рефлексии за день. Раньше `journal:<date>` хранил строку («Итог дня») — читаем и её как thoughts. */
export interface JournalEntry { mood: number | null; wins: string; blockers: string; thoughts: string; gratitude: string; updatedAt: string }
const EMPTY: JournalEntry = { mood: null, wins: "", blockers: "", thoughts: "", gratitude: "", updatedAt: "" };
const MOODS = ["😵", "😕", "😐", "🙂", "🔥"];
const PROMPTS: { key: keyof Omit<JournalEntry, "mood" | "updatedAt">; label: string; hint: string }[] = [
  { key: "wins", label: "Что получилось", hint: "даже мелочь: закрыл подзадачу, сходил на пару, не залип в телефон" },
  { key: "blockers", label: "Что мешало", hint: "усталость, прокрастинация, чужие задачи — назвать, чтобы увидеть паттерн" },
  { key: "thoughts", label: "Мысли", hint: "свободный поток: идеи, сомнения, что крутится в голове" },
  { key: "gratitude", label: "За что благодарен", hint: "одна строка — и день заканчивается не с пустыми руками" },
];
const norm = (v: unknown): JournalEntry => typeof v === "string" ? { ...EMPTY, thoughts: v } : v && typeof v === "object" ? { ...EMPTY, ...(v as Partial<JournalEntry>) } : EMPTY;
const isEmpty = (e: JournalEntry) => !e.mood && !e.wins && !e.blockers && !e.thoughts && !e.gratitude;

export function useJournal() {
  const rows = useLiveQuery(() => db.settings.where("key").startsWith("journal:").toArray(), []);
  return useMemo(() => new Map((rows ?? []).map((r) => [r.key.slice(8), norm(r.value)])), [rows]);
}

/** Рефлексия: дневник с мыслями — настроение, четыре вопроса, история записей с поиском и календарём. */
export function Reflection({ today }: { today: string }) {
  const journal = useJournal();
  const [date, setDate] = useState(today);
  const [q, setQ] = useState("");
  const entry = journal.get(date) ?? EMPTY;
  const [draft, setDraft] = useState<Partial<JournalEntry>>({});
  const cur = { ...entry, ...draft };
  const save = async (patch: Partial<JournalEntry>) => {
    const next = { ...entry, ...draft, ...patch, updatedAt: new Date().toISOString() };
    setDraft({});
    await putSetting(`journal:${date}`, next);
  };
  const history = useMemo(() => [...journal.entries()].filter(([, e]) => !isEmpty(e) && (!q || [e.wins, e.blockers, e.thoughts, e.gratitude].join(" ").toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b[0].localeCompare(a[0])), [journal, q]);
  const marks = useMemo(() => new Map([...journal.entries()].filter(([, e]) => !isEmpty(e)).map(([d, e]) => [d, e.mood ? ["var(--color-danger-fg)", "var(--color-ember-fg)", "var(--color-text-subtle)", "var(--color-ok-fg)", "var(--color-plasma-fg)"][e.mood - 1] : "var(--color-text-subtle)"])), [journal]);
  const streak = useMemo(() => { let n = 0; let d = today; while (journal.has(d) && !isEmpty(journal.get(d)!)) { n++; const t = new Date(d); t.setDate(t.getDate() - 1); d = t.toISOString().slice(0, 10); } return n; }, [journal, today]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold"><BookHeart className="mr-2 inline size-6 text-plasma-fg" aria-hidden />Рефлексия</h1>
          <p className="text-sm text-text-muted">{history.length} {history.length === 1 ? "запись" : history.length < 5 ? "записи" : "записей"} · подряд {streak} {streak === 1 ? "день" : streak < 5 ? "дня" : "дней"}</p>
        </div>
        {date !== today && <Button size="sm" onClick={() => { setDraft({}); setDate(today); }}>К сегодня</Button>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
        <section key={date} className="surface space-y-4 p-4" aria-labelledby="entry-h">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="entry-h" className="font-display text-base font-semibold">{date === today ? "Сегодня" : (() => { const s = fmtDay(date, "EEEE, d MMMM"); return s[0].toUpperCase() + s.slice(1); })()}</h2>
            <div role="radiogroup" aria-label="Настроение" className="flex gap-1">
              {MOODS.map((m, i) => <button key={i} type="button" role="radio" aria-checked={cur.mood === i + 1} aria-label={`Настроение ${i + 1} из 5`} onClick={() => save({ mood: cur.mood === i + 1 ? null : i + 1 })} className={cx("size-9 rounded-md border text-lg", cur.mood === i + 1 ? "border-accent bg-accent-soft" : "border-border bg-surface-1 hover:border-accent")}>{m}</button>)}
            </div>
          </div>
          {PROMPTS.map((p) => (
            <label key={p.key} className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{p.label}</span>
              <textarea value={cur[p.key]} onChange={(e) => setDraft({ ...draft, [p.key]: e.target.value })} onBlur={() => draft[p.key] !== undefined && draft[p.key] !== entry[p.key] && save({})} rows={p.key === "thoughts" ? 4 : 2} placeholder={p.hint} className="rounded-md border border-border bg-surface-1 px-3 py-2 text-sm text-text outline-none placeholder:text-text-subtle focus:border-accent" />
            </label>
          ))}
          <p className="text-[11px] text-text-subtle">Сохраняется само при уходе из поля{entry.updatedAt ? ` · последнее изменение ${fmtDay(entry.updatedAt.slice(0, 10), "d MMM")} ${entry.updatedAt.slice(11, 16)}` : ""}.</p>
        </section>

        <aside className="space-y-3">
          <div className="surface p-3"><MiniCalendar value={date} today={today} max={today} marks={marks} compact onChange={(d) => { if (d) { setDraft({}); setDate(d); } }} /><p className="mt-1 text-[11px] text-text-subtle">Точка под днём — есть запись; цвет — настроение.</p></div>
        </aside>
      </div>

      <section className="space-y-2" aria-labelledby="hist-h">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="hist-h" className="font-display text-base font-semibold">История</h2>
          <label className="pane-search w-64 max-w-full"><Search className="size-4 shrink-0" aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по записям" aria-label="Поиск по записям" /></label>
        </div>
        {history.length === 0 ? <p className="rounded-lg border border-dashed border-border-strong px-6 py-8 text-center text-sm text-text-muted">{q ? "Ничего не найдено" : "Записей пока нет — первая появится, как только заполнишь хоть одно поле."}</p> : (
          <ul className="space-y-2">
            {history.slice(0, 30).map(([d, e]) => (
              <li key={d}>
                <button type="button" onClick={() => { setDraft({}); setDate(d); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={cx("surface w-full px-3.5 py-2.5 text-left hover:border-accent", d === date && "border-accent")}>
                  <div className="flex items-center justify-between gap-2 text-xs text-text-muted"><span>{(() => { const s = fmtDay(d, "EEEEEE, d MMMM yyyy"); return s[0].toUpperCase() + s.slice(1); })()}</span>{e.mood && <span aria-label={`настроение ${e.mood} из 5`}>{MOODS[e.mood - 1]}</span>}</div>
                  <p className="mt-1 line-clamp-2 text-sm">{[e.wins && `✓ ${e.wins}`, e.thoughts, e.blockers && `✗ ${e.blockers}`, e.gratitude && `♥ ${e.gratitude}`].filter(Boolean).join(" · ")}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
