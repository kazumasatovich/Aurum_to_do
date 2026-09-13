"use client";
import { useRef, useState, type DragEvent } from "react";
import { FileText, Image as ImageIcon, Link2, Paperclip, Trash2, Upload, X } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { addAttachments, addLink, removeAttachment, removeLink } from "@/lib/db/actions";
import { useAttachments } from "@/lib/db/hooks";
import type { Attachment, Task } from "@/lib/db/types";

const fmtSize = (n: number) => (n < 1024 ? `${n} Б` : n < 1024 ** 2 ? `${Math.round(n / 1024)} КБ` : `${(n / 1024 ** 2).toFixed(1)} МБ`);
const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

/** Открыть вложение: Blob из IndexedDB → object URL (ничего не покидает устройство). */
function openAttachment(a: Attachment) {
  const url = URL.createObjectURL(a.blob);
  const w = window.open(url, "_blank");
  if (!w) { const l = document.createElement("a"); l.href = url; l.download = a.name; l.click(); }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function useFileDrop(taskId: string) {
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onDragOver = (e: DragEvent) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); setOver(true); } };
  const onDragLeave = () => setOver(false);
  const onDrop = async (e: DragEvent) => {
    e.preventDefault(); setOver(false);
    if (!e.dataTransfer.files.length) return;
    const { tooBig } = await addAttachments(taskId, e.dataTransfer.files);
    setError(tooBig.length ? `Больше 25 МБ, пропущено: ${tooBig.join(", ")}` : null);
  };
  return { over, error, setError, handlers: { onDragOver, onDragLeave, onDrop } };
}

/** Вложения + ссылки задачи (панель задачи). Файлы — Blob в IndexedDB, лимит 25 МБ/файл. */
export function Attachments({ task }: { task: Task }) {
  const files = useAttachments(task.id);
  const input = useRef<HTMLInputElement>(null);
  const { over, error, setError, handlers } = useFileDrop(task.id);
  const [url, setUrl] = useState("");
  const pick = async (list: FileList | null) => { if (!list?.length) return; const { tooBig } = await addAttachments(task.id, list); setError(tooBig.length ? `Больше 25 МБ, пропущено: ${tooBig.join(", ")}` : null); if (input.current) input.current.value = ""; };
  return (
    <section className="relative space-y-2" aria-labelledby="att-h">
      <h3 id="att-h" className="font-display text-base font-semibold">Вложения и ссылки</h3>
      <div {...handlers} className={cx("flex items-center justify-center gap-2 rounded-md border border-dashed px-3 py-3 text-sm transition-colors", over ? "border-accent bg-accent-soft" : "border-border-strong text-text-muted")}>
        <Upload className="size-4" aria-hidden />
        <span>Перетащи файлы сюда или</span>
        <button type="button" onClick={() => input.current?.click()} className="font-medium text-accent-text underline-offset-2 hover:underline">выбери</button>
        <input ref={input} type="file" multiple className="sr-only" aria-label="Выбрать файлы" onChange={(e) => pick(e.target.files)} />
      </div>
      {error && <p className="flex items-center gap-2 rounded-md bg-danger-bg px-2.5 py-1.5 text-xs text-danger-fg">{error}<button onClick={() => setError(null)} aria-label="Скрыть" className="ml-auto"><X className="size-3.5" /></button></p>}
      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-md bg-surface-1 px-2.5 py-1.5 text-sm">
              {a.mime.startsWith("image/") ? <ImageIcon className="size-4 shrink-0 text-text-muted" aria-hidden /> : <FileText className="size-4 shrink-0 text-text-muted" aria-hidden />}
              <button type="button" onClick={() => openAttachment(a)} className="min-w-0 flex-1 truncate text-left hover:text-accent-text" title={a.name}>{a.name}</button>
              <span className="shrink-0 text-xs tnum text-text-subtle">{fmtSize(a.size)}</span>
              <button onClick={() => removeAttachment(a.id)} aria-label={`Удалить ${a.name}`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
      {task.links.length > 0 && (
        <ul className="space-y-1">
          {task.links.map((l) => (
            <li key={l.url} className="flex items-center gap-2 rounded-md bg-surface-1 px-2.5 py-1.5 text-sm">
              <Favicon url={l.url} />
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate hover:text-accent-text">{l.title ?? serviceName(l.url)}<span className="ml-1 text-xs text-text-subtle">{l.title ? host(l.url) : pathHint(l.url)}</span></a>
              <button onClick={() => removeLink(task.id, l.url)} aria-label="Удалить ссылку" className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); if (url.trim()) { addLink(task.id, url); setUrl(""); } }} className="flex gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Ссылка: github.com/…, docs.google.com/…" aria-label="Добавить ссылку" className="flex-1 rounded-md border border-border bg-surface-1 px-2.5 py-1.5 text-sm outline-none focus:border-accent" />
        <Button type="submit" size="sm" disabled={!url.trim()}><Link2 className="size-4" /></Button>
      </form>
    </section>
  );
}

const SERVICES: [RegExp, string][] = [[/github\.com/, "GitHub"], [/docs\.google\.com\/document/, "Google Docs"], [/docs\.google\.com\/spreadsheets/, "Google Таблицы"], [/docs\.google\.com\/presentation/, "Google Презентации"], [/drive\.google\.com/, "Google Диск"], [/youtube\.com|youtu\.be/, "YouTube"], [/figma\.com/, "Figma"], [/notion\.(so|site)/, "Notion"], [/t\.me|telegram/, "Telegram"], [/vk\.com/, "VK"], [/disk\.yandex/, "Яндекс Диск"], [/etu\.ru|leti/, "ЛЭТИ"], [/moodle/, "Moodle"], [/stepik/, "Stepik"], [/habr\.com/, "Хабр"], [/wikipedia\.org/, "Википедия"]];
/** Имя сервиса по домену — заголовок ссылки, пока пользователь не задал свой. */
export function serviceName(url: string) { const h = host(url); for (const [re, name] of SERVICES) if (re.test(url)) return name; return h; }
function pathHint(url: string) { try { const u = new URL(url); const p = decodeURIComponent(u.pathname).replace(/\/+$/, ""); return p.length > 1 ? p.slice(0, 40) : ""; } catch { return ""; } }
/** Фавикон через сервис DuckDuckGo (разрешён в CSP img-src); офлайн/ошибка → иконка ссылки. */
function Favicon({ url }: { url: string }) {
  const [broken, setBroken] = useState(false);
  const h = host(url);
  if (broken || !h) return <Link2 className="size-4 shrink-0 text-text-muted" aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`https://icons.duckduckgo.com/ip3/${h}.ico`} alt="" width={16} height={16} loading="lazy" onError={() => setBroken(true)} className="size-4 shrink-0 rounded-sm" />;
}

export function AttachmentBadge({ task, files }: { task: Task; files: number }) {
  if (!files && !task.links.length) return null;
  return (
    <span className="inline-flex items-center gap-1 text-text-subtle" aria-label={`${files} файлов, ${task.links.length} ссылок`}>
      {files > 0 && <><Paperclip className="size-3" aria-hidden />{files}</>}
      {task.links.length > 0 && <><Link2 className="size-3" aria-hidden />{task.links.length}</>}
    </span>
  );
}
