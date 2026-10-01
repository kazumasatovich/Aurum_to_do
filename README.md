# Aurum

Премиальный таск-менеджер для студента ЛЭТИ: расписание + дедлайны + календарь + финансовый планер в одном месте.
Local-first (IndexedDB), Next.js 16, Tailwind v4, дизайн-токены ↔ Figma, 3D-акценты на чистом CSS.
Репозиторий: https://github.com/kazumasatovich/Aurum_to_do

## Запуск
```bash
npm install
npm run dev   # http://localhost:3000 (tokens.css собирается автоматически в predev)
```
`npm test` — тесты домена и импорта (расписание, дедлайны, прогресс, финансы против Excel) · `npm run typecheck` · `npm run lint` · `npm run tokens` — пересобрать `app/styles/tokens.css` из `design/tokens.json` · `npm run gauntlet` — Critique-контур: скриншоты 375/768/1280 × dark/light, axe, счётчик стекла, консоль, overflow → `docs/gauntlet/report.jsonl` (`npm run gauntlet:report` — сводка) · `node scripts/axe-probe.mjs today light 1280` — разбор одного экрана · `npm run build && npm run start:prod` → `npm run lighthouse` (simulate, mobile → `docs/gauntlet/lighthouse.json`) и `npm run lighthouse:devtools` (реальный 4× CPU) · `node scripts/cpu-profile.mjs <url>` — самые тяжёлые скрипты.

Первый запуск сидит IndexedDB (в Web Worker) из `data/schedule/leti-5382-2026-autumn.json` и `data/finance/planner-import.json` (личный, в `.gitignore`; без него подставляется `planner-import.example.json`); новое расписание — Настройки → «Импорт расписания (.ics)». Хоткеи: `⌘K`/`Ctrl+K` палитра команд и поиск задач, `N` новая задача, `G T/C/L/B/W/S/F` навигация, в списке `J/K` по карточкам, `E` открыть, `X` выполнить, `F` ввод операции в Финансах. Быстрый ввод понимает даты («в среду», «завтра», «15.10»), время, `!A` приоритет, `#тег` и повторы («каждый день», «по будням», «каждый понедельник»). Напоминания приходят системным уведомлением (разрешение — Настройки → Напоминания) или тостом, пока приложение открыто. PWA: установка с `/today` (service worker включается в production-сборке). Нативные сборки: `npm run dist:win` (Windows, `dist/windows/*.exe`) и `npm run dist:android` (`dist/android/*.apk`, один раз `npm run toolchain:android`) — данные в профиле приложения, см. [docs/modules/native.md](docs/modules/native.md).

## Карта проекта
- [docs/01-architecture.md](docs/01-architecture.md) — архитектура, стек, модель данных, потоки, риски (v0.2)
- [docs/02-design-system.md](docs/02-design-system.md) — палитра, стекло, motion, типографика
- [docs/modules/finance.md](docs/modules/finance.md) — спецификация модуля «Финансы» (Excel → приложение)
- [docs/modules/native.md](docs/modules/native.md) — Aurum как приложение: `npm run dist:win` → `.exe`, `npm run dist:android` → `.apk` (Electron + Capacitor над статическим экспортом), перенос данных, подпись
- [claude/README.md](claude/README.md) — знания ментора (`/mentor`): метод, roadmap, track-state; ключ в `.env.local`
- [.claude/skills/aurum-quality/SKILL.md](.claude/skills/aurum-quality/SKILL.md) — скилл Claude со стандартами качества проекта (подхватывается автоматически в Claude Code/Desktop)
- [docs/figma.md](docs/figma.md) · `figma-plugin/` — локальный плагин синка (переменные, компоненты, экраны) без лимитов MCP — файл Figma, переменные, компоненты, backlog
- [docs/gauntlet/](docs/gauntlet/) — отчёты итераций Propose → Build → Critique → Refine → Validate
- [docs/decisions.md](docs/decisions.md) — журнал решений
- [docs/deploy.md](docs/deploy.md) — деплой на Vercel, CI, заголовки безопасности
- [docs/gauntlet/iter-7.md](docs/gauntlet/iter-7.md) — последняя итерация: удаление с доски с отменой, матрица Эйзенхауэра, скрытие связей готовых дел, картинки и скриншоты из буфера, разбор UX
- [docs/gauntlet/iter-6.md](docs/gauntlet/iter-6.md) — Pomodoro, обзоры дня, подсказки, таймлайн
- [data/schedule/README.md](data/schedule/README.md) — разбор расписания группы 5382
- [user-profile.yaml](user-profile.yaml) — профиль пользователя (ground truth персонализации)
- Notion-хаб: страница «Aurum · Hub» (архитектура, дизайн-система, финансы, решения, база «Модули · Gauntlet»)

## Структура кода
`app/(app)` — шелл «Noir» (рельса → список → контент, как в Telegram): Мой день / Календарь / Список / Доска / Настройки · `app/(finance)` — Финансы (обзор, транзакции, бюджет, год, фонды, прогноз, рассрочка, настройки + экспорт .xlsx; своя оболочка, отдельное окно) · `app/(training)` — Тренировки (мезоцикл из `vibecode/massanabor`, домен в `lib/training`) · `components/` — UI по компонентам Figma (`components/three` — Orbital/Coin/Plates/Tilt, `components/shell/Hero` — герой с LCP-аурой) · `lib/db` — Dexie-схема, сид, мутации · `lib/domain` — чистые правила · `lib/seed` — мапперы seed-JSON · `lib/nlp` — быстрый ввод · `lib/reminders` — уведомления и тосты · `lib/focus` — Pomodoro · `lib/finance` — экспорт .xlsx · `scripts/` — токены, Figma-синк, анализ .ics/.xlsx · `tests/` — vitest.
