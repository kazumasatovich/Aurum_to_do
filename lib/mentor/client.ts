"use client";
// Транспорт ментора: в вебе — через /api/mentor (ключ на сервере, знания с диска);
// в нативных сборках или когда сервер без ключа — прямо из приложения с ключом и знаниями из IndexedDB (только это устройство).
import { db } from "@/lib/db";
import { isNative, platform, type Platform } from "@/lib/native";
import { DEFAULT_MODEL, buildParams, buildSystem, describeApiError, parseResponse, type ChatMessage, type KnowledgeFile } from "./prompt";
import type { Proposal } from "./proposals";

import { MENTOR_KEY } from "./settings";
export { MENTOR_KEY };
export const MENTOR_KNOWLEDGE = "mentor.knowledge";
export const MENTOR_MODEL = "mentor.model";

export interface MentorStatus { transport: "server" | "device"; platform: Platform; configured: boolean; model: string; present: string[]; missing: string[]; keyHint: string }
export interface MentorAnswer { text: string; proposals: Proposal[]; missing: string[] }

const getSetting = async <T,>(key: string) => (await db.settings.get(key))?.value as T | undefined;
const toFiles = (m: Record<string, string> | undefined): KnowledgeFile[] => Object.entries(m ?? {}).map(([name, text]) => ({ name, text }));
const hint = (key: string | undefined) => (key ? `…${key.slice(-4)}` : "");

async function deviceStatus(): Promise<MentorStatus> {
  const [key, files, model] = await Promise.all([getSetting<string>(MENTOR_KEY), getSetting<Record<string, string>>(MENTOR_KNOWLEDGE), getSetting<string>(MENTOR_MODEL)]);
  const sys = buildSystem(toFiles(files));
  return { transport: "device", platform: platform(), configured: !!key, model: model || DEFAULT_MODEL, present: sys.present, missing: sys.missing, keyHint: hint(key) };
}

export async function mentorStatus(): Promise<MentorStatus> {
  if (!isNative()) {
    try {
      const r = await fetch("/api/mentor");
      if (r.ok) {
        const s = (await r.json()) as { configured: boolean; model: string; present: string[]; missing: string[] };
        // сервер с ключом — главный путь; без ключа на сервере переключаемся на ключ устройства, если он есть
        if (s.configured || !(await getSetting<string>(MENTOR_KEY))) return { transport: "server", platform: "web", ...s, keyHint: "" };
      }
    } catch { /* нет сервера (static export) — ниже */ }
  }
  return deviceStatus();
}

export async function askMentor(messages: ChatMessage[], snapshot: string, status: MentorStatus): Promise<MentorAnswer> {
  if (status.transport === "server") {
    const res = await fetch("/api/mentor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages, snapshot }) });
    const data = (await res.json()) as Partial<MentorAnswer> & { error?: string };
    if (!res.ok) throw new Error(data.error ?? `Ошибка ${res.status}`);
    return { text: data.text || "(пусто)", proposals: data.proposals ?? [], missing: data.missing ?? [] };
  }
  const key = await getSetting<string>(MENTOR_KEY);
  if (!key) throw new Error("Нет ключа API — вставь его в панели слева.");
  const files = toFiles(await getSetting<Record<string, string>>(MENTOR_KNOWLEDGE));
  const system = buildSystem(files);
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  try {
    const response = await client.messages.create(buildParams(status.model, system.text, messages, snapshot));
    const reply = parseResponse(response);
    return { text: reply.text || "(пусто)", proposals: reply.proposals, missing: system.missing };
  } catch (e) {
    throw new Error(describeApiError(e).message);
  }
}
