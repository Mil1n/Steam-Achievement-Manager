# Личный игровой дневник

Независимый локальный инструмент `tools/gaming_diary.py` строит таблицу игровых сессий и статистику по вручную внесённым пользователем данным. Он не использует Steam, не меняет достижения, аккаунты или права владения и не собирает данные других игроков.

Создайте свой CSV в UTF-8 со столбцами (пример с вымышленными играми):

```csv
date,game,minutes,notes
2026-01-02,Sample Game,45,Practice
2026-01-03,Sample Game,30,Finished a level
2026-01-04,Another Game,60,Co-op
```

```powershell
py tools/gaming_diary.py sessions.csv --output diary.html
py tools/gaming_diary.py sessions.csv --from 2026-01-01 --to 2026-01-31 --output january.html
cd tools
py -m unittest -v test_gaming_diary.py
```

Диапазон дат включительный. Отчёт выводит число сессий, игр и игровых дней, общее время, рейтинг по минутам и журнал заметок. Файл остаётся на устройстве; не публикуйте приватные заметки. Внешние запросы, Steam API, авторизация и любые изменения аккаунта отсутствуют. Python 3.10+ без пакетов.
