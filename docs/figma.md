# Figma — состояние и ledger

Файл: **Aurum — Design System** — https://www.figma.com/design/gPaueILCl3hhyXcYYvUh3A
План: Starter (ограничения: 1 режим на коллекцию → две коллекции Color · Dark / Color · Light; 3 страницы; лимит вызовов MCP).

## Страницы
| Страница | id | Содержимое |
|---|---|---|
| Foundations | `0:1` | `4:124` Foundations · Dark (64 свотчей, привязаны к переменным) · `4:370` Foundations · Light · `5:2` Typography / Depth / Space |
| Components | `4:122` | см. ниже |
| Screens | `4:123` | пусто (следующий шаг: «Мой день» 1280 и 375) |

## Переменные (236)
`Primitives` (77, скрытые) · `Color · Dark` (64) · `Color · Light` (64) · `Space` (19: space/*, radius/*, layout/*) · `Typography` (12: size/*, family/*).
Все семантические — с scopes и WEB code syntax `var(--…)`, 1:1 с `app/styles/tokens.css`. Синк: `node scripts/figma-variables-payload.mjs` → `scripts/figma-variables-scripts.mjs` → 4 вызова `use_figma` (идемпотентно по имени).

Стили: текстовые 12 (Display/3xl…Mono/sm), эффекты 8 (Shadow/1-3, Shadow/Glow, Shadow/Light-1-3, Glass/Blur-24).

## Компоненты (страница Components)
| Компонент | id | Варианты / свойства |
|---|---|---|
| Chip / Category | `5:113` | Category = study · personal · work · projects · finance · health; TEXT Label |
| Badge / Deadline | `5:129` | Tone = overdue · today · week · later · none; TEXT Label |
| Segmented / Attendance | `5:145` | State = unset · going · skipping |
| Progress / Ring | `5:166` | Value = 0 · 33 · 50 · 67 · 100 (100 — золото) |
| Button | `5:173` | Variant = primary · secondary · ghost; TEXT Label |
| Card / Task | `5:174` | TEXT Title; инстансы Chip, Badge, Ring |
| Tile / KPI | `5:190` | TEXT Label / Value / Hint |
| Card / Class | `5:243` | State = default · now · skipped; TEXT Course/Start/End/Meta/KindLabel; инстанс Segmented |

## Синк v0.4 «Noir» (2026-09-17)

Через MCP успели только **Primitives** (88 переменных: +21, ~67, удалено 10 золотых) — дальше сработал лимит вызовов Starter-тарифа (два-три вызова в сутки).
Остальное упаковано в **локальный плагин** `figma-plugin/` — он выполняет тот же Plugin-API код без MCP и без токенов:

1. Figma (desktop) → открыть файл «Aurum — Design System» → Plugins → Development → **Import plugin from manifest…** → `figma-plugin/manifest.json`.
2. Запустить «Aurum · Sync (Noir)» → **▶ Всё по порядку**. Шаги идемпотентны:
   - 1 · Переменные: Primitives / Color · Dark / Color · Light (74 семантики, алиасы на примитивы, scopes, WEB `var(--…)`, удаление gold/*), Space (+ `layout/rail`, `layout/list-pane`), Typography.
   - 2 · Починка схлопнутых `Card / Task`, `Tile / KPI`, `Card / Class` (sizing → hug).
   - 3 · Компоненты Noir: `Noir · Avatar / Category` (10 вариантов), `Row / List` (default/active), `Rail / Item` (default/active/badge), `Pane / Header`, `Badge / Count` — все заливки привязаны к переменным.
   - 4 · Экраны: «Мой день · 1280» (рельса · лента дня · герой + подсказки + обзор + KPI на обоях), «Мой день · 375» (список + нижняя навигация), «Список · 1280» (строки + карточка задачи со связями).
   - 5 · Foundations · Noir: свотчи по группам, привязанные к переменным.
3. Пересборка после правки токенов: `npm run figma:plugin` (payload из `design/tokens.json` → `figma-plugin/code.js`).

Иконки в аватарах/рельсе — плейсхолдеры (скруглённые квадраты): в коде это lucide, в Figma их надо заменить на иконки из Community-набора Lucide один раз руками (или через MCP, когда лимит отпустит).

## Backlog
- [ ] Заменить плейсхолдеры иконок на Lucide (Community → Lucide Icons) в `Noir · Avatar / Category`, `Rail / Item`.
- [ ] Code Connect: `Row / List` → `components/shell/TwoPane.tsx#Row`, `Rail / Item` → `components/shell/Rail.tsx`, `Pane / Header` → `TwoPane.tsx#PaneHeader`, `Noir · Avatar / Category` → `components/ui/Avatar.tsx`.
- [ ] Экраны «Календарь · неделя», «Доска» (со связями), «Финансы · Обзор», «Спорт · Сегодня» — через плагин (добавить шаги) или MCP.
