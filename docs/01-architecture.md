# Aurum — Architecture Doc (v0.2, 2026-09-12)

> Статус: **согласовано 2026-09-12** (local-first, без OAuth-клиента на старте, поток B, обе физкультуры,
> палитра по ТЗ на усмотрение Aurum). Дополнения v0.2 — в разделе 14.

## 0. TL;DR

**Задача одной фразой.** Студент ЛЭТИ с двухнедельным чередующимся расписанием хочет
одно место, где пары, дедлайны и личные дела лежат вместе, попадают в календарь на
телефоне (Google Calendar) и не требуют ручного дублирования.

**Ядро продукта — три вещи, всё остальное сверху:**
1. импорт расписания из `.ics` ЛЭТИ → пары в календаре как «занятые» блоки;
2. задача с датой → мгновенно в календаре → в Google Calendar;
3. «Мой день»: пары + дедлайны + что делать в окнах между парами.

**Главная развилка и рекомендация.** Local-first без аккаунтов и серверной БД: данные
в IndexedDB на устройстве, сервер — только тонкий OAuth-прокси к Google. Цена: задачи
без даты не синхронизируются между устройствами до v2 (события — синхронизируются через
Google). Выигрыш: MVP собирается без Supabase/Prisma/миграций/RLS, работает офлайн из
коробки, приватность по умолчанию тривиальна.

**Что сознательно откладываем:** Figma-контур, 3D-ассеты, «бесконечный холст как Miro»,
Google Tasks, аккаунты и серверная синхронизация. Премиальный визуал (стекло, глубина,
motion) — это **фаза полировки поверх работающего ядра**, а не первый спринт: на
пустом ядре стекло критиковать нечем.

---

## 1. Задача и признак успеха

**Как справляется сейчас (предположение):** сайт ЛЭТИ / подписка на `.ics` для пар,
заметки или Notion/Todoist для дедлайнов, Google Calendar для встреч. Три места,
дедлайны не видны рядом с парами, окна между парами не используются.

**Наблюдаемый признак успеха (MVP):**
- в понедельник утром открыть Aurum и увидеть день целиком (пары + дедлайны), не
  открывая сайт ЛЭТИ и Google Calendar;
- набрать «сдать лабу по АиСД в среду» → задача появилась в списке, в календаре и
  (при подключённом Google) в Google Calendar на телефоне ≤ 10 с;
- работает в метро без сети; после выхода в сеть — досинхронизировалось само;
- Lighthouse ≥ 95, axe: 0 critical, весь UI проходится с клавиатуры.

**Что НЕ делаем в этот заход (границы MVP):** аккаунты, серверная БД, sync задач между
устройствами, Figma, 3D-рендер (WebGL), бесконечный холст, Google Tasks, NLP глубже
дат/времени, push-уведомления с сервера, шаринг/командная работа.

---

## 2. Решения (и что отвергли)

| # | Решение | Почему | Отвергнуто |
|---|---|---|---|
| D1 | **Local-first**: IndexedDB (Dexie) — единственный источник правды в MVP | Нет бэкенда = нет миграций, RLS, хостинга БД, регистрации; офлайн бесплатно | Supabase/Prisma с первого дня — второй источник правды до валидации UX; переносим в v2 за интерфейс `SyncAdapter` |
| D2 | **Next.js 15 App Router** на Vercel-совместимом рантайме; серверная часть = Route Handlers только для OAuth-прокси | Нужен сервер ровно для одного: держать `client_secret` и refresh-токен вне браузера | Чистый Vite SPA — нельзя безопасно сделать OAuth code-flow без сервера; отдельный Express — лишний деплой |
| D3 | Refresh-токен Google шифруется **AES-256-GCM** и живёт в **httpOnly-cookie**; сервер без состояния | Токен не виден JS, сервер ничего не хранит, утечка БД невозможна (БД нет) | Токен в localStorage (XSS-риск), токен в серверной БД (нужна БД) |
| D4 | **Tailwind v4 + `tokens.json` → `@theme`** ; запрет сырых hex в `components/**` линтером | Единый источник правды по дизайну, проверяемый в CI, а не «агент обещал» | Кастомный Design-Tokens-MCP — тот же эффект, +1 сервис, +1 точка отказа |
| D5 | **Dexie live-queries + Zustand** (UI-state); без TanStack Query в MVP | Данные локальные и реактивные из коробки; Query нужен для удалённых данных, которых в MVP нет | TanStack Query поверх IndexedDB — двойное кеширование |
| D6 | Расписание хранится как **правила** (47 RRULE), а не как развёрнутые экземпляры | 47 правил разворачиваются в видимый диапазон за миллисекунды; исключения (перенос пары) — отдельная таблица | Генерация ~800 экземпляров на семестр — тяжёлое обновление при любой правке |
| D7 | Задачи — источник правды; события календаря — **проекция** задач | Удаление события в Google не удаляет задачу, а отвязывает её; данные пользователя не теряются из-за чужого клиента | Двусторонняя «равноправная» модель — конфликт-резолюшн дороже, чем польза |
| D8 | «Доска» = Kanban с dnd (по статусу / категории), **не** бесконечный холст | Kanban покрывает 90% сценария «разложить задачи»; холст — отдельный продукт | Miro-подобный canvas — откладываем, может стать v2-представлением |
| D9 | **Пересмотрено 12.09:** дизайн-эталон — **Figma** (переменные из `tokens.json`, компоненты, экраны), реализация сверяется с макетом через MCP; `/dev/gallery` остаётся витриной кода для скриншот-тестов | Пользователь подключил Figma и Notion и потребовал использовать их на всём пайплайне | Дизайн только в коде (первоначальный вариант) |
| D10 | Мультиагентность исполняется **как роли-проходы одного оркестратора** (Architect → Build → Critic → Refine → Validate) с артефактами в `docs/gauntlet/` | Дешевле и воспроизводимо; параллельные субагенты — по твоему явному запросу | Параллельные субагенты на каждый модуль — кратный расход контекста без гарантии качества критики |

---

## 3. Стек

| Слой | Выбор | Зачем |
|---|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript strict | SSR не нужен — все экраны клиентские (`'use client'` + статические оболочки); Route Handlers для OAuth |
| Стили | Tailwind CSS v4, `@theme` из `design/tokens.json` | CSS-first конфиг, токены = CSS-переменные, тёмная/светлая через `data-theme` |
| Анимация | `motion` (Framer Motion) для layout/enter/exit; CSS для hover/микро | `transform/opacity` only; `useReducedMotion` глобально |
| Данные | Dexie 4 (IndexedDB) + `dexie-react-hooks` | Реактивные запросы, транзакции, версионированные миграции схемы |
| UI-state | Zustand (слайсы: `ui`, `calendar`, `quickAdd`, `focus`) | Немного глобального состояния без бойлерплейта |
| Даты | `date-fns` + `@date-fns/tz` (Europe/Moscow), `rrule` для RRULE | Табличные цифры и локаль `ru` из коробки |
| Импорт `.ics` | `ical.js` + собственный нормализатор ЛЭТИ (`lib/schedule-import/leti.ts`) | `ical.js` терпим к кривым выгрузкам; квирки ЛЭТИ — см. §5.1 |
| Экспорт `.ics` | ручной генератор RFC 5545 (`lib/ics/write.ts`) | 60 строк, без зависимостей |
| DnD | `@dnd-kit/core` + `@dnd-kit/sortable` | Клавиатурное перетаскивание и ARIA-анонсы — требование WCAG |
| NLP (v1) | `chrono-node` (локаль `ru`) + свой словарь («лаба», «дедлайн», «пара») | «завтра в 15:00 встреча с куратором» → дата/время |
| Валидация | `zod` (схемы задач/событий/импорта/профиля) | Одни схемы для формы, БД-миграций и API |
| PWA | `@serwist/next` | Precache оболочки, офлайн, обновления по запросу |
| Google | REST `https://www.googleapis.com/calendar/v3` через `fetch` в Route Handlers | Без `googleapis` (тяжёлый пакет) |
| Тесты | Vitest (домен), Playwright (e2e + скриншоты), `@axe-core/playwright`, Lighthouse CI | Это же — измерительный контур Gauntlet Loop |
| Качество | ESLint (+ правило «нет сырых цветов»), Prettier, `tsc --noEmit` в CI | |
| Хостинг | Vercel (или любой Node-хостинг); локально `next dev` | Нужны только env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENC_KEY`, `APP_URL` |

Локальный тулчейн подтверждён: Node 22.22, npm 11, Python 3.13 (только для скриптов анализа), git 2.54.

---

## 4. Структура проекта

```
aurum/
├─ app/
│  ├─ (app)/                 # оболочка: sidebar + командная палитра + quick-add
│  │  ├─ today/              # Мой день
│  │  ├─ list/               # Список (фильтры, группировки)
│  │  ├─ board/              # Доска (Kanban)
│  │  ├─ calendar/           # день / неделя / месяц / agenda
│  │  ├─ timeline/           # v2
│  │  └─ settings/           # профиль, интеграции, импорт/экспорт, тема
│  ├─ dev/gallery/           # витрина компонентов для дизайн-ревью (только dev)
│  ├─ api/google/            # auth | callback | disconnect | calendars | events[/id]
│  └─ styles/tokens.css      # СГЕНЕРИРОВАНО из design/tokens.json — руками не править
├─ components/
│  ├─ ui/                    # примитивы: Surface(glass|solid), Button, Chip, Dialog, Sheet…
│  ├─ tasks/                 # TaskCard, TaskEditor, DeadlineBadge, SubtaskTree, QuickAdd
│  ├─ calendar/              # Grid(day|week), MonthGrid, Agenda, EventBlock, SlotDropZone
│  └─ board/                 # Column, Card, DragOverlay
├─ lib/
│  ├─ db/                    # dexie schema + миграции + репозитории
│  ├─ domain/                # чистые функции: deadlines.ts, recurrence.ts, planning.ts
│  ├─ schedule-import/       # ics parse → normalize (leti.ts) → streams → preview
│  ├─ sync/                  # SyncAdapter, google/ (engine, outbox, mapping), local/ (ics export)
│  ├─ nlp/                   # quick-add parser (v1)
│  └─ a11y/, keyboard/       # хоткеи, фокус-менеджмент, live-region
├─ design/
│  ├─ tokens.json            # единственный источник правды
│  └─ motion.md, glass.md    # правила применения (часть Design System doc)
├─ scripts/                  # build-tokens.ts, inspect-ics.py, gauntlet.ts
├─ data/schedule/            # seed: leti-5382-2026-autumn.json
├─ tests/ (vitest)  e2e/ (playwright)  docs/ (этот файл, decisions.md, gauntlet/)
└─ user-profile.yaml         # ground truth персонализации
```

---

## 5. Модель данных (Dexie, версия схемы 1)

```ts
type Id = string;                         // nanoid
type ISODate = string;                    // '2026-09-16'
type ISODateTime = string;                // '2026-09-16T15:00:00+03:00'

interface Task {
  id: Id; title: string; notes?: string;
  status: 'todo' | 'doing' | 'done'; completedAt?: ISODateTime;
  priority: 0 | 1 | 2 | 3;               // 0 = нет, 3 = срочно
  categoryId?: Id; tags: string[]; courseCode?: string;   // привязка к предмету
  parentId?: Id; order: number;          // подзадачи и ручной порядок
  due?: { date: ISODate; time?: string };                 // дедлайн (значок)
  slot?: { start: ISODateTime; end: ISODateTime; allDay?: boolean }; // запланировано → в календаре
  rrule?: string; seriesId?: Id;         // повторяющиеся задачи
  reminders: { at: ISODateTime; fired?: boolean }[];
  attachments: Id[]; links: { url: string; title?: string; image?: string }[];
  createdAt: ISODateTime; updatedAt: ISODateTime; deletedAt?: ISODateTime;  // soft delete
  sync?: { google?: { calendarId: string; eventId: string; etag: string; syncedAt: ISODateTime } };
}

interface ClassRule {                     // пара из расписания — ПРАВИЛО, не экземпляр
  id: Id; courseCode: string; kind: 'Лек' | 'Пр' | 'Лаб';
  weekday: 0..6; parity: 1 | 2; start: 'HH:mm'; end: 'HH:mm'; actualStart?: 'HH:mm';
  room?: string; teacher?: string; online?: 'Онлайн-курс' | 'Дистанционная';
  firstDate: ISODate; until: ISODate; enabled: boolean;  // enabled=false для чужого потока
}
interface ClassException { ruleId: Id; date: ISODate; kind: 'cancelled' | 'moved'; to?: {...} }

interface Course { code: string; title: string; color: TokenRef; teachers: string[]; stream?: string }
interface Category { id: Id; name: string; color: TokenRef; icon: string; order: number } // Учёба/Личное/Работа/Проекты
interface Event {                         // не-задачи: из Google или созданные вручную
  id: Id; source: 'google' | 'local'; title: string; start; end; allDay?; rrule?;
  googleId?: string; etag?: string; calendarId?: string; updatedAt
}
interface Attachment { id: Id; taskId: Id; name: string; mime: string; size: number; blob: Blob }
interface Outbox { id: number; entity: 'task' | 'event'; entityId: Id; op: 'upsert' | 'delete'; attempts: number; lastError?: string; createdAt }
interface SyncState { key: 'google'; calendarId: string; scheduleCalendarId?: string; syncToken?: string; lastPullAt?: ISODateTime }
interface Profile { ...user-profile.yaml как JSON... }
interface FocusSession { id; taskId?; startedAt; endedAt; kind: 'work' | 'break'; completed: boolean }  // v2
```

**Правила домена (чистые функции, покрыты тестами):**
- `deadlineTone(due, now, tz)` → `overdue | today | week | later | none`
  (🔴/🟠/🟡/🟢 — всегда с текстом: «Просрочено 2 дн.», «Сегодня», «До вс», «через 12 дн.»; цвет не единственный носитель смысла).
- `expandRules(rules, exceptions, range)` → экземпляры пар для видимого диапазона (парность от `semester.parityAnchor`).
- `freeWindows(day, classes, sacredHours)` → окна ≥ 45 мин для «Мой день» и умных подсказок.
- `calendarItems(range)` = `expandRules(...) ∪ tasks.slot ∪ events` — единый список для всех представлений.

Инварианты: `Task.due` и `Task.slot` независимы (дедлайн — «когда сдать», слот — «когда делать»); soft-delete везде; любая мутация задачи со `slot` пишет запись в `Outbox` в той же транзакции.

---

## 6. Потоки

### 6.1 Импорт расписания (`.ics` ЛЭТИ)

```
.ics → ical.js (parse, unfold) → normalize/leti.ts → detectStreams → ImportPreview UI → db
```
Квирки конкретной выгрузки (проверено на `calendar-group-5382.ics`, 47 VEVENT):
- нет `VTIMEZONE`/`TZID`, времена «плавающие» → трактуем в `Europe/Moscow`;
- `RRULE:...;UNTIL=20261230T120000+00:00;` — UNTIL со смещением нарушает RFC 5545,
  библиотеки могут падать → нормализатор режет смещение до `UNTIL=20261230T120000Z`;
- `SUMMARY` = `КОД (Лек|Пр|Лаб)`; `DESCRIPTION` = `аудитория, Преподаватель\nПолное название[\nФорма обучения: …][\n\nКомментарий: …]`;
- `Комментарий: с 8.50` → `actualStart` (пара по сетке 08:00, фактически 08:50);
- `Форма обучения: Онлайн-курс | Дистанционная` → `online`, аудитории нет → в UI «ссылка/онлайн», без «дорога в универ»;
- `Преподаватель не назначен` → `teacher = null`;
- чередование `INTERVAL=2` с разными `DTSTART` → парность 1/2 от понедельника первой учебной недели (2026-08-31);
- **6 наложений в пятницу** — параллельные потоки (СГМАиА/Коптелов, ПРМАиА/Железняк, ММА/Михеев; ТФКП у двух преподавателей). Импорт не выбирает сам: показывает группы конфликтов и просит отметить свой поток; невыбранные правила сохраняются с `enabled=false` (можно передумать).

Seed уже собран: [`data/schedule/leti-5382-2026-autumn.json`](../data/schedule/leti-5382-2026-autumn.json), сетка — [`data/schedule/README.md`](../data/schedule/README.md).

### 6.2 Задача → календарь

Создание/правка задачи с `slot` (или dnd на слот времени) → запись в `tasks` + `Outbox`
в одной транзакции → live-query календаря перерисовывает сразу (optimistic) → sync-engine
дренирует Outbox в фоне. Без Google — на этом всё, состояние «Локальный календарь».

### 6.3 Google Calendar (OAuth 2.0 + двусторонняя синхронизация)

```
[Подключить] → GET /api/google/auth ─► accounts.google.com (PKCE S256, state, access_type=offline, prompt=consent)
            ◄─ GET /api/google/callback?code&state → обмен кода → {refresh_token, access_token}
               → AES-256-GCM(refresh_token) → Set-Cookie aurum_g (httpOnly, Secure, SameSite=Lax, 180d)
               → redirect /settings?google=connected
```
- Scope минимальный: `calendar.events` + `calendar.calendarlist.readonly`.
- Route Handlers — тонкий прокси: расшифровать cookie → (при необходимости) refresh → вызвать Google → вернуть JSON. Сервер **не хранит** ни токенов, ни данных.
- **Push:** `Outbox` → `POST/PATCH /api/google/events` c `If-Match: etag`; событие несёт `extendedProperties.private.aurumId` (повторная привязка после потери локальных данных). `412` → pull конкретного события → правило: побеждает более поздний `updated`; локальная правка после удалённой — локальная.
- **Pull:** `events.list(syncToken)` при открытии/фокусе/восстановлении сети и раз в N минут; `410 Gone` → полный ресинк (`timeMin = now − 30d`). События с `aurumId` → обновляют задачу; чужие → таблица `events`. Удалено в Google → задача **отвязывается** (`sync.google = undefined`, `slot` остаётся, бейдж «не в календаре»), не удаляется (D7).
- **Расписание в Google:** по желанию, в отдельный вторичный календарь «Aurum · ЛЭТИ 5382» (RRULE-события), чтобы не дублировать уже существующую подписку на `.ics` ЛЭТИ. Спрашиваем при онбординге.
- Повторяющиеся задачи → RRULE-событие; исключения экземпляров — v1.

### 6.4 Fallback без Google (идентичный UX)

`SyncAdapter { connect(); push(outbox); pull(); status() }` — `GoogleAdapter` и `LocalAdapter`.
Локальный: те же экраны, тот же статус-бейдж («локально»), экспорт `.ics` (задачи и/или
расписание), импорт любого `.ics`. Подписка по `webcal://` невозможна без сервера — это
честное ограничение, а не скрытое.

### 6.5 Офлайн / PWA

Serwist: precache оболочки, `NetworkFirst` для `/api/*`, очередь Outbox переживает
перезагрузку (это таблица в IndexedDB). `navigator.storage.persist()` + подсказка «Установить»
— защита от вычистки хранилища (Safari чистит неустановленные PWA через 7 дней бездействия).
Бэкап: экспорт всего в JSON одним нажатием.

---

## 7. Безопасность и приватность

- `client_secret`, ключ шифрования — только в env сервера; refresh-токен — только в httpOnly-cookie в зашифрованном виде; access-токен — в короткоживущей зашифрованной cookie (≤ 55 мин).
- PKCE + `state` (cookie, одноразовый) → защита от CSRF/подмены кода. Отключение = удалить cookie + `revoke` токена у Google.
- CSP: `default-src 'self'`; без сторонней аналитики и шрифтов с CDN (шрифты self-hosted, `font-display: swap`).
- Вложения — `Blob` в IndexedDB, никуда не отправляются; лимит 25 МБ/файл с предупреждением о квоте.
- Google-события чужих людей (source='google') не пересылаются никуда, кроме обратно в Google по явному действию пользователя.
- Известный гочча: OAuth-приложение в статусе **Testing** — refresh-токены живут 7 дней. Решение: перевести в **In production** (для личного использования экран «непроверенное приложение» допустим) — иначе переподключение раз в неделю.

---

## 8. Производительность, доступность, «стекло»

**Бюджеты:** LCP ≤ 1.8 с, INP < 200 мс, CLS < 0.05, 60 FPS на dnd и открытии модалок, JS первого экрана ≤ 180 КБ gz. Lighthouse ≥ 95 (perf/a11y/best-practices) — проверяется в CI на `/today` и `/calendar`.

**Правило дозирования стекла (проверяемое):** класс `.glass` только у `Surface variant="glass"`; на экране одновременно ≤ 3 стеклянных поверхностей (sidebar, активный диалог/шит, одна акцентная карточка). Списки, сетка календаря, текстовые зоны — сплошные `surface-*`. Скрипт `gauntlet` считает `.glass` в DOM на каждом скриншоте и валит проверку при > 3. При `prefers-reduced-transparency` или слабом устройстве (`navigator.hardwareConcurrency ≤ 4` и mobile) — сплошной фолбэк без `backdrop-filter`.

**Motion:** только `transform`/`opacity`; `duration.fast 180ms / base 280ms`, `ease cubic-bezier(.22,1,.36,1)`; `layout`-анимации — для списков ≤ 50 элементов; списки > 100 — виртуализация (`@tanstack/react-virtual`). `prefers-reduced-motion` отключает всё, кроме fade ≤ 120 мс. «3D» = слои, тени, лёгкий параллакс на pointer (desktop only), 3D-иконки категорий — SVG/CSS-слои, не WebGL.

**A11y:** WCAG 2.1 AA: контраст ≥ 4.5:1 (посчитано: `#FAF7F2` на `#1A1614` = 16.8:1; `#E8A33D` на `#1A1614` = 8.3:1 и `#C9A227` на `#1A1614` = 7.4:1 — ок для текста-акцента в тёмной теме; **в светлой теме** `#C9A227` на `#F5E6D3` = 2.0:1 и `#E8A33D` на `#F5E6D3` = 1.8:1 — золото/янтарь там только как заливка с тёмным текстом `#2B2420` (7.1:1) или как декор, никогда как текст на бежевом — это первое правило в `tokens.json`), фокус-кольца, dnd с клавиатуры (dnd-kit), `aria-live` для завершений/синхронизации, полная навигация: `N` новая задача, `⌘/Ctrl+K` палитра, `G T/L/B/C` переходы, `J/K` по списку, `E` редактировать, `X` выполнить, `?` подсказка.

---

## 9. Инструменты: что из «MCP-контура» реально доступно здесь

| В промпте | Здесь и сейчас | Решение |
|---|---|---|
| Figma MCP | **Подключён** (коннектор claude.ai, 12.09) | **Источник дизайна** (D9 пересмотрено): переменные ← `tokens.json` (dark/light), библиотека компонентов, ключевые экраны; Frontend берёт `get_design_context`, Critic сравнивает `get_screenshot` макета со скриншотом реализации |
| Playwright MCP / Chrome DevTools MCP | Не настроены. Есть **встроенный браузер** (скриншоты, эмуляция 375/768/1280, консоль, сеть) + Playwright/Lighthouse в репо | Скриншоты и метрики — из репо-скрипта `npm run gauntlet`; визуальная критика — в браузере |
| Design Tokens MCP (custom) | — | `design/tokens.json` + генерация CSS + lint-правило в CI (D4) |
| Image Gen MCP | Нет | Иконки категорий — SVG-слои по палитре; если захочешь генерацию — отдельным шагом с твоим инструментом |
| Filesystem MCP | Нативно | — |
| Google Calendar MCP | Не нужен: интеграция живёт в самом приложении | Тестируем через приложение |
| Memory MCP | Файловая память проекта + `docs/decisions.md` (ADR-лог) | Каждое решение ревью — строка в decisions.md |
| Notion (не было в ТЗ) | **Подключён** (коннектор claude.ai, 12.09) | **Инженерный хаб**: зеркала docs/*, база «Модули · Gauntlet» со статусом итераций и находками критика; markdown в репо первичен, синк — `scripts/md2notion.py` |

`mcp-config.json` будет отражать **реальный** набор (файловая система, память, при желании — Figma/Playwright с инструкцией, как их включить), а не декоративный.

---

## 10. Gauntlet Loop — как исполняется на практике

Единица — **модуль** (например: TaskCard+DeadlineBadge; Calendar week grid + dnd; Мой день; Импорт расписания; Google sync).

1. **Propose** — `docs/modules/<module>.md`: сценарии, состояния (пусто / загрузка / ошибка / слишком много / длинные названия / нет прав), критерии приёмки, что не делаем.
2. **Build** — код + юнит-тесты домена.
3. **Critique** — `npm run gauntlet <module>`: vitest → Playwright-скриншоты (375/768/1280 × dark/light) → axe → Lighthouse → счётчик `.glass` → отчёт `docs/gauntlet/<module>/iter-N.md`. Я как Critic заполняю отчёт **конкретными** находками (число, скриншот, WCAG-критерий), а не «красиво/некрасиво».
4. **Refine** — правки по отчёту.
5. **Validate** — пороги пройдены → запись в `docs/decisions.md` («паттерн X работает, использовать повторно» / «Y отвергнуто, потому что…»).

Минимум 3 итерации, как ты просил, для 5 ядерных модулей. Цена честно: это ~15 полных циклов; для второстепенных модулей (настройки, экспорт) предлагаю 1–2 итерации — скажи, если хочешь 3 везде.

---

## 11. Roadmap (эскиз; полный Roadmap — отдельным документом после согласования)

| Этап | Содержание | Definition of Done |
|---|---|---|
| **MVP «работает для одного студента»** | Каркас + токены + тёмная тема; задачи (CRUD, подзадачи, приоритет, категория, теги, дедлайн-бейджи); импорт `.ics` с выбором потока; календарь день/неделя/agenda с dnd по слотам; Мой день; Список; экспорт `.ics`/JSON; PWA офлайн; хоткеи базовые; `LocalAdapter` | e2e зелёные; axe 0 critical; Lighthouse ≥ 90; сценарии из §1 проходят без сети |
| **v1 «синхронизация»** | Google OAuth + двусторонний sync; Доска; месяц; NLP quick-add (ru); напоминания (Notification API); вложения и превью ссылок; светлая тема + авто; повторяющиеся задачи; a11y-аудит | Lighthouse ≥ 95; INP < 200 мс; задача → Google ≤ 10 с; конфликт-тесты sync |
| **v2 «умное»** | Pomodoro + аналитика; утренний/вечерний обзор; умные подсказки по окнам и дедлайнам; таймлайн; аккаунт + Supabase-адаптер (sync между устройствами); push; при желании — canvas-представление | Профиль из `user-profile.yaml` реально меняет механики (тон напоминаний, вид по умолчанию, защита «священных» часов) |

**Статус после итерации 4 (2026-09-13).** MVP: всё ✓, кроме `SyncAdapter`-дренажа Outbox (Google отложен до OAuth-клиента). Из v1 сделано: NLP quick-add (ru, даты/время/приоритет/теги/повторы), напоминания (Notification API + тост), вложения, светлая тема (ручная), повторяющиеся задачи, месяц/день/agenda, фонды и настройки финансов, экспорт .xlsx, командная палитра, a11y 100 (Lighthouse) на 5 маршрутах. Не сделано из v1: Google sync, Доска, превью ссылок, авто-тема, прогноз/рассрочки, INP-замер; Lighthouse-перф ≥ 95 устойчиво не взят на /today и /finance (TBT на 4× CPU), см. `docs/gauntlet/iter-4.md`. 3D-акценты (CSS) добавлены вне плана по запросу.

**Статус после итерации 5 (2026-09-13).** + Доска Kanban, прогноз денежного потока и трекер рассрочки (из второй книги), Recharts лениво, сид в воркере, CSP/CI/пример сида и инструкция деплоя (`docs/deploy.md`). Из v1 не сделано: Google sync (ждёт OAuth-клиент), превью ссылок, авто-тема, INP-замер на деплое.

**Статус после итерации 6 (2026-09-13).** Закрыто всё из v1/v2, не требующее сервера: авто-тема, превью ссылок (фавикон + сервис), посещаемость, Pomodoro + аналитика, утренний/вечерний обзор и фокус дня, умные подсказки, таймлайн, замеры и фото прогресса. Остались: Google sync (OAuth-клиент), Web Push (нужен бэкенд), Supabase-синк между устройствами (v2, бэкенд), Lighthouse на деплое.

---

## 12. Риски

| Риск | Что делаем |
|---|---|
| Google OAuth в Testing → токены умирают через 7 дней | §7: статус In production; UI показывает «нужно переподключить» вместо тихого отказа |
| Квоты/лимиты Google Calendar API (≈ 500 req/100 с/пользователя) | Batch-дренаж Outbox, экспоненциальный backoff, coalescing правок одной задачи |
| Вычистка IndexedDB браузером | `storage.persist()`, установка PWA, экспорт JSON; в v2 — серверная копия |
| `backdrop-filter` на мобильных | Правило ≤ 3 + фолбэк + измерение FPS в gauntlet |
| Расписание меняется по ходу семестра (переносы, отмены) | Повторный импорт = diff по UID с показом изменений; `ClassException` для ручных правок |
| Разрастание скоупа (промпт описывает ~3 продукта) | Границы §1; всё вне MVP — в backlog, не в ветку |
| Критик и строитель — одна модель | Критика только измеримая (скриншот/число/критерий); чек-листы QA пишутся до кода |

---

## 13. Открытые вопросы (нужен твой ответ)

См. чат и `user-profile.yaml`. Кратко: (1) твой поток по пятнице; (2) подтверждение
local-first для MVP; (3) есть ли/будет ли OAuth-клиент Google; (4) референс-файл для
дизайна не приложен — идём по палитре из ТЗ?; (5) профиль (сон, «священные» часы, метод,
устройства, что бесит в текущих приложениях).

---

## 14. Дополнения v0.2 (по ответам пользователя, 2026-09-12)

**Подтверждено:** local-first MVP (D1); OAuth-клиента Google нет → v1 стартует в локальном режиме, `GoogleAdapter` пишется за интерфейсом, включается по env; поток B (Железняк), обе физкультуры реальные; референса нет — палитра из ТЗ, гармонизация на нашей стороне; Figma не используем — визуальная критика во встроенном браузере (скриншоты/консоль/эмуляция), разрешение на доступ к экрану принято к сведению, но не требуется.

**Новые требования и как они ложатся в архитектуру:**

| Требование | Решение |
|---|---|
| Метка «пойду / не пойду» для пар | `ClassAttendance { ruleId, date, status: 'going' \| 'skipping', note? }` — на экземпляр пары, не на правило. Переключатель `Segmented` в карточке пары («Мой день», календарь). «Не пойду» освобождает слот в `freeWindows()` и уводит пару в приглушённый стиль; статистика посещаемости по предмету — v1. Синхронизируется в Google как обновление описания события (v1). |
| График процента выполнения задач по подзадачам | Переносим механику «Планер дел» из Excel: `progress(task) = done / total` дочерних задач; без подзадач — 100 % при «Готово», иначе 0. Визуализация: `ProgressRing` в карточке, виджет «Прогресс целей» (bar) и «Подзадачи по статусам» (pie) на «Мой день» и в Списке. `Task.kind: task \| goal`, `Task.priority` = квадрант Эйзенхауэра A–D, `status += deferred`. |
| Финансовый планер целиком, в отдельном окне | Модуль `/finance` (Обзор · Транзакции · Бюджет · Фонды · Год · Настройки) с собственным layout, открывается в отдельном окне PWA или как раздел. Полная спецификация: [`modules/finance.md`](modules/finance.md). Импорт `.xlsx` в браузере (SheetJS), правила расчёта переносятся 1:1 и проверяются тестом на seed (`data/finance/planner-import.json`: 102 транзакции, суммы совпадают с Excel до рубля). Привычки и матрица Эйзенхауэра из листа «Планер дел» — в ядро задач. |

**Таблицы Dexie, добавленные к §5:** `classAttendance`, `finCategories`, `budgetPlans`, `transactions`, `sinkingFunds`, `finSettings`, `habits`, `habitChecks`. Схема ядра v1 включает всё сразу, чтобы не плодить миграции до первого релиза.

**Маршруты, добавленные к §4:** `app/(finance)/finance/{overview,transactions,budget,funds,year,settings}` — отдельный layout-группой, чтобы окно «Финансы» не тянуло сайдбар задач.

**Roadmap (уточнение):** MVP += метка посещения, прогресс по подзадачам, `/finance` (обзор, транзакции, бюджет, импорт xlsx). v1 += фонды, год, экспорт xlsx, привычки, матрица, прогноз денежного потока и трекер рассрочек (из второй книги).

**Замечено, не запрошено:** в рабочие папки добавлен проект `vibecode/massanabor` (Vite + React). Не трогаем, пока не будет явной задачи.
