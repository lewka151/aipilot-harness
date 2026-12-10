# AI Pilot for DeepSeek Harness

Персональный оркестратор задач для чата **DeepSeek Harness**. Каждый пользователь
работает под своим аккаунтом DSH и со своими локальными данными: в репозитории нет
общих токенов, истории или базы задач.

- Шесть режимов: **Агент**, **Проект**, **Архитектура**, **План**, **Ревью**,
  **Вёрстка**.
- План → подтверждение → выполнение по шагам; «Авто» и красная «!» для
  автоматического подтверждения.
- **Проект:** проектная библиотека из четырёх `.md`-файлов и детерминированный
  runbook для долгих задач.
- **Адаптивная глубина:** AI Pilot сам выбирает quick/standard/deep/epic,
  динамические stage-шаги и число итераций; `/aipilot depth` — ручной override.
- **Проект:** долгоживущая библиотека, runbook и строгая сверка с планом на
  каждом шаге; режим подходит для очень крупных задач, долгой памяти, итеративных
  уточнений и дополнительных проверок.
- **Архитектура:** исследует и собирает данные, выдаёт большой план и проектные
  сведения, но не выполняет изменения — план затем запускается в режиме плана.
- **Язык:** ответы, планы и шаги идут на выбранном языке (`ru`, `en`,
  `auto` или произвольный до 150 символов); переводы UI хранятся в
  `locale/ui.*.json` и запускаются внутренним режимом перевода.
- **2FA веб-доступа:** TOTP для Google Authenticator, Яндекс Ключа и совместимых
  приложений; включается в настройках AI Pilot, показывает QR-код и секрет для
  ручного ввода.
- **MCP-хранилище Markdown:** в настройках выбираются MCP-сервер
  (`notediscovery`) и корневая папка (`ai pilot`); документация хранится как
  Markdown в `<root>/Документация/`. API-ключ MCP остаётся в credentials DSH.
- **Память:** отдельное окно с редактируемыми файлами проекта; кнопки сайдбара
  показывают только иконки, текст — в tooltip.
- **Веб-доступ:** отдельный порт `3331` с логином и паролем, мобильная вёрстка и
  выбор проекта; по умолчанию выключен. Иконка «интернет» в сайдбаре и секция
  Web в настройках открывают одно окно настроек.
- Планы, отчёты и вопросы сохраняются в `.md`; единый просмотр Markdown из
  карточки задачи.
- Память проекта и история задач — в локальном SQLite.
- Обновление модуля через Git по версиям из настроек AI Pilot.

## Требования

| Зависимость | Версия | Зачем | Ссылка |
|---|---|---|---|
| **DeepSeek Harness** | `>=0.2.2-rc.5 <0.3.0` | host-приложение и runtime AI Pilot | [GitHub](https://github.com/deepseek-ai/deepseek-harness) · [docs](https://deepseek-harness.github.io/deepseek-harness/) |
| **Git** | актуальная | клонирование репозитория и обновления | [git-scm.com/downloads](https://git-scm.com/downloads) |
| **Node.js** | **24+**, опционально | только тесты, общий сервер истории и веб-доступ | [nodejs.org/en/download](https://nodejs.org/en/download) |

AI Pilot **не требует** `npm install`, сборки или отдельных npm-зависимостей.
DSH Desktop использует встроенный runtime; отдельный Node нужен только для
`node scripts/test-orchestrator.mjs` и `node server.js`. Если вы ставите сам DSH
через `npx` или из исходников, Node нужен для установки DSH — это требование DSH,
а не AI Pilot.

## Быстрый старт

### 1. Установите DeepSeek Harness

Установите официальную сборку DSH (если доступна для вашей ОС) или запустите
Web UI:

```bash
npx @deepseek-ai/dsh web
```

Проверьте версию — она должна попадать в диапазон `>=0.2.2-rc.5 <0.3.0`:

```bash
dsh --version
```

Ссылки: [репозиторий DSH](https://github.com/deepseek-ai/deepseek-harness),
[документация](https://deepseek-harness.github.io/deepseek-harness/),
[релизы](https://github.com/deepseek-ai/deepseek-harness/releases).

### 2. Установите Git

Git нужен для клонирования AI Pilot и обновлений из DSH. Достаточно актуальной
версии; проверка — `git --version`.

| ОС | Команда |
|---|---|
| **Windows** | `winget install --id Git.Git -e --source winget` |
| **Linux (Debian/Ubuntu)** | `sudo apt update && sudo apt install -y git` |
| **Linux (Fedora)** | `sudo dnf install -y git` |
| **Linux (Arch)** | `sudo pacman -S --needed git` |
| **macOS** | `xcode-select --install` или `brew install git` |

Альтернатива — установщик с [git-scm.com/downloads](https://git-scm.com/downloads).

### 3. Установите Node.js 24+ только при необходимости

Пропустите этот шаг, если не запускаете тесты и общий сервер истории. DSH
Desktop уже содержит подходящий runtime. Проверка: `node --version` → `v24+`.

| ОС | Команда |
|---|---|
| **Windows** | `winget install --id OpenJS.NodeJS.LTS -e --source winget` |
| **Linux (Debian/Ubuntu)** | `curl -fsSL https://deb.nodesource.com/setup_24.x \| sudo -E bash -`<br>`sudo apt-get install -y nodejs` |
| **Linux (Fedora)** | `curl -fsSL https://rpm.nodesource.com/setup_24.x \| sudo bash -`<br>`sudo dnf install -y nodejs` |
| **macOS** | `brew install node` |

Альтернатива — установщик с [nodejs.org/en/download](https://nodejs.org/en/download).
Для управления версиями можно использовать [nvm](https://github.com/nvm-sh/nvm).

### 4. Склонируйте и подключите AI Pilot

```bash
git clone https://github.com/lewka151/aipilot-harness.git
cd aipilot-harness
```

В DSH откройте **Plugins → Add plugin** и выберите каталог:

- Windows: `%USERPROFILE%\aipilot-harness\aipilot-plugin`
- Linux/macOS: `~/aipilot-harness/aipilot-plugin`

Убедитесь, что **AI Pilot** включён. Перезапустите DSH или обновите страницу,
если интерфейс ещё не появился.

### 5. Проверьте установку

- `dsh --version` — версия в поддерживаемом диапазоне.
- Plugin Manager показывает AI Pilot включённым.
- В строке ввода есть кнопка AI Pilot, шестерёнка настроек и история.
- Опционально: `cd aipilot-plugin && npm test` — должно пройти 54 теста
  оркестратора и 51 тест веб-доступа.

## Обновление

Рекомендуемый способ — установка из git-клона: тогда обновление работает прямо
из DSH.

- **Из интерфейса:** **Настройки AI Pilot → Обновления → Проверить**, затем
  **Обновить**. Модуль сравнивает semver с `main` на GitHub и выполняет
  `git pull --ff-only` в корне клона.
- **Вручную:**

  ```bash
  cd aipilot-harness
  git pull --ff-only origin main
  ```

После обновления перезапустите DSH, чтобы применить host-часть. Версии
фиксируются тегами `vMAJOR.MINOR.PATCH` и описаны в [CHANGELOG.md](CHANGELOG.md).
Если плагин установлен копией без `.git`, кнопка обновления покажет инструкцию.

## Данные и безопасность

- Настройки, промпты и история: `~/.dsh/aipilot/aipilot.db`
  (Windows: `%USERPROFILE%\.dsh\aipilot\aipilot.db`).
- Память проекта: `<проект>/.aipilot/`.
- Эти данные не попадают в Git и не передаются другим пользователям.
- Токен общего сервера истории хранится только в настройках DSH и передаётся в
  заголовке `Authorization`. Запускайте сервер за HTTPS/reverse proxy.
- Веб-доступ: пароль хранится как scrypt-хеш, сессия — HttpOnly HMAC-cookie;
  вход ограничен по попыткам. `local` слушает `127.0.0.1`, `lan`/`internet` —
  `0.0.0.0`. Интернет-режим используйте только через HTTPS-туннель или reverse
  proxy; сам туннель/роутер настраивается отдельно.
- Уязвимости: [SECURITY.md](SECURITY.md).

## Документация

- [Полная установка: Windows, Linux, macOS](aipilot-plugin/INSTALL.md)
  (англ. [INSTALL.en.md](aipilot-plugin/INSTALL.en.md)).
- [Руководство](aipilot-plugin/docs/DETAIL.md) ·
  [Архитектура](aipilot-plugin/docs/ARCHITECTURE.md).
- [Сравнение с Command Center](aipilot-plugin/docs/COMPARISON_COMMAND_CENTER.md) ·
  [scorecard](aipilot-plugin/docs/COMPARISON_SCORECARD.md).
- [CHANGELOG.md](CHANGELOG.md) · [CONTRIBUTING.md](CONTRIBUTING.md).

## Разработка

```bash
cd aipilot-plugin
node --check client.js
node --check index.js
node scripts/test-orchestrator.mjs
```

Структура: `aipilot-plugin/` — Host-плагин, клиентская часть, промпты и тесты;
`.github/workflows/` — CI.

## Лицензия

MIT — см. [LICENSE](LICENSE).
