"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, Check, ChevronRight, Loader2, RefreshCw, Send, Sparkles, Trash2 } from "lucide-react";
import { Hero } from "@/components/shell/Hero";
import { PaneHeader, Row, TwoPane } from "@/components/shell/TwoPane";
import { IconAvatar } from "@/components/ui/Avatar";
import { Orbital } from "@/components/three/Orbital";
import { Button, cx } from "@/components/ui/primitives";
import { createTask, linkTasks, putSetting, setTaskFocus, updateTask } from "@/lib/db/actions";
import { useCategories, useDbReady, useSetting, useTasks } from "@/lib/db/hooks";
import { fmtDay, todayISO } from "@/lib/domain/dates";
import { PROPOSAL_LABEL, type MentorTurn, type Proposal } from "@/lib/mentor/proposals";
import { buildSnapshot } from "@/lib/mentor/snapshot";

const THREAD_KEY = "mentor.thread";
const QUICK: { label: string; hint: string; prompt: string }[] = [
  { label: "Разбери мою неделю", hint: "пары, окна, дедлайны — что куда", prompt: "Разбери мою неделю: где я перегружен, где есть окна, что стоит поставить в календарь и на какие дни. Предложи конкретные даты." },
  { label: "Приоритеты по Эйзенхауэру", hint: "A/B/C/D для каждого открытого дела", prompt: "Оцени каждое открытое дело по матрице Эйзенхауэра и выставь приоритеты. Скажи, что из C и D можно отложить или убрать." },
  { label: "Что отложить, что закрыть", hint: "разгрузить бэклог", prompt: "У меня много всего. Что отложить, что закрыть как неактуальное, что разбить на подзадачи? Оставь мне не больше 3 дел в фокусе." },
  { label: "Сверь с roadmap", hint: "трек, тикет, долги", prompt: "Сверь мои текущие дела с roadmap и track-state: что из плана не отражено в задачах, что пора вернуть в трек, что можно снять." },
  { label: "Совет на сегодня", hint: "с чего начать прямо сейчас", prompt: "С чего мне начать прямо сейчас и в какое окно? Одна главная задача на сегодня и почему именно она." },
];

export function MentorView() {
  const ready = useDbReady();
  const today = todayISO();
  const tasks = useTasks();
  const categories = useCategories();
  const thread = useSetting<MentorTurn[]>(THREAD_KEY, []);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ configured: boolean; model: string; missing: string[] } | null>(null);
  const [applied, setApplied] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const byId = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  useEffect(() => { fetch("/api/mentor").then((r) => r.json()).then(setStatus).catch(() => setStatus({ configured: false, model: "", missing: [] })); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [thread.length, busy]);

  const send = async (text: string) => {
    const q = text.trim(); if (!q || busy) return;
    setInput(""); setError(null); setBusy(true);
    const next: MentorTurn[] = [...thread, { role: "user", text: q, at: new Date().toISOString() }];
    await putSetting(THREAD_KEY, next);
    try {
      const snapshot = await buildSnapshot();
      const res = await fetch("/api/mentor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: next.map((m) => ({ role: m.role, content: m.text })), snapshot }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? `Ошибка ${res.status}`); await putSetting(THREAD_KEY, thread); setInput(q); return; }
      await putSetting(THREAD_KEY, [...next, { role: "assistant", text: data.text || "(пусто)", proposals: data.proposals ?? [], at: new Date().toISOString() }]);
    } catch (e) { setError(String((e as Error).message)); await putSetting(THREAD_KEY, thread); setInput(q); }
    finally { setBusy(false); }
  };

  const apply = async (p: Proposal, key: string) => {
    const t = "taskId" in p ? byId.get(p.taskId) : undefined;
    if (p.kind === "add") {
      const cat = p.category ? categories.find((c) => c.name.toLowerCase() === p.category!.toLowerCase()) : undefined;
      const parent = await createTask({ title: p.title, kind: p.goal ? "goal" : "task", priority: p.priority ?? null, categoryId: cat?.id, due: p.due ? { date: p.due } : undefined, notes: `Ментор: ${p.why}` });
      for (const [i, s] of (p.subtasks ?? []).entries()) await createTask({ title: s, parentId: parent.id, categoryId: cat?.id, order: i });
    } else if (!t) { setError("Дело не найдено — возможно, уже удалено."); return; }
    else if (p.kind === "reschedule") await updateTask(t.id, { due: { ...(t.due ?? {}), date: p.due } });
    else if (p.kind === "priority") await updateTask(t.id, { priority: p.priority });
    else if (p.kind === "defer") await updateTask(t.id, { status: "deferred", focus: false });
    else if (p.kind === "focus") { if (t.status !== "doing") await updateTask(t.id, { status: "doing" }); const ok = await setTaskFocus(t.id, true); if (!ok) { setError("Фокус уже занят тремя делами — сними звезду с другого."); return; } }
    else if (p.kind === "done") await updateTask(t.id, { status: "done", completedAt: new Date().toISOString(), focus: false });
    else if (p.kind === "link") { if (!byId.get(p.otherId)) { setError("Второе дело не найдено."); return; } await linkTasks(t.id, p.otherId, p.linkKind); }
    else if (p.kind === "split") { for (const [i, s] of p.subtasks.entries()) await createTask({ title: s, parentId: t.id, categoryId: t.categoryId, order: i }); }
    setApplied((a) => ({ ...a, [key]: true }));
  };

  const list = (
    <>
      <PaneHeader title="Ментор" subtitle={status ? (status.configured ? `Claude · ${status.model}` : "нет ключа API") : "…"} actions={thread.length ? <Button size="sm" variant="ghost" onClick={() => confirm("Начать новый разговор? История сотрётся.") && putSetting(THREAD_KEY, [])} aria-label="Новый разговор"><Trash2 className="size-4" /></Button> : undefined} />
      <div className="list-scroll">
        <div className="row-sep">Быстрые вопросы</div>
        {QUICK.map((q) => <Row key={q.label} onClick={() => send(q.prompt)} avatar={<IconAvatar icon={Sparkles} tone="plasma" />} title={q.label} preview={q.hint} />)}
        <div className="row-sep">Знания</div>
        <div className="px-3 py-1 text-xs text-text-muted">
          {status?.configured === false && <p className="mb-1 text-danger-fg">Добавь <code>ANTHROPIC_API_KEY</code> в <code>.env.local</code> и перезапусти <code>npm run dev</code>.</p>}
          {status && status.missing.length > 0 && <p>Нет файлов: {status.missing.join(", ")} — положи их в <code>claude/</code> (см. <code>claude/README.md</code>).</p>}
          {status && status.missing.length === 0 && status.configured && <p className="text-ok-fg">Все файлы знаний на месте.</p>}
        </div>
      </div>
    </>
  );

  return (
    <TwoPane list={list} showDetail>
      <div className="flex h-full min-h-[70dvh] flex-col gap-4">
        <Hero art={<Orbital size={120} className="hidden sm:block" />}>
          <h1 className="font-display text-2xl font-bold md:text-3xl"><Bot className="mr-2 inline size-6 text-plasma-fg" aria-hidden />Ментор</h1>
          <p className="text-sm text-text-muted">Видит твои дела, пары, окна, привычки, фокус, рефлексию, финансы и тренировки — и метод из <code>claude/</code>. Предлагает изменения планов; применяешь ты.</p>
        </Hero>

        <div className="flex-1 space-y-3">
          {!ready ? <div className="h-40 animate-pulse rounded-lg bg-surface-2" /> : thread.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border-strong px-6 py-10 text-center text-sm text-text-muted">Выбери быстрый вопрос слева или напиши свой. Ментор ответит по снимку твоего планера на {fmtDay(today, "d MMMM")}.</div>
          ) : thread.map((m, i) => (
            <div key={i} className={cx("max-w-3xl", m.role === "user" ? "ml-auto" : "")}>
              <div className={cx("rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap", m.role === "user" ? "bg-accent text-accent-fg" : "surface")}>{m.text}</div>
              {m.proposals && m.proposals.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {m.proposals.map((p, j) => { const key = `${i}:${j}`; const t = "taskId" in p ? byId.get(p.taskId) : undefined; const other = p.kind === "link" ? byId.get(p.otherId) : undefined; const done = applied[key]; return (
                    <li key={key} className={cx("flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-sm", done ? "border-ok-fg/40 bg-ok-bg/40" : "border-border bg-surface-1")}>
                      <span className={cx("shrink-0 rounded-sm px-1.5 text-[10px] font-semibold", p.kind === "add" ? "bg-plasma-bg text-plasma-fg" : p.kind === "defer" || p.kind === "done" ? "bg-surface-3 text-text-muted" : "bg-nebula-bg text-nebula-fg")}>{PROPOSAL_LABEL[p.kind]}</span>
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{p.kind === "add" ? `${p.goal ? "Цель" : "Задача"} «${p.title}»${p.due ? ` · до ${fmtDay(p.due, "d MMM")}` : ""}${p.priority ? ` · ${p.priority}` : ""}` : p.kind === "reschedule" ? `«${t?.title ?? p.taskId}» → ${fmtDay(p.due, "d MMM")}` : p.kind === "priority" ? `«${t?.title ?? p.taskId}» → приоритет ${p.priority}` : p.kind === "link" ? `«${t?.title ?? p.taskId}» ${p.linkKind === "after" ? "после" : "часть одного с"} «${other?.title ?? p.otherId}»` : p.kind === "split" ? `«${t?.title ?? p.taskId}» → ${p.subtasks.length} подзадач` : `«${t?.title ?? p.taskId}»`}</span>
                        <span className="block text-xs text-text-muted">{p.why}{p.kind === "add" && p.subtasks?.length ? ` · подзадачи: ${p.subtasks.join("; ")}` : ""}</span>
                      </span>
                      {done ? <span className="inline-flex items-center gap-1 text-xs text-ok-fg"><Check className="size-3.5" /> применено</span> : <Button size="sm" onClick={() => apply(p, key)}>Применить <ChevronRight className="size-3.5" /></Button>}
                    </li>
                  ); })}
                  {m.proposals.some((_, j) => !applied[`${i}:${j}`]) && <li><Button size="sm" variant="ghost" onClick={async () => { for (const [j, p] of m.proposals!.entries()) if (!applied[`${i}:${j}`]) await apply(p, `${i}:${j}`); }}>Применить все</Button></li>}
                </ul>
              )}
            </div>
          ))}
          {busy && <div className="surface inline-flex items-center gap-2 px-4 py-3 text-sm text-text-muted"><Loader2 className="size-4 animate-spin" /> Ментор читает снимок и думает…</div>}
          {error && <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-sm text-danger-fg">{error}</p>}
          <div ref={endRef} />
        </div>

        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="glass sticky bottom-0 flex items-end gap-2 p-2">
          <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }} rows={2} placeholder="Спроси ментора… Enter — отправить, Shift+Enter — новая строка" aria-label="Сообщение ментору" disabled={busy || status?.configured === false} className="relative min-h-11 flex-1 resize-y rounded-md border border-border bg-surface-1 px-3 py-2 text-sm outline-none placeholder:text-text-subtle focus:border-accent disabled:opacity-60" />
          <Button type="submit" variant="primary" disabled={busy || !input.trim() || status?.configured === false} aria-label="Отправить">{busy ? <RefreshCw className="size-4 animate-spin" /> : <Send className="size-4" />}</Button>
        </form>
      </div>
    </TwoPane>
  );
}
