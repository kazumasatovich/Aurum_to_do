// Ментор: серверный вызов Claude. Ключ — только здесь (ANTHROPIC_API_KEY в .env.local), знания — из claude/*.md на диске.
import Anthropic from "@anthropic-ai/sdk";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { PROPOSE_TOOL, normalizeProposals } from "@/lib/mentor/proposals";

export const runtime = "nodejs";
const MODEL = process.env.AURUM_MENTOR_MODEL || "claude-opus-5";
// Ключ: ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN в .env.local либо профиль `ant auth login` — SDK найдёт сам.
const hasCreds = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE || existsSync(join(process.env.USERPROFILE || process.env.HOME || "", ".config", "anthropic")));
const KNOWLEDGE: { file: string; title: string; required: boolean }[] = [
  { file: "mentor.md", title: "Метод менторских сессий", required: true },
  { file: "failure-patterns.md", title: "Каталог повторяющихся ошибок", required: false },
  { file: "context.md", title: "Кто студент и как объяснять", required: false },
  { file: "roadmap.md", title: "План обучения (roadmap)", required: false },
  { file: "track-state.md", title: "Текущее состояние трека (тикет, долги)", required: false },
  { file: "journal-mistakes.md", title: "Журнал ошибок", required: false },
  { file: "journal-questions.md", title: "Журнал открытых вопросов", required: false },
];

function loadKnowledge() {
  const dir = join(process.cwd(), "claude");
  const parts: string[] = []; const present: string[] = []; const missing: string[] = [];
  for (const k of KNOWLEDGE) {
    const p = join(dir, k.file);
    if (existsSync(p)) { present.push(k.file); parts.push(`\n\n<file name="${k.file}" title="${k.title}">\n${readFileSync(p, "utf8").slice(0, 60_000)}\n</file>`); }
    else missing.push(k.file);
  }
  return { text: parts.join(""), present, missing };
}

const ROLE = `Ты — ментор Славы внутри его планера Aurum. Метод, контракт и каталог ошибок — в файлах ниже; соблюдай их так же, как в живой сессии: один активный тикет, не давать готовых решений там, где он должен подумать сам, одна идея за раз, называть верные шаги вслух, определять термины.

Твоя задача в этом окне — не учить Python, а вести его планы: смотришь снимок его дел, расписания пар, окон, привычек, фокуса, рефлексии, финансов и тренировок — и говоришь, что добавить, что перенести, что отложить, чему назначить дату, что закрыть или разбить, и почему. Оценивай дела по матрице Эйзенхауэра (A — срочно и важно, B — важно, не срочно, C — срочно, не важно, D — ни то ни другое) и объясняй оценку одной фразой. Сверяй план с roadmap и track-state: если трек стоит из-за лаб — это осознанное решение, а не провал, но скажи, когда пора вернуться.

Правила ответа:
- По-русски, на «ты», коротко, без вводных и без списков ради списков. Сначала главное (1–3 наблюдения), потом конкретика.
- Лимит фокуса — 3 дела «В работе» одновременно; больше — только без фокуса.
- Даты назначай под реальные окна между парами и дедлайны из снимка, не «завтра» наугад. Не сдвигай дедлайны кафедры — они из университета.
- Любое изменение планов оформляй вызовом инструмента propose_changes (id дел бери из снимка, в квадратных скобках). В тексте не дублируй список предложений — там только рассуждение и совет. Если менять нечего — пустой список.
- Если каких-то файлов знаний нет (см. список), упомяни это один раз в первом ответе и продолжай по тому, что есть.
- Не выдумывай факты о его учёбе: если чего-то нет в снимке или файлах — спроси.`;

export async function GET() {
  const k = loadKnowledge();
  return NextResponse.json({ configured: hasCreds(), model: MODEL, present: k.present, missing: k.missing });
}

export async function POST(req: Request) {
  if (!hasCreds()) return NextResponse.json({ error: "Нет ключа: добавь ANTHROPIC_API_KEY в .env.local (или войди через `ant auth login`) и перезапусти npm run dev." }, { status: 503 });
  const body = (await req.json()) as { messages: { role: "user" | "assistant"; content: string }[]; snapshot: string };
  if (!Array.isArray(body.messages) || !body.messages.length) return NextResponse.json({ error: "Пустой запрос" }, { status: 400 });
  const knowledge = loadKnowledge();
  const client = new Anthropic();
  // Снимок — в первом пользовательском сообщении (меняется каждый запрос), знания — в system (кэшируются)
  const history: Anthropic.MessageParam[] = body.messages.map((m, i) => ({ role: m.role, content: i === 0 && m.role === "user" ? `<snapshot>\n${body.snapshot}\n</snapshot>\n\n${m.content}` : m.content }));
  if (history.length > 1 && history[0].role === "user") {
    // снимок должен быть свежим: переносим его в последнее сообщение пользователя
    history[0] = { role: "user", content: body.messages[0].content };
    const last = history.length - 1;
    if (history[last].role === "user") history[last] = { role: "user", content: `<snapshot>\n${body.snapshot}\n</snapshot>\n\n${body.messages[last].content}` };
  }
  try {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 8000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium" },
      system: [
        { type: "text", text: ROLE + knowledge.text + (knowledge.missing.length ? `\n\nОтсутствующие файлы знаний: ${knowledge.missing.join(", ")}.` : ""), cache_control: { type: "ephemeral" } },
      ],
      tools: [PROPOSE_TOOL as unknown as Anthropic.Tool],
      messages: history,
    });
    let text = ""; let proposals: ReturnType<typeof normalizeProposals> = [];
    for (const block of response.content) {
      if (block.type === "text") text += block.text;
      else if (block.type === "tool_use" && block.name === "propose_changes") proposals = normalizeProposals(block.input);
    }
    if (response.stop_reason === "refusal") text = text || "Не могу ответить на этот запрос.";
    return NextResponse.json({ text: text.trim(), proposals, model: response.model, usage: { in: response.usage.input_tokens, out: response.usage.output_tokens, cached: response.usage.cache_read_input_tokens ?? 0 }, missing: knowledge.missing });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return NextResponse.json({ error: "Ключ не принят Anthropic — проверь ANTHROPIC_API_KEY." }, { status: 401 });
    if (e instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "Лимит запросов — подожди минуту." }, { status: 429 });
    if (e instanceof Anthropic.APIError) return NextResponse.json({ error: `Anthropic API ${e.status}: ${e.message}` }, { status: 502 });
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 500 });
  }
}
