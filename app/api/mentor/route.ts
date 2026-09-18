// Ментор: серверный вызов Claude. Ключ — только здесь (ANTHROPIC_API_KEY в .env.local), знания — из claude/*.md на диске.
// В нативных сборках (Electron/Capacitor) сервера нет — там тот же запрос собирает lib/mentor/client.ts с ключом из IndexedDB.
import Anthropic from "@anthropic-ai/sdk";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { DEFAULT_MODEL, KNOWLEDGE, buildParams, buildSystem, describeApiError, parseResponse, type ChatMessage, type KnowledgeFile } from "@/lib/mentor/prompt";

export const runtime = "nodejs";
const MODEL = process.env.AURUM_MENTOR_MODEL || DEFAULT_MODEL;
// Ключ: ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN в .env.local либо профиль `ant auth login` — SDK найдёт сам.
const hasCreds = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE || existsSync(join(process.env.USERPROFILE || process.env.HOME || "", ".config", "anthropic")));

function loadKnowledge(): KnowledgeFile[] {
  const dir = join(process.cwd(), "claude");
  return KNOWLEDGE.flatMap((k) => { const p = join(dir, k.file); return existsSync(p) ? [{ name: k.file, text: readFileSync(p, "utf8") }] : []; });
}

export async function GET() {
  const k = buildSystem(loadKnowledge());
  return NextResponse.json({ configured: hasCreds(), model: MODEL, present: k.present, missing: k.missing });
}

export async function POST(req: Request) {
  if (!hasCreds()) return NextResponse.json({ error: "Нет ключа: добавь ANTHROPIC_API_KEY в .env.local (или войди через `ant auth login`) и перезапусти npm run dev." }, { status: 503 });
  const body = (await req.json()) as { messages: ChatMessage[]; snapshot: string };
  if (!Array.isArray(body.messages) || !body.messages.length) return NextResponse.json({ error: "Пустой запрос" }, { status: 400 });
  const system = buildSystem(loadKnowledge());
  try {
    const response = await new Anthropic().messages.create(buildParams(MODEL, system.text, body.messages, body.snapshot ?? ""));
    return NextResponse.json({ ...parseResponse(response), missing: system.missing });
  } catch (e) {
    const { status, message } = describeApiError(e);
    return NextResponse.json({ error: message }, { status });
  }
}
