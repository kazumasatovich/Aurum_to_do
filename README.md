# Aurum

Премиальный таск-менеджер для студента ЛЭТИ: расписание + дедлайны + календарь + финансовый планер в одном месте.
Local-first (IndexedDB), Next.js 16, Tailwind v4, дизайн-токены ↔ Figma.

## Запуск
```bash
npm install
npm run dev   # http://localhost:3000 (tokens.css собирается автоматически в predev)
```
`npm test` — тесты домена и импорта (расписание, дедлайны, прогресс, финансы против Excel) · `npm run typecheck` · `npm run lint` · `npm run tokens` — пересобрать `app/styles/tokens.css` из `design/tokens.json` · `npm run gauntlet` — Critique-контур: скриншоты 375/768/1280 × dark/light, axe, счётчик стекла, консоль, overflow → `docs/gauntlet/report.jsonl` (`npm run gauntlet:report` — сводка) · `node scripts/axe-probe.mjs today light 1280` — разбор одного экрана.

Первый запуск сидит IndexedDB из `data/schedule/leti-5382-2026-autumn.json` и `data/finance/planner-import.json`; новое расписание — Настройки → «Импорт расписания (.ics)». Хоткеи: `N` новая задача, `G T/C/L/W/S/F` навигация, `F` ввод операции в Финансах. PWA: установка с `/today` (service worker включается в production-сборке).

## Карта проекта
- [docs/01-architecture.md](docs/01-architecture.md) — архитектура, стек, модель данных, потоки, риски (v0.2)
- [docs/02-design-system.md](docs/02-design-system.md) — палитра, стекло, motion, типографика
- [docs/modules/finance.md](docs/modules/finance.md) — спецификация модуля «Финансы» (Excel → приложение)
- [docs/figma.md](docs/figma.md) — файл Figma, переменные, компоненты, backlog
- [docs/gauntlet/](docs/gauntlet/) — отчёты итераций Propose → Build → Critique → Refine → Validate
- [docs/decisions.md](docs/decisions.md) — журнал решений
- [data/schedule/README.md](data/schedule/README.md) — разбор расписания группы 5382
- [user-profile.yaml](user-profile.yaml) — профиль пользователя (ground truth персонализации)
- Notion-хаб: страница «Aurum · Hub» (архитектура, дизайн-система, финансы, решения, база «Модули · Gauntlet»)

## Структура кода
`app/(app)` — Мой день / Календарь / Список / Настройки · `app/(finance)` — Финансы (своя оболочка, отдельное окно) · `app/(training)` — Тренировки (мезоцикл из `vibecode/massanabor`, домен в `lib/training`) · `components/` — UI по компонентам Figma · `lib/db` — Dexie-схема, сид, мутации · `lib/domain` — чистые правила · `lib/seed` — мапперы seed-JSON · `lib/nlp` — быстрый ввод · `scripts/` — токены, Figma-синк, анализ .ics/.xlsx · `tests/` — vitest.
