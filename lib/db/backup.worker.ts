import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { z } from "zod";
import { db } from "./index";
import type { Attachment } from "./types";
import { MENTOR_KEY } from "@/lib/mentor/settings";

const tables = db.tables.filter((t) => t.name !== "attachments" && t.name !== "outbox");
type Row = Record<string, unknown>;
type Rows = Record<string, Row[]>;
type Snapshot = { data: Rows; attachments?: Attachment[] };
let pending: Snapshot | undefined;

const attachmentInfo = z.object({
  id: z.string(), taskId: z.string(), name: z.string(), createdAt: z.string(),
  mime: z.string(), size: z.number().int().nonnegative(),
  width: z.number().optional(), height: z.number().optional(),
  hash: z.string(), thumbHash: z.string().optional(), thumbType: z.string().optional(),
});
const manifest = z.object({
  version: z.number(), data: z.record(z.string(), z.unknown()),
  attachments: z.array(attachmentInfo).optional(),
});

async function hash(bytes: Uint8Array<ArrayBuffer>) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function createArchive() {
  const data: Rows = {};
  const attachments = await db.transaction("r", [...tables, db.attachments], async () => {
    for (const t of tables) data[t.name] = await t.toArray();
    data.settings = data.settings.filter((row) => row.key !== MENTOR_KEY);
    return db.attachments.toArray();
  });
  const files: Record<string, Uint8Array> = {};
  const metadata = [];
  for (const [i, { blob, thumb, ...info }] of attachments.entries()) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    files[`files/${i}`] = bytes;
    const preview = thumb && new Uint8Array(await thumb.arrayBuffer());
    if (preview) files[`previews/${i}`] = preview;
    metadata.push({ ...info, hash: await hash(bytes), thumbType: thumb?.type, thumbHash: preview && await hash(preview) });
  }
  files["aurum.json"] = strToU8(JSON.stringify({ version: 3, exportedAt: new Date().toISOString(), data, attachments: metadata }));
  const archive = zipSync(files, { level: 0 });
  return new Blob([archive as BlobPart], { type: "application/zip" });
}

async function readBackup(file: Blob): Promise<Snapshot> {
  const signature = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const zipped = signature[0] === 80 && signature[1] === 75;
  const files = zipped ? unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (entry) => entry.name === "aurum.json" || /^(files|previews)\/\d+$/.test(entry.name),
  }) : undefined;
  if (files && !files["aurum.json"]) throw new Error("В архиве отсутствует aurum.json.");
  const parsed = manifest.safeParse(JSON.parse(files ? strFromU8(files["aurum.json"]) : await file.text()));
  if (!parsed.success) throw new Error("Неверная структура резервной копии.");
  const backup = parsed.data;
  if (files ? backup.version !== 3 : ![1, 2].includes(backup.version)) throw new Error("Версия копии не поддерживается.");

  const data: Rows = {};
  for (const t of tables) {
    const rows = backup.data[t.name];
    if (!files && rows === undefined) continue; // Старые JSON не содержали всех таблиц.
    const pk = t.schema.primKey.keyPath as string;
    if (!Array.isArray(rows) || rows.some((r) => !r || !["number", "string"].includes(typeof r[pk]))) {
      throw new Error(`Повреждена таблица «${t.name}».`);
    }
    data[t.name] = t.name === "settings" ? rows.filter((r) => r.key !== MENTOR_KEY) : rows;
  }
  if (!Object.keys(data).length) throw new Error("В копии нет таблиц Aurum.");
  if (!files) return { data };
  if (!backup.attachments) throw new Error("В архиве отсутствует список вложений.");
  const attachments: Attachment[] = [];
  for (const [i, { hash: expected, thumbHash, thumbType, ...info }] of backup.attachments.entries()) {
    const bytes = files[`files/${i}`];
    const preview = files[`previews/${i}`];
    if (!bytes || bytes.length !== info.size || await hash(new Uint8Array(bytes)) !== expected ||
        (thumbHash && (!preview || await hash(new Uint8Array(preview)) !== thumbHash))) {
      throw new Error(`Повреждено вложение «${info.name}».`);
    }
    attachments.push({ ...info, blob: new Blob([bytes as BlobPart], { type: info.mime }),
      thumb: thumbHash ? new Blob([preview as BlobPart], { type: thumbType }) : undefined });
  }
  return { data, attachments };
}

async function restore({ data, attachments }: Snapshot) {
  const stores = [...Object.keys(data), "outbox"];
  if (attachments) stores.push("attachments");
  await db.transaction("rw", stores, async () => {
    for (const name of Object.keys(data)) {
      const t = db.table(name);
      if (name === "settings") await t.where(":id").notEqual(MENTOR_KEY).delete();
      else await t.clear();
      await t.bulkAdd(data[name]);
    }
    if (attachments) {
      await db.attachments.clear();
      await db.attachments.bulkAdd(attachments);
    }
    if (data.tasks) await db.outbox.clear();
  });
}

self.onmessage = async ({ data }: MessageEvent<{ op: string; file?: Blob }>) => {
  try {
    if (data.op === "create") {
      self.postMessage({ result: await createArchive() });
    } else if (data.op === "read" && data.file) {
      pending = await readBackup(data.file);
      self.postMessage({ result: { tasks: pending.data.tasks?.length, files: pending.attachments?.length } });
    } else if (data.op === "apply" && pending) {
      await restore(pending);
      self.postMessage({ result: Object.fromEntries(Object.entries(pending.data).map(([k, v]) => [k, v.length])) });
      pending = undefined;
    } else throw new Error("Сначала выбери резервную копию.");
  } catch (e) {
    pending = undefined;
    self.postMessage({ error: e instanceof Error ? e.message : "Ошибка обработки копии." });
  }
};
