// Имена вложений: скриншот из буфера приходит как «image.png» — даём ему человеческое имя с датой и временем.
const GENERIC = /^(image|blob|untitled|clipboard)(\.\w+)?$/i;
const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/bmp": "bmp", "image/svg+xml": "svg", "image/avif": "avif", "image/heic": "heic" };

export const isImageMime = (mime: string) => mime.startsWith("image/");
export const extFor = (mime: string) => EXT[mime] ?? (mime.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "bin");

const pad = (n: number) => String(n).padStart(2, "0");

/** «image.png» → «Скриншот 2026-10-01 14.32.05.png»; осмысленное имя файла не трогаем. */
export function pastedName(file: { name?: string; type: string }, at: Date): string {
  const name = (file.name ?? "").trim();
  if (name && !GENERIC.test(name)) return name;
  const stamp = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ${pad(at.getHours())}.${pad(at.getMinutes())}.${pad(at.getSeconds())}`;
  return `${isImageMime(file.type) ? "Скриншот" : "Вставка"} ${stamp}.${extFor(file.type)}`;
}

/** Размер по-человечески. */
export const fmtSize = (n: number) => (n < 1024 ? `${n} Б` : n < 1024 ** 2 ? `${Math.round(n / 1024)} КБ` : `${(n / 1024 ** 2).toFixed(1)} МБ`);
