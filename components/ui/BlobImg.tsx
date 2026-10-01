"use client";
import { useEffect, useRef, type ImgHTMLAttributes } from "react";

/** <img> из Blob в IndexedDB: object URL живёт ровно пока смонтирован элемент (src ставим в эффекте без setState — безопасно в StrictMode). */
export function BlobImg({ blob, alt, ...rest }: { blob: Blob; alt: string } & Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt">) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const url = URL.createObjectURL(blob);
    el.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} alt={alt} decoding="async" {...rest} />;
}
