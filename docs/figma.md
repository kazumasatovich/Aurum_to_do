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

## Backlog (не сделано из-за лимита MCP-вызовов Starter, 13.09)
- [ ] `Card / Task`, `Tile / KPI`, три варианта `Card / Class`: высота схлопнулась до 10px — `resize()` сбросил sizing mode. Фикс: выделить → Auto layout → вертикально «Hug contents» (или скрипт: `counterAxisSizingMode = 'AUTO'` / `primaryAxisSizingMode = 'AUTO'`).
- [ ] Страница Screens: «Мой день» desktop 1280 / mobile 375 из инстансов компонентов; «Календарь · неделя»; «Финансы · Обзор».
- [ ] Code Connect: сопоставить компоненты с `components/**`.
- [ ] Синк переменных (tokens v0.2.2): light-fg для danger/ok/warning/caution/info/accentText/focus, dark textSubtle/dangerFg, категория `category/other` (+`-ink`, `-fill`) и новая палитра `chart/*` (OKLCH) — перегнать `npm run figma:payload` → 4 вызова `use_figma` после сброса лимита.

Правило пайплайна: реализация в коде сверяется с этими компонентами (`get_design_context` по id); визуальные расхождения фиксируются в `docs/gauntlet/`.
- [ ] Синк переменных v0.3.0: `nebula/plasma/ember/comet/star` (fg/bg, dark/light), `--nebula` градиент; обновить Foundations после сброса лимита MCP.
- [ ] v0.4 «Noir»: пересобрать Foundations (чёрный/красный/маджента, без золота), компоненты Row/Rail/PaneHeader, экраны трёхпанельного шелла — после сброса лимита MCP.
