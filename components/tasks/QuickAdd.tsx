"use client";
import type { TaskColorMode } from "@/lib/db/types";
import { taskBackground, TaskColorPicker, TaskColorMark } from "@/components/tasks/TaskColor";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ClipboardPaste, ImagePlus, Link2, ListTree, Paperclip, Repeat, Search, Trash2, Waypoints, X } from "lucide-react";
import { BlobImg } from "@/components/ui/BlobImg";
import { canReadClipboard, readClipboardImages, usePasteFiles } from "@/lib/attachments/clipboard";
import { fmtSize, isImageMime } from "@/lib/attachments/naming";
import { Button, DeadlineBadge, cx } from "@/components/ui/primitives";
import { MiniCalendar } from "@/components/ui/MiniCalendar";
import { CategoryPicker } from "@/components/tasks/CategoryPicker";
import { MAX_ATTACHMENT_BYTES, createTaskWithDetails } from "@/lib/db/actions";
import { toast } from "@/lib/reminders/toast";
import { useTasks } from "@/lib/db/hooks";
import type { DepKind } from "@/lib/db/types";
import type { Category, Priority } from "@/lib/db/types";
import { addISODays, fmtDay, mondayOf } from "@/lib/domain/dates";
import { deadlineLabel, deadlineTone } from "@/lib/domain/tasks";
import { parseQuickAdd } from "@/lib/nlp/quickadd";
import { RRULE_PRESETS, describeRRule, formatRRule, parseRRule, presetKey } from "@/lib/domain/recurrence";

const PRIORITIES: { v: Priority | null; l: string; hint: string; cls: string }[] = [
  { v: null, l: "—", hint: "без приоритета", cls: "" },
  { v: "A", l: "A", hint: "срочно и важно", cls: "data-[on=true]:bg-danger-bg data-[on=true]:text-danger-fg" },
  { v: "B", l: "B", hint: "важно", cls: "data-[on=true]:bg-ok-bg data-[on=true]:text-ok-fg" },
  { v: "C", l: "C", hint: "срочно", cls: "data-[on=true]:bg-caution-bg data-[on=true]:text-caution-fg" },
  { v: "D", l: "D", hint: "шум", cls: "data-[on=true]:bg-surface-3 data-[on=true]:text-text-muted" },
];

/** Форма нового дела: строка на естественном языке + встроенный календарь, время, приоритет, повтор, вид, категория.
    Текст по-прежнему распознаётся (дата, !A, «каждую неделю», #тег) — распознанное подставляется в контролы, пока их не тронули руками. */
type QuickAddProps = { onClose: () => void; categories: Category[]; today: string; defaultCategoryId?: string; defaultDue?: string; defaultStatus?: "todo" | "doing" | "deferred" | "done"; defaultDeps?: { taskId: string; kind: DepKind }[] };

export function QuickAdd(props: QuickAddProps) {
  const [sequence, setSequence] = useState(0);
  return <QuickAddForm key={sequence} {...props} continuing={sequence > 0} onNext={() => setSequence(n => n + 1)} />;
}

function QuickAddForm({ onClose, categories, today, defaultCategoryId, defaultDue, defaultStatus, defaultDeps, continuing, onNext }: QuickAddProps & { continuing: boolean; onNext: () => void }) {
  const [another, setAnother] = useState(continuing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const close = () => { if (!saving.current) onClose(); };
  const [text, setText] = useState("");
  const [colorMode, setColorMode] = useState<TaskColorMode>("avatar");
  const [color, setColor] = useState<string>();
  const [categoryId, setCategoryId] = useState<string | undefined>(defaultCategoryId);
  const [due, setDue] = useState<string | undefined>(defaultDue);
  const [periodStart, setPeriodStart] = useState("");
  const [time, setTime] = useState("");
  const [priority, setPriority] = useState<Priority | null>(null);
  const [kind, setKind] = useState<"task" | "goal">("task");
  const [rrule, setRrule] = useState("");
  const [touched, setTouched] = useState<{ due?: boolean; priority?: boolean; rrule?: boolean }>({});
  const [showCal, setShowCal] = useState(true);
  // подзадачи создаются вместе с делом: Enter — добавить, вставка нескольких строк — по одной на подзадачу
  const [subs, setSubs] = useState<string[]>([]);
  // связи с существующими делами (после / часть одного) и внешние ссылки — тоже сразу
  const allTasks = useTasks();
  const [deps, setDeps] = useState<{ taskId: string; kind: DepKind }[]>(defaultDeps ?? []);
  const [depKind, setDepKind] = useState<DepKind>("part");
  const [depQ, setDepQ] = useState("");
  const [urls, setUrls] = useState<string[]>([]);
  const [urlDraft, setUrlDraft] = useState("");
  const depOptions = useMemo(() => { const q = depQ.trim().toLowerCase(); if (!q) return []; const taken = new Set(deps.map((d) => d.taskId)); return allTasks.filter((t) => !t.parentId && !taken.has(t.id) && t.title.toLowerCase().includes(q)).sort((a, b) => (a.kind === "goal" ? 0 : 1) - (b.kind === "goal" ? 0 : 1)).slice(0, 6); }, [allTasks, deps, depQ]);
  const addUrl = () => { const v = urlDraft.trim(); if (!v) return; setUrls((u) => [...u, ...v.split(/[\s,]+/).filter(Boolean)]); setUrlDraft(""); };
  // картинки и файлы: Ctrl+V со скриншотом, кнопки «Картинка» / «Из буфера» — прикрепятся к созданному делу
  const [files, setFiles] = useState<File[]>([]);
  const [fileNote, setFileNote] = useState<string | null>(null);
  const imgInput = useRef<HTMLInputElement>(null);
  const addFiles = (list: File[]) => {
    const big = list.filter((f) => f.size > MAX_ATTACHMENT_BYTES).map((f) => f.name);
    setFiles((prev) => [...prev, ...list.filter((f) => f.size <= MAX_ATTACHMENT_BYTES)]);
    setFileNote(big.length ? `Больше 25 МБ, пропущено: ${big.join(", ")}` : null);
  };
  usePasteFiles(addFiles);
  const fromClipboard = async () => { try { addFiles(await readClipboardImages()); } catch (e) { setFileNote((e as Error).message); } };
  const [subDraft, setSubDraft] = useState("");
  const addSubs = (raw: string) => { const list = raw.split(/\r?\n/).map((x) => x.replace(/^[\s\-•*\d.)]+/, "").trim()).filter(Boolean); if (list.length) setSubs((prev) => [...prev, ...list]); setSubDraft(""); };
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  const parsed = useMemo(() => parseQuickAdd(text, today), [text, today]);
  const catByTag = useMemo(() => new Map(categories.map((c) => [c.name.toLowerCase(), c.id])), [categories]);
  const effectiveCat = categoryId ?? parsed.tags.map((t) => catByTag.get(t)).find(Boolean);
  // распознанное из текста подставляется в контролы, пока их не тронули руками (производные значения, без эффектов)
  const [dueRaw, timeRaw, priorityRaw, rruleRaw] = [due, time, priority, rrule];
  const effDue = touched.due ? dueRaw : (parsed.due ?? dueRaw);
  const effTime = touched.due ? timeRaw : (parsed.time ?? timeRaw);
  const effPriority = touched.priority ? priorityRaw : (parsed.priority ?? priorityRaw);
  const effRrule = touched.rrule ? rruleRaw : (parsed.rrule ? (presetKey(parseRRule(parsed.rrule)) || "custom") : rruleRaw);
  const ruleObj = effRrule === "custom" ? parseRRule(parsed.rrule) : (RRULE_PRESETS.find((p) => p.key === effRrule)?.make(effDue) ?? null);
  const title = parsed.title;
  const periodError = periodStart && (!effDue ? "Выбери последний день периода." : periodStart > effDue ? "Конец периода должен быть в день начала или позже." : "");

  const submit = async () => {
    if (!title || periodError || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      await createTaskWithDetails({
        title, kind, color, colorMode, priority: effPriority, categoryId: effectiveCat, ...(defaultStatus ? { status: defaultStatus } : {}),
        tags: parsed.tags.filter(t => !catByTag.has(t)), periodStart: periodStart || undefined,
        due: effDue ? { date: effDue, time: effTime || undefined } : undefined,
        rrule: ruleObj ? formatRRule(ruleObj) : undefined, start: ruleObj ? (effDue ?? today) : undefined,
      }, {
        subtasks: [...subs, ...(subDraft.trim() ? [subDraft.trim()] : [])], dependencies: deps,
        urls: [...urls, ...(urlDraft.trim() ? [urlDraft.trim()] : [])], files,
      });
      toast({ title: kind === "goal" ? "Цель добавлена" : "Задача добавлена", body: title, tone: "ok" }, 2400);
      if (another) onNext(); else onClose();
    } catch {
      setError("Не удалось сохранить дело. Проверь свободное место и нажми «Добавить» ещё раз.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };
  const quick = (label: string, d: string | undefined) => <button key={label} type="button" onClick={() => { setDue(d); setTouched((t) => ({ ...t, due: true })); }} className={cx("rounded-pill px-2 py-0.5 text-[11px] font-medium", effDue === d && d ? "bg-accent text-accent-fg" : "bg-surface-2 text-text-muted hover:text-text")}>{label}</button>;
  const nextMonday = addISODays(mondayOf(today), 7);

  return (
    <div className="quick-overlay fixed inset-0 z-[var(--z-dialog)] flex items-center justify-center bg-bg-0/60 p-3 md:p-6" role="presentation" onClick={close}>
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} onKeyDown={(e) => {
      if (e.key === "Escape" && !e.defaultPrevented) close();
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); submit(); }
    }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-busy={busy} className="quick-form glass anim-drawer w-full max-w-2xl p-3 md:p-4" aria-label={kind === "goal" ? "Новая цель" : "Новая задача"}>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
      <legend className="font-display text-lg font-semibold">{kind === "goal" ? "Новая цель" : "Новая задача"}</legend>
      <div className="relative flex items-center gap-2">
        <input ref={ref} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Сдать лабу по АиСД · можно писать «в среду в 15:00 !A #учёба каждую неделю»" aria-label="Название"
          className="w-full rounded-md border border-border bg-surface-1 px-3 py-2.5 text-[15px] outline-none placeholder:text-text-subtle focus:border-accent" />
        <button type="button" onClick={onClose} aria-label="Закрыть" className="rounded-md p-1.5 text-text-muted hover:bg-surface-2 hover:text-text"><X className="size-4" /></button>
      </div>

      <div className="relative grid gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
        {/* Дедлайн: встроенный календарь + время */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="caps text-text-muted"><CalendarDays className="mr-1 inline size-3.5" aria-hidden />{periodStart ? "Конец периода" : "Дедлайн"}</span>
            <button type="button" onClick={() => setShowCal(!showCal)} className="text-[11px] text-text-subtle hover:text-text md:hidden">{showCal ? "свернуть" : "календарь"}</button>
          </div>
          <label className="flex items-center justify-between gap-2 text-xs text-text-muted">Начало периода
            <input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className="rounded-md border border-border bg-surface-1 px-2 py-1 text-text" />
          </label>
          {periodError && <p role="alert" className="text-xs text-danger-fg">{periodError}</p>}
          <div className="flex flex-wrap gap-1">{quick("Сегодня", today)}{quick("Завтра", addISODays(today, 1))}{quick("Пн", nextMonday)}{quick("Без даты", undefined)}</div>
          {showCal && <MiniCalendar value={effDue} today={today} compact onChange={(d) => { setDue(d); setTouched((t) => ({ ...t, due: true })); }} />}
          <div className="flex items-center gap-2 text-xs text-text-muted">
            {effDue ? <DeadlineBadge tone={deadlineTone(effDue, today)} label={`${deadlineLabel(effDue, today)} · ${fmtDay(effDue, "EEEEEE, d MMM")}`} /> : <span>без дедлайна</span>}
            <input type="time" value={effTime} onChange={(e) => { setTime(e.target.value); setDue(effDue); setTouched((t) => ({ ...t, due: true })); }} disabled={!effDue} aria-label="Время" className="ml-auto rounded-md border border-border bg-surface-1 px-2 py-1 text-xs tnum text-text outline-none focus:border-accent disabled:opacity-40" />
          </div>
        </div>

        {/* Свойства */}
        <div className="space-y-3">
          <div className="space-y-1">
            <span className="caps text-text-muted">Важность</span>
            <div role="radiogroup" aria-label="Приоритет" className="flex gap-1">
              {PRIORITIES.map((p) => <button key={p.l} type="button" role="radio" aria-checked={effPriority === p.v} data-on={effPriority === p.v} title={p.hint} onClick={() => { setPriority(p.v); setTouched((t) => ({ ...t, priority: true })); }} className={cx("min-w-9 rounded-md border border-border px-2 py-1 text-xs font-semibold text-text-muted hover:text-text", p.v === null ? "data-[on=true]:bg-surface-3 data-[on=true]:text-text" : p.cls)}>{p.l}</button>)}
              <span className="ml-1 self-center text-[11px] text-text-subtle">{PRIORITIES.find((p) => p.v === effPriority)?.hint}</span>
            </div>
          </div>
          <div className="space-y-1">
            <span className="caps text-text-muted"><Repeat className="mr-1 inline size-3.5" aria-hidden />Повтор</span>
            <div className="flex flex-wrap gap-1">
              {RRULE_PRESETS.map((p) => <button key={p.key || "none"} type="button" aria-pressed={effRrule === p.key} onClick={() => { setRrule(p.key); setTouched((t) => ({ ...t, rrule: true })); }} className={cx("rounded-pill px-2 py-0.5 text-[11px] font-medium", effRrule === p.key ? "bg-plasma-fg text-ink-on-fill" : "bg-surface-2 text-text-muted hover:text-text")}>{p.label}</button>)}
              {effRrule === "custom" && <span className="rounded-pill bg-plasma-bg px-2 py-0.5 text-[11px] font-medium text-plasma-fg">↻ {describeRRule(ruleObj)}</span>}
            </div>
            {ruleObj && <p className="text-[11px] text-text-subtle">Повтор {describeRRule(ruleObj)}, начиная с {fmtDay(effDue ?? today, "d MMM")}; следующее появится, когда закроешь текущее.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div role="radiogroup" aria-label="Вид" className="inline-flex rounded-pill border border-border bg-surface-2 p-0.5 text-xs">
              {(["task", "goal"] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={cx("rounded-pill px-3 py-1 font-medium", kind === k ? "bg-accent text-accent-fg" : "text-text-muted")}>{k === "task" ? "Задача" : "Цель"}</button>)}
            </div>
            <TaskColorPicker mode={colorMode} onModeChange={setColorMode} value={color} onChange={setColor} />
            <CategoryPicker categories={categories} value={effectiveCat} onChange={setCategoryId} />
          </div>
        </div>
      </div>

      <div className="relative space-y-1.5">
        <span className="caps text-text-muted"><ListTree className="mr-1 inline size-3.5" aria-hidden />Подзадачи{subs.length ? ` · ${subs.length}` : ""}</span>
        {subs.length > 0 && (
          <ol className="space-y-1 text-sm">
            {subs.map((st, i) => (
              <li key={`${i}-${st}`} className="flex items-center gap-2 rounded-md bg-surface-1 px-2.5 py-1">
                <span className="w-4 shrink-0 text-right text-[11px] tnum text-text-subtle">{i + 1}</span>
                <input defaultValue={st} aria-label={`Подзадача ${i + 1}`} onBlur={(e) => { const v = e.target.value.trim(); setSubs((prev) => prev.map((x, j) => (j === i ? (v || x) : x))); }} className="min-w-0 flex-1 bg-transparent outline-none" />
                <button type="button" onClick={() => setSubs((prev) => prev.filter((_, j) => j !== i))} aria-label={`Убрать подзадачу «${st}»`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button>
              </li>
            ))}
          </ol>
        )}
        <input value={subDraft} onChange={(e) => setSubDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (subDraft.trim()) addSubs(subDraft); else submit(); } }}
          onPaste={(e) => { const text = e.clipboardData.getData("text"); if (text.includes("\n")) { e.preventDefault(); addSubs((subDraft ? subDraft + "\n" : "") + text); } }}
          placeholder={subs.length ? "Ещё подзадача — Enter" : "Подзадача — Enter добавит, можно вставить список строками"} aria-label="Новая подзадача"
          className="w-full rounded-md border border-dashed border-border bg-surface-1 px-2.5 py-1.5 text-sm outline-none placeholder:text-text-subtle focus:border-accent" />
        {subs.length > 0 && <p className="text-[11px] text-text-subtle">Прогресс дела будет считаться по этим подзадачам: {subs.length} шт. Категория наследуется.</p>}
      </div>

      <div className="relative grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <span className="caps text-text-muted"><Waypoints className="mr-1 inline size-3.5" aria-hidden />Связи с целями и задачами{deps.length ? ` · ${deps.length}` : ""}</span>
          {deps.length > 0 && (
            <ul className="space-y-1 text-sm">
              {deps.map((d) => { const t = allTasks.find((x) => x.id === d.taskId); return (
                <li key={d.taskId} className="flex items-center gap-2 rounded-md bg-surface-1 px-2.5 py-1">
                  <span className={cx("shrink-0 rounded-sm px-1 text-[10px] font-semibold", d.kind === "after" ? "bg-nebula-bg text-nebula-fg" : "bg-plasma-bg text-plasma-fg")}>{d.kind === "after" ? "после" : "часть"}</span>
                  <span className="min-w-0 flex-1 truncate">{t?.kind === "goal" && <span className="mr-1 text-[10px] font-semibold text-plasma-fg">цель</span>}{t?.title ?? "…"}</span>
                  <button type="button" onClick={() => setDeps((prev) => prev.filter((x) => x.taskId !== d.taskId))} aria-label={`Убрать связь с «${t?.title ?? ""}»`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button>
                </li>
              ); })}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <div role="radiogroup" aria-label="Вид связи" className="inline-flex rounded-pill border border-border bg-surface-2 p-0.5 text-[11px]">
              <button type="button" role="radio" aria-checked={depKind === "part"} onClick={() => setDepKind("part")} className={cx("rounded-pill px-2.5 py-0.5 font-medium", depKind === "part" ? "bg-plasma-fg text-ink-on-fill" : "text-text-muted")}>● часть одного с…</button>
              <button type="button" role="radio" aria-checked={depKind === "after"} onClick={() => setDepKind("after")} className={cx("rounded-pill px-2.5 py-0.5 font-medium", depKind === "after" ? "bg-nebula-fg text-ink-on-fill" : "text-text-muted")}>→ это после…</button>
            </div>
          </div>
          <div className="relative">
            <label className="pane-search h-9"><Search className="size-4 shrink-0" aria-hidden /><input value={depQ} onChange={(e) => setDepQ(e.target.value)} placeholder="Найти цель или задачу" aria-label="Найти цель или задачу" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (depOptions[0]) { setDeps((prev) => [...prev, { taskId: depOptions[0].id, kind: depKind }]); setDepQ(""); } } }} /></label>
            {depOptions.length > 0 && (
              <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-48 overflow-y-auto rounded-md border border-border bg-surface-2 p-1 text-sm shadow-3">
                {depOptions.map((t) => <li key={t.id}><button style={taskBackground(t.color, t.colorMode)} type="button" onClick={() => { setDeps((prev) => [...prev, { taskId: t.id, kind: depKind }]); setDepQ(""); }} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-surface-3">{t.kind === "goal" && <span className="rounded-sm bg-plasma-bg px-1 text-[10px] font-semibold text-plasma-fg">цель</span>}<span className="min-w-0 flex-1 truncate"><TaskColorMark mode={t.colorMode} color={t.color} />{t.title}</span><span className="text-[11px] text-text-subtle">{t.status === "done" ? "готово" : t.status === "doing" ? "в работе" : ""}</span></button></li>)}
              </ul>
            )}
          </div>
        </div>
        <div className="space-y-1.5">
          <span className="caps text-text-muted"><Link2 className="mr-1 inline size-3.5" aria-hidden />Ссылки{urls.length ? ` · ${urls.length}` : ""}</span>
          {urls.length > 0 && (
            <ul className="space-y-1 text-sm">
              {urls.map((u, i) => <li key={`${i}-${u}`} className="flex items-center gap-2 rounded-md bg-surface-1 px-2.5 py-1"><Link2 className="size-3.5 shrink-0 text-text-muted" aria-hidden /><span className="min-w-0 flex-1 truncate">{u}</span><button type="button" onClick={() => setUrls((prev) => prev.filter((_, j) => j !== i))} aria-label={`Убрать ссылку ${u}`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button></li>)}
            </ul>
          )}
          <input value={urlDraft} onChange={(e) => setUrlDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }} onBlur={addUrl} placeholder="github.com/…, docs.google.com/… — Enter добавит" aria-label="Ссылка" inputMode="url"
            className="w-full rounded-md border border-dashed border-border bg-surface-1 px-2.5 py-1.5 text-sm outline-none placeholder:text-text-subtle focus:border-accent" />
          <p className="text-[11px] text-text-subtle">Без https:// тоже можно — добавится само; фавикон и имя сервиса появятся в карточке.</p>
        </div>
      </div>

      <div className="relative space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="caps mr-auto text-text-muted"><Paperclip className="mr-1 inline size-3.5" aria-hidden />Картинки и файлы{files.length ? ` · ${files.length}` : ""}</span>
          <Button type="button" size="sm" variant="ghost" onClick={() => imgInput.current?.click()}><ImagePlus className="size-4" /> Картинка</Button>
          {canReadClipboard() && <Button type="button" size="sm" variant="ghost" onClick={fromClipboard}><ClipboardPaste className="size-4" /> Из буфера</Button>}
          <input ref={imgInput} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-label="Выбрать картинки" onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.currentTarget.value = ""; }} />
        </div>
        {files.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label="Будут прикреплены">
            {files.map((f, i) => (
              <li key={`${i}-${f.name}`} className="relative">
                {isImageMime(f.type)
                  ? <BlobImg blob={f} alt={f.name} title={f.name} className="size-16 rounded-md border border-border object-cover" />
                  : <span className="flex h-16 w-28 flex-col justify-center rounded-md border border-border bg-surface-1 px-2 text-[11px]" title={f.name}><span className="truncate">{f.name}</span><span className="text-text-subtle tnum">{fmtSize(f.size)}</span></span>}
                <button type="button" onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))} aria-label={`Убрать ${f.name}`} className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-pill border border-border bg-surface-2 text-text-muted shadow-1 hover:text-danger-fg"><X className="size-3" /></button>
              </li>
            ))}
          </ul>
        ) : <p className="text-[11px] text-text-subtle">Вставь скриншот <kbd className="rounded-sm border border-border bg-surface-2 px-1 font-mono">Ctrl+V</kbd> прямо сюда — прикрепится к делу.</p>}
        {fileNote && <p role="alert" className="text-[11px] text-danger-fg">{fileNote}</p>}
      </div>

      <footer className="quick-footer">
        {error && <p role="alert" className="w-full text-danger-fg">{error}</p>}
        <label><input type="checkbox" checked={another} onChange={e => setAnother(e.target.checked)} />Создать ещё</label>
        <span className="flex shrink-0 gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>Отмена <span className="kbd">Esc</span></Button>
          <Button type="submit" variant="primary" size="sm" disabled={!title || !!periodError || busy}>{busy ? "Сохраняем…" : "Добавить"} <span className="kbd bg-accent-fg/10 text-accent-fg">↵</span></Button>
        </span>
      </footer>
      </fieldset>
    </form>
    </div>
  );
}
