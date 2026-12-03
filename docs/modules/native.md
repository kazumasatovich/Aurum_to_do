# Aurum для Windows, macOS и Android

Зачем: данные живут в IndexedDB того браузера, где открыт `localhost` — профиль браузера или вкладки Claude Desktop может очищаться, и «память заданий» пропадала. У нативной оболочки свой профиль: Windows — `%APPDATA%\Aurum`, Android — песочница приложения `ru.aurum.planner`. Переживают перезапуск, обновление приложения и перезагрузку.

## Как устроено

Настольные приложения и Android используют один статический экспорт Next.js. Команда `npm run build:native` создаёт его в `out/`.

| Цель | Оболочка | Откуда страницы | Где данные | Ментор |
|---|---|---|---|---|
| Веб (`npm run dev`, Vercel) | Next-сервер | `/` | IndexedDB браузера | `/api/mentor`, ключ в `.env.local`, знания из `claude/` |
| Windows | Electron (`desktop/`) | `app://aurum/…` из `desktop/app` (копия `out/`) | `%APPDATA%\Aurum` | прямой вызов `api.anthropic.com`, ключ и `.md` — в IndexedDB устройства |
| macOS | Electron (`desktop/`) | `app://aurum/…` | `~/Library/Application Support/Aurum` | то же |
| Android | Capacitor (`android/`) | `https://localhost/…` из assets | `/data/data/ru.aurum.planner` | то же |

Платформа определяется в `lib/native.ts`: Electron кладёт `window.aurumNative` через preload, Capacitor — `window.Capacitor`. От неё зависят: транспорт ментора (`lib/mentor/client.ts`), регистрация service worker (в нативных сборках не нужна), корневой редирект (`/` → `/today` на клиенте, потому что Capacitor отдаёт `index.html` на любой путь без расширения).

Ментор в нативных сборках: панель «Ключ и знания» (`components/mentor/MentorSetup.tsx`) — ключ `sk-ant-…` и файлы `mentor.md`, `roadmap.md`, `track-state.md`, … загружаются кнопкой и хранятся в `settings` (`mentor.apiKey`, `mentor.knowledge`). Сборка запроса общая с сервером — `lib/mentor/prompt.ts` (`buildSystem`, `buildParams`, `parseResponse`).

## Сборка

```bash
npm run dist:win        # → dist/windows/Aurum-Setup-<v>.exe (установщик) и Aurum-<v>-portable.exe
npm run dist:mac        # → dist/macos/Aurum-<v>-universal.dmg для Apple Silicon и Intel
npm run dist:android    # → dist/android/Aurum-<v>.apk (release, подписан локальным ключом)
npm run dist            # Windows и Android
```

Сборка DMG выполняется на Mac с Node.js 22.12+ после `npm ci`. В GitHub Actions процесс **Desktop installers** собирает один экспорт из чистого репозитория и упаковывает его для обеих настольных платформ. Установщики доступны в артефактах запуска.

Среда сборки для остальных платформ

- Windows: ничего кроме Node — `desktop/` ставит Electron и electron-builder сам (`npm install` в `desktop/`; если npm заблокировал postinstall — `node desktop/node_modules/electron/install.js`).
- Android: JDK 21 и Android SDK. `npm run toolchain:android` ставит их без прав администратора в `%LOCALAPPDATA%\Aurum\toolchain\jdk-21` и `%LOCALAPPDATA%\Android\Sdk` (platform-tools, platforms 35/36, build-tools 35/36), принимает лицензии. Gradle 8.14 скачает wrapper при первой сборке (~10 минут). Уже стоят Android Studio/JDK — задай `JAVA_HOME`/`ANDROID_HOME`, скрипт их уважает.

Флаги: `--skip-web` (не пересобирать `out/`), `--smoke` (Windows: запустить Electron без окна и проверить, что IndexedDB на месте), `--debug` (Android: `assembleDebug`).

Версия берётся из корневого `package.json` → `desktop/package.json`, `versionName`/`versionCode` (`major*10000 + minor*100 + patch`).

## Подпись Android

Первая сборка создаёт `android/keystore/aurum-release.jks` и `keystore.properties` со случайным паролем (папка в `.gitignore`). Один ключ = одно приложение: обновление поверх установленного APK встанет только с тем же ключом. Потерял ключ — удаляй приложение и ставь заново (данные пропадут, поэтому сначала Настройки → «Скачать бэкап ZIP»).

## Установка

- На Mac откройте DMG, перенесите **Aurum** в **Программы** и запустите оттуда. Приложение использует локальную подпись ad hoc. Если Gatekeeper запросит подтверждение разработчика, откройте **Системные настройки → Конфиденциальность и безопасность → Все равно открыть**. [Справка Apple](https://support.apple.com/ru-ru/102445)
- Windows: `Aurum-Setup-<v>.exe` — обычный установщик (папка на выбор, ярлык на рабочем столе); `Aurum-<v>-portable.exe` — без установки. SmartScreen предупредит «неизвестный издатель» (нет сертификата подписи кода) — «Подробнее → Выполнить в любом случае».
- Android: скопировать `.apk` на телефон (кабель, Telegram «Избранное», диск), открыть, разрешить установку из этого источника. Минимум Android 7 (API 24).

## Перенос данных из браузера

Штатно: в браузере Настройки → Данные → «Скачать бэкап ZIP» (задачи, расписание, финансы, привычки, тренировки, помидоры и вложения), в приложении Настройки → Данные → «Восстановить». Ключ API Ментора остаётся на устройстве. Старые JSON-копии тоже можно восстановить: они заменяют только таблицы из копии и сохраняют местные вложения.

Без браузера (он закрыт, профиль потерян, или просто быстрее): база IndexedDB лежит в профиле Chromium-браузера — `…\User Data\Default\IndexedDB\http_localhost_3210.indexeddb.leveldb` (Chrome — `%LOCALAPPDATA%\Google\Chrome`, Yandex — `%LOCALAPPDATA%\Yandex\YandexBrowser`, Edge — `%LOCALAPPDATA%\Microsoft\Edge`). Каждый порт — отдельный origin и отдельная база: `localhost:3000` и `localhost:3210` не видят друг друга — именно так «пропала память заданий» после `npm run dev` на другом порту.

```bash
npm run desktop:dump-browser -- "<путь к …leveldb>" backup.json   # читает копию LevelDB (ccl_chromium_reader), берёт последнюю живую версию каждой записи
npm run desktop:restore -- backup.json                            # пишет в профиль %APPDATA%\Aurum (приложение должно быть закрыто); --profile <папка> — другой профиль
```

`dump-browser` требует `python -m pip install git+https://github.com/cclgroupltd/ccl_chromium_reader`. Undefined-поля V8 выбрасываются (иначе они превращаются в `{}` и роняют рендер), старые версии записей и удалённые — отбрасываются по seq LevelDB.

## Проверено

- `AURUM_SMOKE=1 electron .`: страница `app://aurum/today` грузится, `window.aurumNative.platform === "windows"`, 15 задач сида в IndexedDB, `navigator.storage.persisted() === true`, счётчик запусков в localStorage растёт между перезапусками — профиль `%APPDATA%\Aurum` сохраняется.
- Свежий профиль сидится как мигрированная база: сентябрь из выписки, без июля/августа (`ensureSeeded` вызывает `applyBankSeptember`), — проверено smoke на пустом профиле (83 операции, план 2026-09).
- 18.09: данные пользователя из Yandex Browser (`localhost:3210`, 31 задача, 85 операций, план сентябрь–ноябрь, счета, привычки, тренировка) перенесены в `%APPDATA%\Aurum` через `dump-browser` + `restore`; проверены экраны /today, /list, /finance.
- APK собран `assembleRelease`, подписан локальным ключом; на реальном устройстве/эмуляторе на этой машине не запускался (нет эмулятора).

## Ограничения

- Нет автообновления: новая версия — пересобрать и переустановить (данные остаются).
- Уведомления: Windows — системные через Electron; Android WebView не даёт `Notification` API — напоминания приходят тостами, пока приложение открыто.
- Exe не подписан сертификатом — SmartScreen. Сертификат кода стоит денег; для личного использования не нужен.
