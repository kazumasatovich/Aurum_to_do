# Gauntlet Loop — итерация 5 (2026-09-13)

Модули: **TBT** (Recharts лениво, сид в Web Worker, один live-query) · **Доска Kanban** · **Прогноз денежного потока и рассрочка** (вторая книга Excel) · **деплой: CSP, CI, пример сида**.
Измерения: vitest **36/36** (+5 прогноз/рассрочка), `tsc`/`eslint` чисто, `next build` чисто (25 маршрутов), gauntlet **114/114** (19 маршрутов × 3 вьюпорта × 2 темы).

## 5.1 · TBT
| Что | Как | Зачем |
|---|---|---|
| Recharts (~150 кБ) | `charts.lazy.tsx`: `next/dynamic` (`ssr:false`) для ExpenseStructure / PlanVsFact / BalanceByMonth / ForecastChart; `ChartFrame` вынесен и не тянет recharts | графики финансов не участвуют в гидратации |
| Первичное сидирование | `lib/db/seed.worker.ts` → Web Worker; фолбэк inline, если воркер недоступен | парсинг JSON и ~300 `bulkPut` уходят с главного потока |
| Шесть live-query «Моего дня» | `useTodayBundle` — один `useLiveQuery` с `Promise.all` | одна перерисовка после готовности БД вместо шести |

Находка критика: `new Worker(new URL("./seed.worker.ts", import.meta.url))` **вешает `next build`** (Turbopack, Next 16.3.5) — dev работает, prod-сборка не завершается. Решение: воркер собирается esbuild'ом отдельно (`scripts/build-worker.mjs` → `public/workers/seed.js`, 51 кБ gz, в `.gitignore`, шаг `prebuild/predev`) и подключается обычным URL. Проверено: чистая БД → воркер → 47 правил, 102 транзакции, 15 задач, `seed.version = 4`.

## 5.2 · Доска
`/board` (G B): колонки Не начато / В работе / Отложено / Готово, `@dnd-kit/sortable` (мышь + клавиатура: ручка → пробел → стрелки), порядок в `task.order`, перенос в «Готово» запускает повтор серии, WIP-лимит «В работе» = 3 с предупреждением, фильтр по категории, добавление прямо в колонку, «Готово» — последние 30. Проверено синтетическим drag: doing → todo, статус и порядок записаны.
Критик: готовые карточки с `opacity-70` роняли контраст чипов до 4.16 (axe serious) → без прозрачности, приглушённый цвет заголовка.

## 5.3 · Прогноз и рассрочка (из «Финансовый план · авг 2026 — май 2027.xlsx»)
- `lib/domain/forecast.ts`: `forecast()` — платёж = min(долг, план), разовые расходы по месяцам, итоги, дно подушки, месяц закрытия долга; `debtScenarios()` — A (повышенный + досрочный), B (повышенный), C (минимум). Формулы листов «Прогноз»/«Рассрочка» 1:1; тесты сверяют с пересчётом книги: август 19 050 ₽ / долг 34 413,84, сентябрь −1 619, ноябрь — закрытие, к маю > 70 000; сценарии закрываются в ноябре / декабре / январе.
- `/finance/forecast`: вводные (сохраняются в `settings`), «Из факта» (доход/расходы прошлого месяца), «Как в книге», KPI, диаграмма остаток + долг (ComposedChart, таблица-альтернатива), помесячная таблица с комментариями.
- `/finance/debts`: вводные, три карточки сценариев с помесячным остатком и месяцем закрытия, предупреждение про беспроцентный период, платежи по факту по тегу `#рассрочка`.

## 5.4 · Деплой
- `next.config.ts`: CSP без внешних скриптов (`'unsafe-inline'` для инлайн-скриптов Next и стилей Recharts, `'unsafe-eval'` только в dev), `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS в production, `sw.js` без кэша.
- `.github/workflows/ci.yml`: typecheck → lint → test → build → gauntlet на production-сборке (артефакт: `report.jsonl` + скриншоты).
- Личный `planner-import.json` в `.gitignore` → добавлен анонимизированный `planner-import.example.json` (те же категории/настройки/привычки, синтетические операции и дела) и `scripts/ensure-seed.mjs` в `prebuild/predev`; тесты, привязанные к цифрам Excel, пропускаются на примере (`it.skipIf`). Проверено: 36/36 на настоящем сиде, 26 + 10 skipped на примере.
- `docs/deploy.md`: Vercel за три шага, что даёт HTTPS (PWA, уведомления), как замерять Lighthouse на деплое.

## Итог измерений
- gauntlet: **114/114** — 19 маршрутов (+ /board, /finance/forecast, /finance/debts) × 375/768/1280 × dark/light; axe critical/serious 0, стекло ≤ 3, console 0, overflow 0.
- Lighthouse на localhost по-прежнему нестабилен из-за гонки JS/paint (см. iter-4); честный замер — на Vercel (`docs/deploy.md`).

## Дальше
- Деплой на Vercel (нужен аккаунт пользователя) → Lighthouse на реальном домене → при необходимости nonce-CSP через middleware.
- Google Calendar OAuth (ждёт клиент), превью ссылок, авто-тема, Pomodoro/обзоры (v2).
