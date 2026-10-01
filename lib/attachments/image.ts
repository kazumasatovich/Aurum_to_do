"use client";
// Превью картинок: уменьшенная копия (WebP, ≤ 480 px по длинной стороне) хранится рядом с оригиналом —
// доска и галерея грузят её, а не многомегабайтный скриншот. Ошибка декодирования (SVG, HEIC) — просто без превью.
const THUMB_MAX = 480;

export async function makeThumb(file: Blob): Promise<{ thumb?: Blob; width?: number; height?: number }> {
  if (typeof createImageBitmap === "undefined") return {};
  try {
    const bmp = await createImageBitmap(file);
    const { width, height } = bmp;
    const scale = Math.min(1, THUMB_MAX / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
    let thumb: Blob | null = null;
    if (typeof OffscreenCanvas !== "undefined") {
      const c = new OffscreenCanvas(w, h);
      c.getContext("2d")?.drawImage(bmp, 0, 0, w, h);
      thumb = await c.convertToBlob({ type: "image/webp", quality: 0.82 });
    } else {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      c.getContext("2d")?.drawImage(bmp, 0, 0, w, h);
      thumb = await new Promise<Blob | null>((res) => c.toBlob(res, "image/webp", 0.82));
    }
    bmp.close();
    return { thumb: thumb ?? undefined, width, height };
  } catch {
    return {};
  }
}
