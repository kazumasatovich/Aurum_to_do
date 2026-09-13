"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Ruler, Trash2 } from "lucide-react";
import { Button, cx } from "@/components/ui/primitives";
import { addAttachments, removeAttachment } from "@/lib/db/actions";
import { useAttachments } from "@/lib/db/hooks";
import type { Measurement } from "@/lib/db/types";
import { fmtDay, todayISO } from "@/lib/domain/dates";
import { putMeasurement, useMeasurements } from "@/lib/training/store";

const FIELDS: { key: keyof Omit<Measurement, "date">; label: string; unit: string }[] = [
  { key: "chest", label: "Грудь", unit: "см" }, { key: "waist", label: "Талия", unit: "см" }, { key: "arm", label: "Бицепс", unit: "см" },
  { key: "thigh", label: "Бедро", unit: "см" }, { key: "hips", label: "Ягодицы", unit: "см" }, { key: "bodyFat", label: "Жир", unit: "%" },
];
export const PHOTO_OWNER = "training:photos"; // вложения фото прогресса живут в таблице attachments под этим «владельцем»

/** Замеры сантиметром (раз в 2 недели, утром) и фото прогресса — те же условия, тот же ракурс. */
export function Body() {
  const rows = useMeasurements();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [date, setDate] = useState(todayISO());
  const last = rows[rows.length - 1];
  const prev = rows[rows.length - 2];
  const save = async () => {
    const m: Measurement = { date, chest: null, waist: null, arm: null, thigh: null, hips: null, bodyFat: null };
    let any = false;
    for (const f of FIELDS) { const v = parseFloat((draft[f.key] ?? "").replace(",", ".")); if (Number.isFinite(v) && v > 0) { m[f.key] = v; any = true; } }
    if (!any) return;
    await putMeasurement({ ...(rows.find((r) => r.date === date) ?? {}), ...m });
    setDraft({});
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="surface space-y-3 p-4" aria-labelledby="meas-h">
        <h2 id="meas-h" className="font-display text-base font-semibold"><Ruler className="mr-1.5 inline size-4" aria-hidden />Замеры</h2>
        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <label className="flex flex-col gap-1 text-xs text-text-muted">Дата<input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm tnum text-text outline-none focus:border-accent" /></label>
            {FIELDS.map((f) => <label key={f.key} className="flex flex-col gap-1 text-xs text-text-muted">{f.label}, {f.unit}<input inputMode="decimal" value={draft[f.key] ?? ""} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} placeholder={last?.[f.key] != null ? String(last[f.key]) : "—"} className="w-20 rounded-md border border-border bg-surface-1 px-2 py-1.5 text-sm tnum text-text outline-none focus:border-accent" /></label>)}
          </div>
          <Button type="submit" size="sm" variant="primary" disabled={!Object.values(draft).some((v) => v.trim())}>Записать</Button>
        </form>
        {rows.length === 0 ? <p className="text-xs text-text-subtle">Меряй раз в две недели, утром до еды, в одних и тех же точках. Талия растёт быстрее груди — сигнал урезать профицит.</p> : (
          <div className="overflow-x-auto" tabIndex={0} aria-label="Таблица замеров (прокручивается)">
            <table className="w-full min-w-[520px] text-sm">
              <thead><tr className="text-left text-xs text-text-muted"><th className="py-1 pr-2 font-medium">Дата</th>{FIELDS.map((f) => <th key={f.key} className="py-1 pr-2 text-right font-medium">{f.label}</th>)}</tr></thead>
              <tbody>
                {[...rows].reverse().slice(0, 8).map((r, i, arr) => { const p = arr[i + 1]; return (
                  <tr key={r.date} className="border-t border-border"><td className="py-1 pr-2 text-text-muted">{fmtDay(r.date, "d MMM yy")}</td>
                    {FIELDS.map((f) => { const v = r[f.key]; const d = v != null && p?.[f.key] != null ? v - p[f.key]! : null; return <td key={f.key} className="py-1 pr-2 text-right tnum">{v ?? "—"}{d !== null && d !== 0 && <span className={cx("ml-1 text-[11px]", (f.key === "waist" || f.key === "bodyFat") === d > 0 ? "text-caution-fg" : "text-ok-fg")}>{d > 0 ? "+" : ""}{Math.round(d * 10) / 10}</span>}</td>; })}
                  </tr>
                ); })}
              </tbody>
            </table>
            {last && prev && <p className="mt-1 text-[11px] text-text-subtle">Последнее изменение — относительно предыдущего замера ({fmtDay(prev.date, "d MMM")}).</p>}
          </div>
        )}
      </section>
      <Photos />
    </div>
  );
}

function Photos() {
  const photos = useAttachments(PHOTO_OWNER);
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const sorted = useMemo(() => [...photos].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [photos]);
  const urls = useMemo(() => new Map(sorted.map((p) => [p.id, URL.createObjectURL(p.blob)])), [sorted]);
  useEffect(() => () => { for (const u of urls.values()) URL.revokeObjectURL(u); }, [urls]);
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    const imgs = [...files].filter((f) => f.type.startsWith("image/"));
    const r = await addAttachments(PHOTO_OWNER, imgs);
    setMsg(r.tooBig.length ? `Слишком большие: ${r.tooBig.join(", ")}` : `Добавлено ${r.added}`);
  };
  return (
    <section className="surface space-y-3 p-4" aria-labelledby="photos-h">
      <div className="flex items-center justify-between gap-2">
        <h2 id="photos-h" className="font-display text-base font-semibold"><Camera className="mr-1.5 inline size-4" aria-hidden />Фото прогресса</h2>
        <Button size="sm" onClick={() => input.current?.click()}>Добавить фото</Button>
        <input ref={input} type="file" accept="image/*" multiple capture="environment" className="sr-only" aria-label="Фото прогресса" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </div>
      <p className="text-xs text-text-subtle">Одно место, один свет, одна поза — раз в 2–4 недели. Фото хранятся только на этом устройстве (IndexedDB) и попадают в резервную копию.</p>
      {msg && <p className="text-xs text-text-muted">{msg}</p>}
      {sorted.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {sorted.map((p) => (
            <li key={p.id} className="group relative aspect-[3/4] overflow-hidden rounded-md bg-surface-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls.get(p.id)} alt={`Фото прогресса ${fmtDay(p.createdAt.slice(0, 10), "d MMM yyyy")}`} className="size-full object-cover" loading="lazy" />
              <span className="absolute inset-x-0 bottom-0 bg-bg-0/70 px-1.5 py-0.5 text-[11px] text-text">{fmtDay(p.createdAt.slice(0, 10), "d MMM yy")}</span>
              <button type="button" onClick={() => confirm("Удалить фото?") && removeAttachment(p.id)} aria-label={`Удалить фото от ${fmtDay(p.createdAt.slice(0, 10), "d MMM yyyy")}`} className="absolute right-1 top-1 rounded-md bg-bg-0/70 p-1 text-text opacity-0 focus:opacity-100 group-hover:opacity-100"><Trash2 className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
