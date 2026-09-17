# claude/ — знания ментора

Папка, которую читает окно «Ментор» (`/mentor`) при каждом запросе. Всё, кроме этого README, в `.gitignore` — это личные материалы.

| Файл | Что это | Откуда |
|---|---|---|
| `mentor.md` | метод менторских сессий (контракт, приёмы, ритуалы) | скилл `mentor-slava` |
| `failure-patterns.md` | каталог повторяющихся ошибок | `mentor-slava/references` |
| `roadmap.md` | план обучения по месяцам | скопировать из `MyPyStudyPlatform/claude/roadmap.md` |
| `track-state.md` | текущий тикет, долги, что стоит | скопировать из `MyPyStudyPlatform/claude/track-state.md` |
| `context.md` | кто ты и как объяснять | необязательно |
| `journal-mistakes.md`, `journal-questions.md` | журналы | необязательно |

Чего нет — ментор пропускает, но скажет об этом в первом ответе. Файлы читаются с диска при каждом запросе, так что достаточно обновить их и задать новый вопрос.

Ключ API — в `.env.local` в корне проекта: `ANTHROPIC_API_KEY=sk-ant-…` (модель по умолчанию `claude-opus-5`, переопределяется `AURUM_MENTOR_MODEL`). Ключ не покидает dev-сервер: запрос к Anthropic делает `app/api/mentor/route.ts`, браузер его не видит.
