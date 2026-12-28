# SAM Gaming Studio · MIL1N

**Независимый локальный игровой журнал**. Открывает только собственные записи пользователя. Не подключается к Steam, не запрашивает пароль или SteamID, не меняет достижения, игровое время, статистику, лицензии, аккаунт или настройки основного SAM.

## Запуск

Распакуй ZIP целиком, затем открой `index.html` в Chrome, Edge или другом современном браузере. На Windows можно дважды нажать `start_studio.bat`. Python, .NET, Steam и интернет не нужны.

Браузер сохраняет записи в своём локальном хранилище для адреса/пути приложения. Некоторые браузеры ограничивают это для локальных файлов: в таком случае появится предупреждение, а данные сохраняются только до закрытия страницы. Демо содержит вымышленные данные и не меняет реальный журнал. Регулярно выгружай JSON. Файл резервной копии может содержать личные заметки; не публикуй его.

## Возможности

| Раздел | Что умеет |
| --- | --- |
| Обзор | Время по дням, топ игр, учтённые достижения, редкость и цели. |
| Библиотека | Бэклог, поиск, избранное, заметки и ручные счётчики завершения. |
| Достижения | Чек-листы реально полученных достижений, даты, введённый вручную процент редкости, цели со сроками. |
| Дневник | Запись и редактирование сессий, календарь, агрегирование по дням, неделям и месяцам. |
| История | Локальные снимки, сравнение времени, статусов и счётчиков, резервная копия JSON и импорт CSV. |
| Карточка игрока | PNG с псевдонимом (по желанию), сводной статистикой и необязательным названием самой активной игры. |

Ручные игровые счётчики и чек-листы независимы: проценты показывают только внесённые данные, а не официальное состояние всей библиотеки Steam.

### Перенос старого дневника

В «История прогресса» выбери CSV с заголовком `date,game,minutes,notes` (включая данные прежнего `gaming_diary.py`). Проверь предварительный результат и подтверди добавление. Совпадающие записи пропускаются. Для переноса всех данных используй JSON: импорт проверяет структуру и заменяет профиль только после подтверждения.

### Проверка

```bash
node --test studio.test.js
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node studio.browser.test.cjs
```

Тесты используют вымышленные игры и локальные файлы. Браузерный сценарий открывает `index.html` напрямую, проверяет шесть разделов, сохранение, перенос данных, PNG, адаптивность и отсутствие внешних запросов.

## English

SAM Gaming Studio is a standalone, offline journal for manually recorded personal game sessions, achievement checklists, completion counters, goals, progress snapshots and a downloadable player card. Open `index.html` in a modern browser. No Steam client, credentials, API requests, account writes, or installation are required. The UI is currently Russian. Keep JSON backups private and confirm replacement before restoring. Existing SAM binaries and upstream licenses remain unchanged.

## License

© 2026 Mil1n. Original independent additions in this directory are identified under [Mil1n's separate use-only license scope](https://github.com/Mil1n/Steam-Achievement-Manager/blob/master/LICENSE-MIL1N.md), only to the extent Mil1n holds copyright. The original SAM project and its third-party components keep their existing licenses. The distributed ZIP includes both notices.
