# Полная установка AI Pilot: Windows, Linux, macOS

AI Pilot (`@local/aipilot`) — готовый плагин DeepSeek Harness. Он **не требует
`npm install`, сборки или отдельных npm-зависимостей**: это каталог с
`index.js`, `client.js`, `server.js`, промптами и настройками.

Инструкция покрывает полную установку: DSH, Git, опциональный Node.js 24+,
клонирование репозитория и подключение плагина.

## 1. Зависимости

| Зависимость | Версия | Зачем | Ссылка |
|---|---|---|---|
| **DeepSeek Harness** | `>=0.2.2-rc.5 <0.3.0` | host-приложение и runtime AI Pilot | [GitHub](https://github.com/deepseek-ai/deepseek-harness) · [docs](https://deepseek-harness.github.io/deepseek-harness/) |
| **Git** | актуальная | клонирование и обновления | [git-scm.com/downloads](https://git-scm.com/downloads) |
| **Node.js** | **24+**, опционально | только тесты, общий сервер истории и веб-доступ | [nodejs.org/en/download](https://nodejs.org/en/download) |

**Важно:**

- AI Pilot работает на runtime DSH. Отдельный Node не нужен для самого плагина.
- Node 24+ нужен только для `node scripts/test-orchestrator.mjs` и `node server.js`.
- Если вы ставите сам DSH через `npx` или из исходников, Node нужен для установки
  DSH. Это требование DSH, а не AI Pilot.
- Git нужен для `git clone` и обновлений; при установке копией без `.git`
  обновление выполняется вручную.
- Нужен свой аккаунт DSH и доступ на запись в `~/.dsh` (Windows:
  `%USERPROFILE%\.dsh`).

## 2. Windows

### 2.1. DeepSeek Harness

Установите официальную сборку DSH или запустите Web UI:

```powershell
npx @deepseek-ai/dsh web
```

Проверка:

```powershell
dsh --version
```

Версия должна быть в диапазоне `>=0.2.2-rc.5 <0.3.0`. Ссылки:
[репозиторий](https://github.com/deepseek-ai/deepseek-harness),
[документация](https://deepseek-harness.github.io/deepseek-harness/),
[релизы](https://github.com/deepseek-ai/deepseek-harness/releases).

### 2.2. Git

Через winget:

```powershell
winget install --id Git.Git -e --source winget
```

Или установщик с [git-scm.com/download/win](https://git-scm.com/download/win).
Проверка:

```powershell
git --version
```

### 2.3. Node.js 24+ (опционально)

Пропустите, если не запускаете тесты и общий сервер истории.

```powershell
winget install --id OpenJS.NodeJS.LTS -e --source winget
```

Или установщик с [nodejs.org/en/download](https://nodejs.org/en/download).
Проверка:

```powershell
node --version
```

### 2.4. Клонирование и путь плагина

```powershell
git clone https://github.com/lewka151/aipilot-harness.git $env:USERPROFILE\aipilot-harness
```

Каталог плагина:

```text
%USERPROFILE%\aipilot-harness\aipilot-plugin
```

## 3. Linux

### 3.1. DeepSeek Harness

Установите DSH по официальной инструкции. Для Web UI:

```bash
npx @deepseek-ai/dsh web
```

`npx` требует Node; если используете Desktop-сборку DSH, отдельный Node не нужен.
Проверка:

```bash
dsh --version
```

### 3.2. Git

Debian/Ubuntu:

```bash
sudo apt update
sudo apt install -y git
```

Fedora:

```bash
sudo dnf install -y git
```

Arch:

```bash
sudo pacman -S --needed git
```

Проверка:

```bash
git --version
```

### 3.3. Node.js 24+ (опционально)

Debian/Ubuntu через NodeSource:

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs
```

Fedora через NodeSource:

```bash
curl -fsSL https://rpm.nodesource.com/setup_24.x | sudo bash -
sudo dnf install -y nodejs
```

Альтернатива — [nvm](https://github.com/nvm-sh/nvm):

```bash
nvm install 24
nvm use 24
```

Проверка:

```bash
node --version
```

### 3.4. Клонирование и путь плагина

```bash
git clone https://github.com/lewka151/aipilot-harness.git ~/aipilot-harness
```

Каталог плагина:

```text
~/aipilot-harness/aipilot-plugin
```

## 4. macOS

### 4.1. DeepSeek Harness

Установите DSH по официальной инструкции или запустите Web UI:

```bash
npx @deepseek-ai/dsh web
```

Проверка:

```bash
dsh --version
```

### 4.2. Git

Стандартные Command Line Tools:

```bash
xcode-select --install
```

Или Homebrew:

```bash
brew install git
```

Проверка:

```bash
git --version
```

### 4.3. Node.js 24+ (опционально)

Homebrew:

```bash
brew install node
```

Или установщик с [nodejs.org/en/download](https://nodejs.org/en/download).
Проверка:

```bash
node --version
```

### 4.4. Клонирование и путь плагина

```bash
git clone https://github.com/lewka151/aipilot-harness.git ~/aipilot-harness
```

Каталог плагина:

```text
~/aipilot-harness/aipilot-plugin
```

## 5. Подключение плагина

### Вариант A — через интерфейс (рекомендуется)

1. Откройте DeepSeek Harness.
2. Перейдите в **Plugins → Add plugin**.
3. Укажите каталог `aipilot-plugin` из клона.
4. Убедитесь, что `@local/aipilot` появился в списке и включён.
5. Перезапустите DSH или обновите страницу.

### Вариант B — через CLI

CLI устанавливает пакет в профиль, но включение проверьте в Plugin Manager:

```bash
dsh plugin --profile desktop add <путь-к-aipilot-plugin>
```

Примеры:

```powershell
# Windows
dsh plugin --profile desktop add $env:USERPROFILE\aipilot-harness\aipilot-plugin
```

```bash
# Linux / macOS
dsh plugin --profile desktop add ~/aipilot-harness/aipilot-plugin
```

Web-поставка AI Pilot временно выключена и убрана из `main`; её файлы сохранены
в Git-ветке `web-interface`. Устанавливайте Desktop-профиль.

## 6. Первый запуск и проверка

1. Откройте сессию чата DSH.
2. Нажмите кнопку AI Pilot в строке ввода.
3. Выберите режим, например **Агент** или **Вёрстка**.
4. Отправьте сообщение — оно станет первой задачей.

Проверьте:

- над полем ввода появляется карточка активной задачи;
- шестерёнка открывает **Настройки AI Pilot**;
- часы в левом сайдбаре открывают **Историю AI Pilot**;
- `dsh --version` в поддерживаемом диапазоне;
- в Plugin Manager `@local/aipilot` включён.

Опционально, при установленном Node 24+:

```bash
cd aipilot-harness/aipilot-plugin
node scripts/test-orchestrator.mjs
```

Должно пройти 50 тестов оркестратора и 39 тестов веб-доступа.

## 7. Общий сервер истории (опционально)

Нужен, если несколько компьютеров должны видеть общую историю запросов.
Требуется Node 24+ на машине сервера.

### 7.1. Запуск

```bash
cd aipilot-harness/aipilot-plugin
node server.js --host 0.0.0.0 --port 8787 --token <секрет> --data /data/aipilot-server
```

Windows пример пути:

```powershell
node server.js --host 0.0.0.0 --port 8787 --token <секрет> --data C:\AI\aipilot-server
```

Сервер печатает путь к базе. Сохраните токен: он понадобится на каждом клиенте.
Если сервер запускается впервые без `--token`, он сгенерирует токен сам.

### 7.2. Сеть

Разрешите входящий TCP 8787 в брандмауэре/security group. Проверка с другого
компьютера:

```bash
curl http://<IP-сервера>:8787/v1/health
```

Должен вернуться JSON с `"ok": true`.

### 7.3. Клиенты

На каждом компьютере с DSH:

1. **Settings → Plugins → AI Pilot**.
2. Включите **Shared history server**.
3. Укажите host (IP сервера, не `localhost` с другого компьютера), port `8787`,
   token и уникальное device name.
4. Нажмите **Test connection**, затем **Sync now**.
5. Откройте **Историю AI Pilot**.

Не копируйте `aipilot.db` между компьютерами: это создаст одинаковый device id.
Один и тот же токен используется на всех клиентах; записи идемпотентны по
`request_id`.

## 8. Где лежат данные

| Данные | Windows | Linux / macOS |
|---|---|---|
| Настройки, промпты, история | `%USERPROFILE%\.dsh\aipilot\aipilot.db` | `~/.dsh/aipilot/aipilot.db` |
| Память проекта | `<project>\.aipilot\` | `<project>/.aipilot/` |
| База сервера истории | `<data>\server.db` | `<data>/server.db` |
| Конфигурация профиля | `%USERPROFILE%\.dsh\profiles\<profile>\package.json` | `~/.dsh/profiles/<profile>/package.json` |

Перед обновлением/переносом сделайте резервную копию. Не удаляйте локальную БД
при обновлении, иначе пропадут инструкции и история.

## 9. Обновление

1. Остановите лишние запуски DSH/сервера.
2. Сделайте резервную копию локальной БД и `server.db`.
3. Обновите git-клон:

   ```bash
   cd aipilot-harness
   git pull --ff-only origin main
   ```

   Или: **Настройки AI Pilot → Обновления → Проверить → Обновить**.
4. Перезапустите DSH или нажмите Plugin Manager → Refresh.
5. Обновите страницу.
6. Проверьте настройки, историю и версию.

Миграции БД выполняются при старте плагина. Если плагин установлен копией без
`.git`, кнопка обновления покажет инструкцию вместо перезаписи файлов.

## 10. Частые проблемы

### Плагин не появился

- Проверьте, что выбрана папка с `package.json` и `cordis.patch.yml`.
- Проверьте версию DSH: `dsh --version`.
- Если `dsh` не найден, Desktop-сборка могла не добавить CLI в `PATH`:
  запустите `npx @deepseek-ai/dsh web` или откройте приложение DSH.
- Посмотрите Plugin Manager → ошибки загрузки.
- Обновите страницу или перезапустите DSH.

### Ошибка `node:sqlite` / база не создаётся

- Нужен Node 24+ или совместимый runtime DSH.
- Обновите DSH до версии из диапазона `>=0.2.2-rc.5 <0.3.0`.
- Проверьте права на `~/.dsh/aipilot` (Windows: `%USERPROFILE%\.dsh\aipilot`).

### Шестерёнка не открывает настройки

- Обновите страницу.
- Убедитесь, что плагин активен.
- Посмотрите ошибку в консоли браузера (`F12`).
- Не устанавливайте одновременно старую версию `@local/dsh-orchestrator`.

### Сервер не отвечает

- Проверьте, что сервер слушает `0.0.0.0:8787`.
- Проверьте брандмауэр и IP (не `127.0.0.1` с другого компьютера).
- Сверьте токен.
- Проверьте `http://<IP>:8787/v1/health`.
- Порт занят? Используйте другой порт и обновите клиентов.

### Дублируются запуски

- На каждом компьютере должен быть свой device name.
- Не копируйте локальную БД между компьютерами.
- Lease действует ограниченное время; дождитесь освобождения или перезапустите
  сервер.
- Проверьте, что все клиенты смотрят на один сервер и один токен.

## 11. Удаление

1. Отключите AI Pilot в Plugin Manager.
2. Удалите пакет из профиля.
3. При необходимости удалите данные:
   - Windows: `%USERPROFILE%\.dsh\aipilot\`, `<project>\.aipilot\`;
   - Linux/macOS: `~/.dsh/aipilot/`, `<project>/.aipilot/`;
   - каталог сервера `aipilot-server`.
4. Перезапустите DSH.
