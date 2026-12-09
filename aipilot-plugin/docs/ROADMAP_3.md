# AI Pilot: языковой контракт, интерфейс и общий сервер

## План

1. **Язык и жёсткая инструкция**
   - настройка `ru` / `en` / `auto`;
   - HARD REQUEST CONTRACT в каждом запросе AI Pilot;
   - язык применяется к ответам и пользовательским результатам задач;
   - выбор языка в панели и в настройках плагина.
2. **Интерфейс пилота**
   - пиксельная анимация дирижёрской палочки над пользовательским запросом;
   - кнопка Agent view на самом запросе;
   - вкладка History со всеми запросами;
   - исправленные вкладки, язык и сервер в настройках.
3. **Общая история на сервере**
   - отдельный `server.js` с SQLite;
   - настройки IP, порта, токена и имени устройства;
   - синхронизация истории с нескольких компьютеров;
   - уникальные `device_id` / `request_id`, идемпотентная запись;
   - lease-аренда запуска, чтобы одинаковый запуск не стартовал на двух устройствах.
4. **Проверка**
   - API/слоты/бандл;
   - сервер: health, history, acquire/conflict/release;
   - плагин: сохранение сервера, sync, локальная+удалённая история, 401;
   - language contract.

## Статус

- [x] Язык и HARD REQUEST CONTRACT
- [x] Анимация запроса и Agent view
- [x] Вкладка History и настройки интерфейса
- [x] Сервер, настройки IP/порта/токена, sync
- [x] Аренда запусков и разделение по устройствам
- [x] История вынесена в левую панель Harness, настройки — в правую часть
- [x] Настройки открываются отдельным окном в стиле истории; классическая иконка-шестерёнка
- [x] Проверка API/сервера/бандла
- [x] Визуальный прогон в браузере — не выполнялся (нет браузерного управления); проверены слоты, CSS/бандл и API.

## Проверка

- `node --check` для `index.js`, `client.js`, `server.js`, `project-memory.js`.
- Локали: 163 / 163.
- HARD REQUEST CONTRACT для `ru` и `en` проверен юнит-тестом.
- API: `config.get`, `language.save`, `history.list`, `server.save/test/sync`; без cookie — 401.
- Сервер: health, history push/pull, acquire, конфликт 409 для другого device/dedupe, release.
- Плагин: сохранение сервера, `server.test=200`, sync, локальная + удалённая запись в History.
- Слоты: `conversation.input.right` (AI Pilot + шестерёнка), `conversation.chat.user.before`, `sidebar.footer.action` (история), `shell.overlay` (окно истории), `settings.plugins.tab`.
- Бандл содержит `dsh-aipilot-request-mark`, `aipilot-baton-swing`, `dsh-aipilot-conductor`, `dsh-aipilot-sidebar-btn`, `dsh-aipilot-history-dialog`, `aipilot-settings`, `settings.plugins.tab`.
