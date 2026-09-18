// Ментор: чистая сборка запроса к Claude — одна и та же для сервера (app/api/mentor, знания с диска) и для нативных сборок (ключ и знания в IndexedDB).
import type Anthropic from "@anthropic-ai/sdk";
import { PROPOSE_TOOL, normalizeProposals, type Proposal } from "./proposals";

export const DEFAULT_MODEL = "claude-opus-5";

export const KNOWLEDGE: { file: string; title: string; required: boolean }[] = [
  { file: "mentor.md", title: "Метод менторских сессий", required: true },
  { file: "failure-patterns.md", title: "Каталог повторяющихся ошибок", required: false },
  { file: "context.md", title: "Кто студент и как объяснять", required: false },
  { file: "roadmap.md", title: "План обучения (roadmap)", required: false },
  { file: "track-state.md", title: "Текущее состояние трека (тикет, долги)", required: false },
  { file: "journal-mistakes.md", title: "Журнал ошибок", required: false },
  { file: "journal-questions.md", title: "Журнал открытых вопросов", required: false },
];

export const ROLE = `Ты — ментор Славы внутри его планера Aurum. Метод, контракт и каталог ошибок — в файлах ниже; соблюдай их так же, как в живой сессии: один активный тикет, не давать готовых решений там, где он должен подумать сам, одна идея за раз, называть верные шаги вслух, определять термины.

Твоя задача в этом окне — не учить Python, а вести его планы: смотришь снимок его дел, расписания пар, окон, привычек, фокуса, рефлексии, финансов и тренировок — и говоришь, что добавить, что перенести, что отложить, чему назначить дату, что закрыть или разбить, и почему. Оценивай дела по матрице Эйзенхауэра (A — срочно и важно, B — важно, не срочно, C — срочно, не важно, D — ни то ни другое) и объясняй оценку одной фразой. Сверяй план с roadmap и track-state: если трек стоит из-за лаб — это осознанное решение, а не провал, но скажи, когда пора вернуться.

Правила ответа:
- По-русски, на «ты», коротко, без вводных и без списков ради списков. Сначала главное (1–3 наблюдения), потом конкретика.
- Лимит фокуса — 3 дела «В работе» одновременно; больше — только без фокуса.
- Даты назначай под реальные окна между парами и дедлайны из снимка, не «завтра» наугад. Не сдвигай дедлайны кафедры — они из университета.
- Любое изменение планов оформляй вызовом инструмента propose_changes (id дел бери из снимка, в квадратных скобках). В тексте не дублируй список предложений — там только рассуждение и совет. Если менять нечего — пустой список.
- Если каких-то файлов знаний нет (см. список), упомяни это один раз в первом ответе и продолжай по тому, что есть.
- Не выдумывай факты о его учёбе: если чего-то нет в снимке или файлах — спроси.`;

export interface KnowledgeFile { name: string; text: string }
export interface ChatMessage { role: "user" | "assistant"; content: string }
export interface MentorReply { text: string; proposals: Proposal[]; model: string; usage: { in: number; out: number; cached: number } }

const MAX_FILE = 60_000;
const wrap = (name: string, title: string, text: string) => `\n\n<file name="${name}" title="${title}">\n${text.slice(0, MAX_FILE)}\n</file>`;

/** System-промпт: роль + известные файлы знаний в фиксированном порядке (+ прочие .md, если их положили), список отсутствующих — в конце. */
export function buildSystem(files: KnowledgeFile[]) {
  const byName = new Map(files.map((f) => [f.name, f.text]));
  const parts: string[] = []; const present: string[] = []; const missing: string[] = [];
  for (const k of KNOWLEDGE) {
    const text = byName.get(k.file);
    if (text?.trim()) { present.push(k.file); parts.push(wrap(k.file, k.title, text)); } else missing.push(k.file);
  }
  for (const f of files) if (f.text.trim() && !KNOWLEDGE.some((k) => k.file === f.name)) { present.push(f.name); parts.push(wrap(f.name, f.name, f.text)); }
  const text = ROLE + parts.join("") + (missing.length ? `\n\nОтсутствующие файлы знаний: ${missing.join(", ")}.` : "");
  return { text, present, missing };
}

/** Параметры messages.create: снимок планера — в последнем сообщении пользователя (меняется каждый запрос), знания — в system с кэшем. */
export function buildParams(model: string, system: string, messages: ChatMessage[], snapshot: string): Anthropic.MessageCreateParamsNonStreaming {
  const history: Anthropic.MessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));
  const last = history.length - 1;
  if (last >= 0 && history[last].role === "user") history[last] = { role: "user", content: `<snapshot>\n${snapshot}\n</snapshot>\n\n${messages[last].content}` };
  return {
    model,
    max_tokens: 8000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium" },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    tools: [PROPOSE_TOOL as unknown as Anthropic.Tool],
    messages: history,
  };
}

export function parseResponse(response: Anthropic.Message): MentorReply {
  let text = ""; let proposals: Proposal[] = [];
  for (const block of response.content) {
    if (block.type === "text") text += block.text;
    else if (block.type === "tool_use" && block.name === "propose_changes") proposals = normalizeProposals(block.input);
  }
  if (response.stop_reason === "refusal") text = text || "Не могу ответить на этот запрос.";
  return { text: text.trim(), proposals, model: response.model, usage: { in: response.usage.input_tokens, out: response.usage.output_tokens, cached: response.usage.cache_read_input_tokens ?? 0 } };
}

/** Ошибка SDK → человеческая фраза (по HTTP-статусу, чтобы не тянуть классы SDK). */
export function describeApiError(e: unknown): { status: number; message: string } {
  const err = e as { status?: number; message?: string } | null;
  if (err?.status === 401) return { status: 401, message: "Ключ не принят Anthropic — проверь ANTHROPIC_API_KEY." };
  if (err?.status === 429) return { status: 429, message: "Лимит запросов — подожди минуту." };
  if (typeof err?.status === "number") return { status: 502, message: `Anthropic API ${err.status}: ${err.message ?? ""}` };
  const msg = String(err?.message ?? e);
  if (/fetch|network|ECONN|ENOTFOUND/i.test(msg)) return { status: 503, message: "Нет связи с api.anthropic.com — проверь интернет." };
  return { status: 500, message: msg };
}
