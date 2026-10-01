"use client";
import { useRef, useState, type DragEvent } from "react";
import { ClipboardPaste, FileText, ImagePlus, Link2, Paperclip, Trash2, Upload, X } from "lucide-react";
import { BlobImg } from "@/components/ui/BlobImg";
import { ImageViewer } from "@/components/tasks/ImageViewer";
import { removeAttachmentWithUndo } from "@/components/tasks/undo";
import { Button, cx } from "@/components/ui/primitives";
import { canReadClipboard, readClipboardImages, usePasteFiles } from "@/lib/attachments/clipboard";
import { fmtSize, isImageMime } from "@/lib/attachments/naming";
import { addAttachments, addLink, removeLink } from "@/lib/db/actions";
import { useAttachments } from "@/lib/db/hooks";
import type { Attachment, Task } from "@/lib/db/types";
import { toast } from "@/lib/reminders/toast";

const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

/** Открыть файл: Blob из IndexedDB → object URL (ничего не покидает устройство). */
function openAttachment(a: Attachment) {
  const url = URL.createObjectURL(a.blob);
  const w = window.open(url, "_blank");
  if (!w) { const l = document.createElement("a"); l.href = url; l.download = a.name; l.click(); }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Прикрепить файлы к задаче с понятным откликом: тост «прикреплено», ошибка про размер — рядом. */
export async function attachFiles(taskId: string, files: FileList | File[], how: "drop" | "paste" | "pick" = "pick") {
  const list = [...files]; if (!list.length) return { tooBig: [] as string[] };
  const { added, tooBig } = await addAttachments(taskId, list);
  if (added) {
    const imgs = list.filter((f) => isImageMime(f.type)).length;
    toast({ title: how === "paste" ? (imgs ? "Скриншот прикреплён" : "Файл прикреплён") : added === 1 ? "Прикреплено" : `Прикреплено: ${added}`, body: list.length === 1 ? list[0].name : undefined, tone: "ok" }, 4000);
  }
  return { tooBig };
}
const tooBigMsg = (names: string[]) => (names.length ? `Больше 25 МБ, пропущено: ${names.join(", ")}` : null);

export function useFileDrop(taskId: string) {
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onDragOver = (e: DragEvent) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); setOver(true); } };
  const onDragLeave = () => setOver(false);
  const onDrop = async (e: DragEvent) => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault(); setOver(false);
    const { tooBig } = await attachFiles(taskId, e.dataTransfer.files, "drop");
    setError(tooBigMsg(tooBig));
  };
  return { over, error, setError, handlers: { onDragOver, onDragLeave, onDrop } };
}

/** Вложения + ссылки задачи (панель задачи). Картинки — галереей с просмотром; Ctrl+V вставляет скриншот, пока панель открыта. */
export function Attachments({ task }: { task: Task }) {
  const all = useAttachments(task.id);
  const images = all.filter((a) => isImageMime(a.mime));
  const files = all.filter((a) => !isImageMime(a.mime));
  const imgInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const { over, error, setError, handlers } = useFileDrop(task.id);
  const [viewing, setViewing] = useState<number | null>(null);
  const [url, setUrl] = useState("");
  const pick = async (list: FileList | null, el: HTMLInputElement | null) => { if (!list?.length) return; const { tooBig } = await attachFiles(task.id, list, "pick"); setError(tooBigMsg(tooBig)); if (el) el.value = ""; };
  usePasteFiles(async (pasted) => { const { tooBig } = await attachFiles(task.id, pasted, "paste"); setError(tooBigMsg(tooBig)); });
  const fromClipboard = async () => { try { const got = await readClipboardImages(); const { tooBig } = await attachFiles(task.id, got, "paste"); setError(tooBigMsg(tooBig)); } catch (e) { setError((e as Error).message); } };

  return (
    <section {...handlers} className={cx("relative space-y-2 rounded-md transition-colors", over && "bg-accent-soft outline-2 outline-dashed outline-accent")} aria-labelledby={`att-h-${task.id}`}>
      <h3 id={`att-h-${task.id}`} className="font-display text-base font-semibold">Вложения{all.length ? <span className="ml-1.5 text-sm font-normal text-text-muted tnum">{all.length}</span> : null}</h3>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button size="sm" onClick={() => imgInput.current?.click()} title="Картинка с диска или из галереи телефона"><ImagePlus className="size-4" /> Картинка</Button>
        <Button size="sm" variant="ghost" onClick={() => fileInput.current?.click()} title="Любой файл до 25 МБ"><Paperclip className="size-4" /> Файл</Button>
        {canReadClipboard() && <Button size="sm" variant="ghost" onClick={fromClipboard} title="Вставить скриншот из буфера обмена"><ClipboardPaste className="size-4" /> Из буфера</Button>}
        <input ref={imgInput} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-label="Выбрать картинки" onChange={(e) => pick(e.target.files, e.currentTarget)} />
        <input ref={fileInput} type="file" multiple className="sr-only" tabIndex={-1} aria-label="Выбрать файлы" onChange={(e) => pick(e.target.files, e.currentTarget)} />
      </div>
      {error && <p role="alert" className="flex items-center gap-2 rounded-md bg-danger-bg px-2.5 py-1.5 text-xs text-danger-fg">{error}<button type="button" onClick={() => setError(null)} aria-label="Скрыть" className="ml-auto"><X className="size-3.5" /></button></p>}

      {images.length > 0 && (
        <ul className="grid grid-cols-3 gap-2" aria-label="Картинки">
          {images.map((a, i) => (
            <li key={a.id} className="group/img relative overflow-hidden rounded-md border border-border bg-surface-1">
              <button type="button" onClick={() => setViewing(i)} className="block aspect-[4/3] w-full" aria-label={`Открыть ${a.name}`} title={a.name}>
                <BlobImg blob={a.thumb ?? a.blob} alt="" loading="lazy" className="size-full object-cover" />
              </button>
              <button type="button" onClick={() => removeAttachmentWithUndo(a.id)} aria-label={`Удалить ${a.name}`} className="absolute right-1 top-1 grid size-7 place-items-center rounded-md bg-surface-2 text-text-muted opacity-0 shadow-1 hover:text-danger-fg focus-visible:opacity-100 group-hover/img:opacity-100 [@media(hover:none)]:opacity-100"><Trash2 className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <ul className="space-y-1" aria-label="Файлы">
          {files.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-md bg-surface-1 px-2.5 py-1.5 text-sm">
              <FileText className="size-4 shrink-0 text-text-muted" aria-hidden />
              <button type="button" onClick={() => openAttachment(a)} className="min-w-0 flex-1 truncate text-left hover:text-accent-text" title={a.name}>{a.name}</button>
              <span className="shrink-0 text-xs tnum text-text-subtle">{fmtSize(a.size)}</span>
              <button type="button" onClick={() => removeAttachmentWithUndo(a.id)} aria-label={`Удалить ${a.name}`} className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}

      {all.length === 0 && (
        <p className="flex items-center gap-2 rounded-md border border-dashed border-border-strong px-3 py-3 text-xs text-text-muted"><Upload className="size-4 shrink-0" aria-hidden />Перетащи файл или картинку сюда, или вставь скриншот — <kbd className="rounded-sm border border-border bg-surface-2 px-1 font-mono text-[11px]">Ctrl+V</kbd>, пока задача открыта.</p>
      )}

      {task.links.length > 0 && (
        <ul className="space-y-1" aria-label="Ссылки">
          {task.links.map((l) => (
            <li key={l.url} className="flex items-center gap-2 rounded-md bg-surface-1 px-2.5 py-1.5 text-sm">
              <Favicon url={l.url} />
              <a href={l.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate hover:text-accent-text">{l.title ?? serviceName(l.url)}<span className="ml-1 text-xs text-text-subtle">{l.title ? host(l.url) : pathHint(l.url)}</span></a>
              <button type="button" onClick={() => removeLink(task.id, l.url)} aria-label="Удалить ссылку" className="text-text-subtle hover:text-danger-fg"><Trash2 className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); if (url.trim()) { addLink(task.id, url); setUrl(""); } }} className="flex gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Ссылка: github.com/…, docs.google.com/…" aria-label="Добавить ссылку" className="min-w-0 flex-1 rounded-md border border-border bg-surface-1 px-2.5 py-1.5 text-sm outline-none focus:border-accent" />
        <Button type="submit" size="sm" disabled={!url.trim()} aria-label="Добавить ссылку"><Link2 className="size-4" /></Button>
      </form>
      {viewing !== null && images.length > 0 && <ImageViewer images={images} index={Math.min(viewing, images.length - 1)} onIndex={setViewing} onClose={() => setViewing(null)} onDelete={(a) => { removeAttachmentWithUndo(a.id); if (images.length <= 1) setViewing(null); }} />}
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
    <span className="inline-flex items-center gap-1 text-text-subtle" aria-label={`${files} вложений, ${task.links.length} ссылок`}>
      {files > 0 && <><Paperclip className="size-3" aria-hidden />{files}</>}
      {task.links.length > 0 && <><Link2 className="size-3" aria-hidden />{task.links.length}</>}
    </span>
  );
}
