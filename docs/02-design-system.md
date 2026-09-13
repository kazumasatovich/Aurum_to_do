# Aurum — Design System (v0.1)

Источник правды — [`design/tokens.json`](../design/tokens.json) → генерируется `app/styles/tokens.css`
(`npm run tokens`). Всё ниже — правила применения, не значения.

## 1. Палитра и роли

| Роль | Dark (по умолчанию, профиль: `theme: dark`) | Light |
|---|---|---|
| Фон страницы | `bg1 #1A1614` на подложке `bg0 #0F0D0B` (лёгкий радиальный градиент из угла, янтарь 4 %) | `bg1 #FAF7F2` на `bg0 #F5E6D3` |
| Поверхности | `surface1 → surface3` ступенями +4 % светлоты; без чистого серого — всегда тёплый подтон | белый → бежевый |
| Акцент действия | `amber #E8A33D`, текст на нём `#1A1614` | заливка amber + текст `#2B2420`; **акцентный текст** — `accentText #8A540A` |
| Благородный акцент | `gold #C9A227` — KPI-цифры, «золотые» состояния (выполнено 100 %, streak), тонкие линии-разделители 1px | только заливка/декор; текст — `goldText #7A5E0F` |
| Вторичный | `beige #F5E6D3` — подписи, чипы категорий «Учёба», иллюстративные плоскости | surface2 |
| Семантика | dangerFg/Bg, warningFg/Bg, cautionFg/Bg, okFg/Bg, infoFg/Bg | те же роли, темнее для текста |

Дедлайны: 🔴 `danger` просрочено · 🟠 `warning` (= amber) сегодня · 🟡 `caution` на этой неделе · 🟢 `ok` впереди.
Бейдж = цвет + текст + иконка, никогда только цвет. Янтарь совпадает с «сегодня» намеренно: «сегодня» — главный акцент продукта.

Категории (chip + точка + 3D-иконка): Учёба amber · Личное sage · Работа dusty-blue · Проекты plum · Здоровье green · Финансы gold · Дом terracotta · Семья lilac · Отдых straw. В light для текста используется `ink`-вариант.

## 2. Стекло — дозированно

`Surface variant="glass"` = `background: glassBg; backdrop-filter: blur(24px) saturate(140%); border: 1px glassBorder; ::before` — `glassHighlight` (диагональный блик 135°, 10 % → 2 %, с каплей янтаря).
Разрешено: **сайдбар, диалог/шит, одна hero-карточка** (например, «Сейчас: пара ТФКП · 13:40–15:10»). Запрещено: строки списков, сетка календаря, таблицы, текстовые зоны, вложенное стекло.
Фолбэк `glassFallback` (сплошной): `prefers-reduced-transparency`, `backdrop-filter` не поддерживается, мобильный + `hardwareConcurrency ≤ 4`.
Проверка: `npm run gauntlet` считает `.glass` в DOM каждого скриншота (`≤ 3`).

## 3. Глубина и «3D»

Три уровня тени (`shadow.1–3`) — тёплые (чёрный + 4–10 % янтаря), никаких холодных серых теней. Карточка задачи: `surface1` + `shadow.1`; при hover — `translateY(-1px)` + `shadow.2`; при drag — `shadow.3` + `rotate(1.5deg)`.
Параллакс на pointer только на desktop: наклон ≤ 4°, сдвиг ≤ 6px, отключён при `prefers-reduced-motion`.
3D-иконки категорий — SVG из 3 слоёв (тень, тело с градиентом amber→gold, блик) 24/32/48px; не растровые, не WebGL.

## 4. Motion

`fast 180ms` — hover/press/переключатели · `base 280ms` — появление карточек, открытие панелей · `slow 420ms` — переход представлений, модалки.
Кривая `out cubic-bezier(.22,1,.36,1)`; для drop/settle — spring (380/32). Только `transform` и `opacity`.
`layout`-анимации (motion) — для списков ≤ 50 элементов; свыше — без layout, виртуализация.
`prefers-reduced-motion`: всё → fade ≤ 120ms, параллакс/spring выключены.
Микровзаимодействия, которые обязательны: завершение задачи (галочка рисуется 280ms + кольцо прогресса подрастает), перетаскивание в слот календаря (слот подсвечивается `accentSoft`), «пойду/не пойду» (сегмент переключается пружиной), сохранение транзакции (строка «влетает» в журнал, KPI-цифра «перекручивается»).

## 5. Типографика

Заголовки и KPI — Manrope 600/700, `tracking -0.02em`. Текст — Inter 400/500. Даты, время, суммы — `font-variant-numeric: tabular-nums lining-nums`. Суммы: `12 924 ₽` (неразрывный тонкий пробел разрядов, знак валюты после числа). Время: `13:40`. Дни: «Пн 14 сент.».
Шкала: xs 12 · sm 13 · md 15 (базовый) · lg 17 · xl 20 · 2xl 24 · 3xl 30 · kpi 34 · 4xl 40. Шрифты self-hosted (`/public/fonts`), `font-display: swap`.

## 6. Компоненты (ядро)

`Surface` (solid|glass, elevation) · `Button` (primary amber / secondary surface / ghost / danger; размеры sm/md; loading) · `IconButton` · `Chip` (категория, тег, фильтр) · `DeadlineBadge` · `ProgressRing` (подзадачи, фонды) · `ProgressBar` · `Segmented` (пойду / не пойду; день / неделя / месяц) · `Checkbox` (анимированная галочка) · `Input`, `Textarea`, `Select`, `DatePicker`, `TimePicker` · `Dialog`, `Sheet` (mobile bottom sheet) · `Popover`, `Tooltip` · `Toast` + `aria-live` · `CommandPalette` (⌘K) · `Kbd` · `EmptyState` · `Skeleton` · `Table` (плотная, sticky header) · `KpiTile` · `Chart*` (Doughnut, Bar, Pie, Line; всегда с текстовой альтернативой).

## 7. Доступность

Фокус-кольцо 2px `focus` + 2px offset на всех интерактивных элементах; порядок табуляции = визуальный; dnd с клавиатуры (Space — взять, стрелки — двигать, Enter — положить, Esc — отмена, анонс в `aria-live`); минимальная цель касания 44×44; контраст: см. `$contrast` в токенах; иконки без текста — `aria-label`; диаграммы — `role="img"` + `aria-describedby` на таблицу-альтернативу.

## 8. Диаграммы

Палитра `chart.1–6` по порядку серий; группы бюджета фиксированы: обязательные blue, переменные amber, сбережения green, доходы gold, план — полупрозрачный контур. Сетка `chart.grid`, подписи `textMuted`, tooltip на `surface3`. Doughnut «выполнение дела» — кольцо с центральным `XX %` (Manrope kpi). Bar «план против факта» — план контуром, факт заливкой. Правила детально — при реализации по skill `dataviz`.
