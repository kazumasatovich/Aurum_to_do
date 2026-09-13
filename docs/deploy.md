# Деплой Aurum

Приложение local-first: данные живут в IndexedDB браузера, серверу нужны только статика и заголовки.
Никаких переменных окружения и секретов для MVP нет.

## Vercel (рекомендуется, 3 минуты)
1. vercel.com → **Add New… → Project → Import** `kazumasatovich/Aurum_to_do`.
2. Framework: Next.js (определится сам). Build `npm run build`, install `npm ci` — оставить по умолчанию.
   `prebuild` сам подставит `data/finance/planner-import.example.json`, если личного `planner-import.json` нет в репозитории (он в `.gitignore`), соберёт токены и воркер сидирования.
3. **Deploy**. Каждый push в `main` = новый деплой; PR = preview-URL.

Что получите на HTTPS-домене Vercel:
- PWA: «Установить приложение» в Chrome/Android; офлайн-оболочка через `public/sw.js`.
- Системные уведомления (Notification API) — работают, пока Aurum открыт или установлен как PWA.
- Заголовки безопасности из `next.config.ts`: CSP (`default-src 'self'`, без внешних скриптов), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS в production.
- Финансы открываются в отдельном окне (`window.open("/finance")`) — на том же домене, CSP это разрешает.

Личные данные: чтобы продакшен сидировался **вашим** планером, а не примером, положите `planner-import.json` в приватный репозиторий или задеплойте из локальной папки (`npx vercel --prod` — файл попадёт в сборку, но не в git). Иначе импортируйте `.xlsx` в приложении после первого запуска.

## Lighthouse на деплое
На Vercel гонка «JS против первой отрисовки», которая портит simulate-режим на localhost, исчезает (реальная задержка сети). Запуск:
```bash
node scripts/lighthouse.mjs https://<ваш-домен>.vercel.app mobile
```

## CI (GitHub Actions)
`.github/workflows/ci.yml` на каждый push/PR: `typecheck → lint → test → build → gauntlet` (Playwright + axe на production-сборке, скриншоты и `report.jsonl` — артефакт). Тесты, привязанные к цифрам Excel, автоматически пропускаются на примере сида.

## Google Calendar (v1, когда будет OAuth-клиент)
Потребуются `NEXT_PUBLIC_GOOGLE_CLIENT_ID` и redirect URI `https://<домен>/oauth/callback` в Google Cloud Console (статус приложения **In production**, иначе refresh-токены живут 7 дней). `connect-src` в CSP уже включает `googleapis.com`.
