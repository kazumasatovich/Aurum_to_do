"use client";
import { useRef, useState } from "react";
import { FileText, KeyRound, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { putSetting } from "@/lib/db/actions";
import { useSetting } from "@/lib/db/hooks";
import { MENTOR_KEY, MENTOR_KNOWLEDGE, type MentorStatus } from "@/lib/mentor/client";
import { KNOWLEDGE } from "@/lib/mentor/prompt";
import { PLATFORM_LABEL } from "@/lib/native";

/** Панель «Ключ и знания». Веб с ключом на сервере — только статус файлов из claude/. Нативная сборка (или сервер без ключа) — ключ и .md-файлы хранятся в IndexedDB этого устройства. */
export function MentorSetup({ status, onChange }: { status: MentorStatus | null; onChange: () => void }) {
  const knowledge = useSetting<Record<string, string>>(MENTOR_KNOWLEDGE, {});
  const [key, setKey] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  if (!status) return <div className="px-3 py-2 text-xs text-text-muted">…</div>;

  if (status.transport === "server") {
    return (
      <div className="px-3 py-1 text-xs text-text-muted">
        {!status.configured && <p className="mb-1 text-danger-fg">Добавь <code>ANTHROPIC_API_KEY</code> в <code>.env.local</code> и перезапусти <code>npm run dev</code> — или вставь ключ ниже, тогда запросы пойдут прямо с этого устройства.</p>}
        {status.missing.length > 0 && <p>Нет файлов: {status.missing.join(", ")} — положи их в <code>claude/</code> (см. <code>claude/README.md</code>).</p>}
        {status.missing.length === 0 && status.configured && <p className="text-ok-fg">Все файлы знаний на месте.</p>}
        {!status.configured && <KeyForm value={key} onValue={setKey} onSave={async () => { await putSetting(MENTOR_KEY, key.trim()); setKey(""); onChange(); }} />}
      </div>
    );
  }

  const saveKey = async () => { const v = key.trim(); if (!v) return; await putSetting(MENTOR_KEY, v); setKey(""); setNote("Ключ сохранён на этом устройстве."); onChange(); };
  const clearKey = async () => { await putSetting(MENTOR_KEY, ""); setNote("Ключ удалён."); onChange(); };
  const addFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    const next = { ...knowledge }; let n = 0;
    for (const f of Array.from(list)) { if (!/\.(md|txt|markdown)$/i.test(f.name)) continue; next[f.name.toLowerCase()] = await f.text(); n++; }
    await putSetting(MENTOR_KNOWLEDGE, next);
    setNote(n ? `Добавлено файлов: ${n}.` : "Нужны файлы .md — например roadmap.md, track-state.md.");
    if (fileRef.current) fileRef.current.value = "";
    onChange();
  };
  const removeFile = async (name: string) => { const next = { ...knowledge }; delete next[name]; await putSetting(MENTOR_KNOWLEDGE, next); onChange(); };
  const names = Object.keys(knowledge);

  return (
    <div className="space-y-3 px-3 py-2 text-xs text-text-muted">
      <p>Сборка для {PLATFORM_LABEL[status.platform]}: ключ и файлы знаний хранятся только в базе этого устройства и уходят напрямую в api.anthropic.com.</p>
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 font-medium text-text"><KeyRound className="size-3.5" aria-hidden /> Ключ API {status.configured ? <span className="rounded-sm bg-ok-bg px-1.5 text-[10px] text-ok-fg">есть {status.keyHint}</span> : <span className="rounded-sm bg-danger-bg px-1.5 text-[10px] text-danger-fg">нет</span>}</div>
        <KeyForm value={key} onValue={setKey} onSave={saveKey} />
        {status.configured && <button type="button" onClick={clearKey} className="text-text-subtle underline-offset-2 hover:underline">Удалить ключ</button>}
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 font-medium text-text"><FileText className="size-3.5" aria-hidden /> Файлы знаний <span className="text-text-subtle">{status.present.length}/{KNOWLEDGE.length}</span></div>
        <ul className="space-y-0.5">
          {KNOWLEDGE.map((k) => { const has = k.file in knowledge; return <li key={k.file} className="flex items-center gap-2"><span className={has ? "text-ok-fg" : "text-text-subtle"}>{has ? "✓" : "–"}</span><code className={has ? "whitespace-nowrap" : "whitespace-nowrap text-text-subtle"}>{k.file}</code><span className="truncate text-text-subtle">{k.title}</span>{has && <button type="button" onClick={() => removeFile(k.file)} className="ml-auto text-text-subtle hover:text-danger-fg" aria-label={`Убрать ${k.file}`}><Trash2 className="size-3" /></button>}</li>; })}
          {names.filter((n) => !KNOWLEDGE.some((k) => k.file === n)).map((n) => <li key={n} className="flex items-center gap-2"><span className="text-ok-fg">✓</span><code>{n}</code><button type="button" onClick={() => removeFile(n)} className="ml-auto text-text-subtle hover:text-danger-fg" aria-label={`Убрать ${n}`}><Trash2 className="size-3" /></button></li>)}
        </ul>
        <input ref={fileRef} type="file" accept=".md,.txt,.markdown,text/markdown,text/plain" multiple className="sr-only" id="mentor-files" onChange={(e) => addFiles(e.target.files)} />
        <Button size="sm" onClick={() => fileRef.current?.click()}><Upload className="size-3.5" /> Добавить .md</Button>
        <p className="text-text-subtle">Возьми их из <code>MyPyStudyPlatform/claude/</code>: mentor.md, roadmap.md, track-state.md и остальные.</p>
      </div>
      {note && <p role="status" className="text-text">{note}</p>}
    </div>
  );
}

function KeyForm({ value, onValue, onSave }: { value: string; onValue: (v: string) => void; onSave: () => void }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(); }} className="flex gap-1.5">
      <input type="password" value={value} onChange={(e) => onValue(e.target.value)} placeholder="sk-ant-…" aria-label="Ключ API Anthropic" autoComplete="off" spellCheck={false} className="min-w-0 flex-1 rounded-md border border-border bg-surface-1 px-2 py-1 text-xs text-text outline-none placeholder:text-text-subtle focus:border-accent" />
      <Button size="sm" type="submit" disabled={!value.trim()}>Сохранить</Button>
    </form>
  );
}
