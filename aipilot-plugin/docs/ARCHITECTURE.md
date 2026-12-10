# AI Pilot: архитектура запросов, стадий и шагов

## 1. Назначение

AI Pilot — оркестратор поверх чата DSH. Он превращает пользовательский запрос
в задачу, ведёт её через стадии, требует план и ревью, выполняет работу,
проверяет результат и сохраняет отчёт. Вся работа идёт в текущем чате: модуль
не создаёт subagent-сессии и не открывает новые разговоры.

## 2. Поток запроса

```text
user/message
  → task (queued/active, mode фиксируется)
  → turn/start (runState=working, lastTurn)
  → prompt assembly (base + mode + stage + workflow + gate + memory + final)
  → model request
  → plan → review (интерактивная карточка плана)
  → step N (интерактивная карточка шага) → изменения → progress
  → tool calls / aipilot actions
  → turn/end (idle/error/stopped)
  → result → done + архив + отчёт
```

- Новое сообщение при включённом AI Pilot и отсутствии активной задачи создаёт
  active-задачу.
- Сообщение при активной задаче — продолжение, а не новая задача.
- Start queued-задачи делает её active и отправляет один короткий kickoff-turn.
- Mode фиксируется в `task.mode`; завершённые задачи не переписываются при
  смене режима.

## 3. Стадии (11 фаз)

1. `intake` — приём задачи.
2. `planner` — планирование.
3. `plan-review` — проверка плана.
4. `team-design` — состав исполнителей (в single-chat режиме не создаёт
   отдельные сессии).
5. `clarify` — уточнения.
6. `acceptance` — критерии и тесты.
7. `approval` — утверждение пользователем/ревью.
8. `execute` — изменения в проекте.
9. `verify` — проверки.
10. `review` — ревью результата.
11. `report` — итоговый отчёт.

`plan` переводит задачу в `plan-review`; `review approved` — в `execute`;
успешный `result` — в `report` и auto-done. В **agent** `review approved:true`
сначала открывает карточку подтверждения плана (source `plan-review`), и только
ответ пользователя переводит задачу в `executing`. `phaseReached` хранит
фактическую достигнутую фазу до финального `report`, поэтому завершённая задача
показывает реальную стадию, а не всегда 11/11.

## 4. Шаги workflow

Workflow — редактируемый список шагов режима (recall, clarify, research, plan,
review, execute, verify, summarize, chunk, handoff, instruction). Шаги
отображаются отдельными блоками в сообщении; модель обновляет прогресс:

```text
aipilot progress stepIndex/stepTotal planDone/planTotal phase
```

`stepTotal` — фактическое число шагов режима; если оно не сохранено, UI
показывает `—`, а не выдуманное `10/10`.

Миграция workflow v3 (`ensureWorkflowSteps`) идемпотентно добивает недостающие
default-шаги для каждого пользовательского режима из `MODES`: это закрывает
`project`, появившийся после первой миграции, и будущие режимы. Существующие
строки, их порядок, `enabled` и пользовательские тела не перетираются;
внутренний `translation` workflow не получает.

## 5. Промпты

Промпт собирается из:

- `base.md` — контракт, single-session правила, интерактивное подтверждение,
  финальный результат;
- mode prompt — архитектура/план/ревью/вёрстка/агент;
- stage prompt — planning/review/awaiting/executing/done;
- workflow prompt — шаги режима;
- interactive gate section — текущий шаг, подтверждённый шаг, статус плана,
  обязательные действия `review`/`step` (только agent);
- `memoryText` — сжатая память задачи;
- `recalledText` — проектная память;
- final section — критерии, файлы, проверки, auto-done.

Prompt budget ограничивает итоговый текст и добавляет маркер усечения.
`turn-stopping` использует `agent.steer()` для review/execute в том же turn,
поэтому phase-переходы не создают отдельный user-запрос.

## 5.1. Project mode: library and deterministic runbook

`project` is the long-task mode. It uses the same plan/review/execute phases and
interactive gates as `agent`, plus two additions.

**Project library.** Four markdown owners live under `.aipilot/project/`:

- `PROJECT_DEFINITION.md` — purpose, audience, requirements, boundaries;
- `ARCHITECTURE.md` — accepted architecture, interfaces, constraints, risks;
- `STAGE_PLAN.md` — current stage, stages, decision gates, next;
- `OPERATION_MEMORY.md` — current focus, facts, open questions, next step.

`project.json` stores a monotonic version and per-file size/hash. Writes are
atomic and use an optimistic `expectedVersion`; a conflict returns the current
version instead of overwriting. `project.init`, `project.get`, and
`project.save` are the only tool actions. Project text is injected only in
`project` mode, capped at 3 000 characters; other modes pay no extra tokens.

**Deterministic runbook.** After the plan is confirmed, `run.plan` stores an
ordered runbook with checks. `run.next` exposes only the current step;
`run.complete` requires that step and non-empty evidence; `run.block` records a
blocker; `run.status` is read-only. The host rejects out-of-order completion and
a final `result` requires `runbook.status = done`. The runbook is kept in the
task projection (state schema 9) and mirrored to
`.aipilot/plans/<task>.runbook.json` for audit.

## 5.2. Depth, dynamic stages and memory UI

The fixed lifecycle phases (11) and workflow gates stay unchanged. `depth` is a
task-level decision:

- `quick` — 1 stage / 3 steps / 1 iteration;
- `standard` — 4 stages / 8 steps / 2 iterations;
- `deep` — 8 stages / 16 steps / 3 iterations;
- `epic` — 12 stages / 32 steps / 5 iterations.

The model records it with `assess` (and optional `blueprint` stages → steps).
If `assess` was not called, `plan` infers a fallback depth from the number of
top-level plan items. A user override is `depth` or `/aipilot depth
quick|standard|deep|epic|auto`. `depthPromptText` is capped at 1 800 chars and
is the only depth context in the prompt; `run.plan` can flatten the blueprint
with `fromBlueprint:true`.

The Memory window edits `.aipilot/project/` through `project.get`/`project.save`
HTTP actions (plus `project.init`). It uses the same optimistic version as the
tool actions. All four left-sidebar AI Pilot entries (history, digest, Markdown,
memory) are icon-only; the labels live in `title`/`aria-label` tooltips.

## 5.3. Web access

`web-server.js` owns an optional authenticated reverse proxy. It is created in
the `ctx.inject(['webServer','connection'])` fiber, so it uses
`webServer.getOrigin()` instead of a hard-coded port. The host registers
`web.get`, `web.save`, and `web.setEnabled`; `config.get` carries the public
status. The proxy starts with the plugin when `enabled=true` and stops on
disable or plugin dispose. Web requests carry `x-aipilot-web:1`; the host
rejects `web.*` and `project.save/init` for them and omits `config.get.web`.
The HTML also sets `window.__AIPILOT_WEB__`, so the client hides web settings
and makes project memory read-only.

The browser login is independent of the DSH account: scrypt password hash,
HMAC session cookie, login rate limit. To reach the native UI, the proxy calls
`connection.authenticatedUrl(origin)` once per start, exchanges the process
token for the DSH `dsh-auth-*` cookie, and forwards that cookie upstream while
keeping its own session cookie on port 3331. It proxies HTTP and the
`/api/remote.mux` WebSocket upgrade. `Origin`/`Referer` are rewritten to the
DSH authority so Connection trust checks pass; client aborts, upstream resets
and socket errors are consumed instead of becoming host exceptions.

Two-factor authentication keeps two secrets. `twoFactorSecret` is the active
TOTP credential used by the login page; `twoFactorPendingSecret` is a freshly
generated setup that is not trusted yet. `beginTwoFactorSetup` only writes the
pending value, so reconfiguring an already protected server never drops the
active credential. `confirmTwoFactorSetup` verifies a 6-digit code (±1 TOTP
window) and atomically promotes the pending secret; `disableTwoFactor` clears
both. Old configs that stored a secret next to `twoFactorEnabled: false`
migrate to the pending field on read. `publicWebConfig` exposes only the
`twoFactorPending` flag; the authenticated DSH settings view adds
`twoFactorSetup` (secret, `otpauth://` URI, SVG QR), while the web client keeps
getting 403 for all `web.*` actions. The settings window itself keeps only the
**Open web server** button; the rest of the UI lives in the detailed window.

`access=local` binds `127.0.0.1`; `lan` and `internet` bind `0.0.0.0`.
`publicUrl` and `trustProxy` support HTTPS behind a reverse proxy; the tunnel,
DNS and router are external. The HTML response gets one same-origin stylesheet:
it hides `.dsh-aipilot-tool-btn` (AI Pilot settings) and the web entry, and adds
mobile/safe-area rules; native projects, chats, questions and AI Pilot modes
remain. Internet mode binds `0.0.0.0` and accepts plain HTTP; the firewall and
router/NAT must allow inbound TCP 3331.

## 6. Инструменты и guard

- `aipilot` tool: add/status/remove/off/list/design/artifact/progress/plan/
  review/step/memory/report/result, `project.init/get/save`,
  `run.plan/next/complete/block/status`, and `assess`/`depth`.
- `review` (agent) и `step` вызывают `ctx.userQuestions.ask()` обычным вопросом
  (без intent): одно действие «Подтвердить» и поле ответа; введённый текст
  возвращается как `feedback`, решение — полем `gate` в tool result.
- Перед `step` host проверяет последние ответы ассистента: полный шаг должен
  быть напечатан в чате Markdown (`## Шаг N/M`), иначе подтверждение не
  открывается.
- Действия применяются к projection только после успешного tool/result или
  command/done; gate-решение берётся из результата, а не из аргументов модели.
- До плана (stage planning, phase intake/planner) разрешена подготовка:
  просмотр скриншотов/ссылок/данных, команды подготовки, сохранение входных
  файлов (например, `.aipilot/design/<task>/`).
- В **agent** после плана (stage review) мутации блокируются до подтверждения
  плана; в executing — до подтверждения текущего шага
  (`confirmedStep >= stepIndex`). Сообщение guard называет `review`/`step`.
- Для plan/review/architecture/layout после плана запрещены
  write/edit/apply_patch и mutation-shell до одобрения, разрешены read-only
  команды (`Select-String`, `Get-Content`, `git status`, `rg`, `node --check`).
- `autoApprove` («Авто») пропускает step-карточки без вопросов и tool-approvals,
  но карточку плана оставляет интерактивной; при несостыковке, важном
  уточнении, ошибке или блокере оркестратор задаёт вопрос пользователю.
- `autoAll` («!», force) подтверждает всё автоматически, включая план
  (карточку плана) и step-карточки с вопросами; `autoApprove` выставляется
  вместе с ним. Команда `/aipilot force on|off`, кнопка «!» красная.
- `subagent`, `subagent_fork`, `workflow` запрещены при активной задаче:
  AI Pilot работает только в текущем чате.

## 7. Карточка задачи в чате

`conversation.chat.turnTail` получает owner props `turn` и `seq`.
`task.lastTurn` сравнивается с `turn.turn`; старые задачи без `lastTurn`
сопоставляются по времени `turn.end` и `finishedAt`. Карточка
`dsh-aipilot-message-trace` показывается в доке над вводом только для активной
задачи, а в `turnTail` — только для завершённой. Она содержит:

- кикер `AI Pilot · режим`, заголовок задачи и одну строку **Подробно**;
- кнопка **Подробно** (по умолчанию свёрнута, состояние в `sessionStorage` по
  задаче) со строкой `Подтверждение: N/M · ожидает подтверждения | подтверждён |
  нужна переработка` для agent/project-плана
  (`planConfirmedAt`/`confirmedStep`), чипами всех 11 фаз
  (`done`/`current`/`pending`), чипами шагов workflow
  (`dsh-aipilot-trace-steps`) и повтором итоговой сводки; текущие шаги, стадии,
  пункты плана и ревью наружу не дублируются;
- скрытые за «Подробно» глубокие детали (промпты, события, ответы);
- для русского UI стандартные английские заголовки шагов переводятся клиентским
  словарём, пользовательские остаются как заданы;
- ошибку/остановку — всегда видима, вне свёрнутого блока;
- вертикальную колонку узких icon-only кнопок **План**, **Отчёт**, **Сводка**,
  **Подробно** с подсказками `title`/`aria-label`.

Если режим не отдал строки workflow, чипы шагов строятся по сохранённому
`stepTotal`, поэтому карточка не теряет блок «Шаги» в project и новых режимах.
Рядом с deliverable-блоком «Отредактированные файлы» в `turnTail` выводится
карточка **Материалы AI Pilot** (`dsh-aipilot-artifacts`): метаданные плана,
отчёта, итога, проверок, файлов, памяти и дизайна из `task.documents.get`;
строка открывает существующее окно чтения. Хук `useTailStick` удерживает
транскрипт у дна при росте карточки (порог 32 px) и не перехватывает прокрутку
вверх.

Окно **«Подробно»** (`AipilotTaskDetailOverlay`) получает данные одним запросом
`task.detail.get`:
- крупные шаги плана (top-level пункты `majorPlanItems`) со статусами и
  подтверждением; шаги workflow режима с телами;
- промпты: собранный через `promptText` текст, ячейки режима, стадия, память,
  recalled, instruction ref; каждый блок показан целиком, без внутренней
  прокрутки, в визуальной рамке `aipilot-prompt-frame`;
- агенты: root из `SessionHeader`/`requestContext()` и прямые суб-агенты по
  `header.parentSession` (`sessions.list()`);
- ответы: события `user/message` (source kind `user`) и `assistant/message` в
  окне ходов задачи; лимиты 80 сообщений × 20 000 символов;
- события `request_log` по задаче.

Текстовые блоки всех окон модуля (`pre`, ответы, память, workflow, история,
markdown-код) не имеют собственной прокрутки и `max-height`; прокручивается
только тело окна и списки файлов. У тела окна есть нижний внутренний отступ
(`padding-bottom`), поэтому контент не прилипает к кромке. Поля
ввода/редакторы сохраняют свою прокрутку.

В карточке задачи в чате, кроме **Подробно**, есть **План**, **Отчёт** и
**Сводка**. Планы и отчёты открываются в компактных окнах с собственной
прокруткой markdown (`dsh-aipilot-doc-scroll`); **Сводка** — окно со списком
всех md-файлов `.aipilot/plans`, `.aipilot/reports`, `.aipilot/questions` и
предпросмотром. Активная задача показывается только в доке над композером;
turnTail привязывает карточку к сообщению только для завершённой задачи, поэтому
новые строки вывода не создают вторую карточку и не перекрывают текст. Док
рисуется на непрозрачном `bg-base` над текстом чата. Файлы пишутся при `plan`/`result` и при
интерактивных карточках с вопросами; API — `summary.list` и `summary.read`
(пути разрешены только внутри этих трёх каталогов).

Живая сессия обязательна (иначе API возвращает ошибку, окно оставляет
результат/память). Данные сессии не дублируются в SQLite.

Стандартная кнопка DSH «новый разговор» остаётся обычной кнопкой shell; AI Pilot
не перекрывает её и не создаёт новый turn.

## 8. Ошибки и завершение

`turn/start` → `working`; `turn/end` → `idle`, `error`, `stopped` по reason
(completed/error/aborted/max-tokens/interrupted). Ошибка показывается в карточке
задачи. Новый turn сбрасывает ошибку. Успешный `result`
автоматически закрывает задачу; ручное завершение создаёт manual-result.

## 8.1. Оркестратор, кит и поправки

- `agent/inbox/inserted` при активной задаче пишет поправку в память и
  оборачивает сообщение инструкцией продолжения; режим доставки не меняется.
- `task.resume` через `ctx.agents` отправляет follow-up `aipilot-phase`.
- Карточка задачи — кикер, название и одна строка «Подробно»; чеклист
  `planChecklist`, `blueprint`, ревью и чипы живут только внутри неё.
- `whale/*.svg` (14 состояний, MIT) сжимаются `sync-whale.mjs` в `WHALE_ASSETS`
  и разжимаются в браузере через `DecompressionStream`.
- `AipilotWhaleOverlay` в `shell.overlay` — постоянный кит 128 px (96 px на
  телефоне); `anchor` позиционируется по маркеру `conversation.input.left`,
  `roam` движется по viewport и убегает от курсора в радиусе 220 px.
  Покачивание CSS, случайные idle-интервалы 6–16 с и рабочие тиры 4–8 с,
  перезапуск SVG через `key`; скрыт при `window.__AIPILOT_WEB__` и при
  `whale.enabled === false` (`whale.get`/`whale.save`, режим по умолчанию
  `anchor`).
- Markdown-читалка использует общий `.dsh-aipilot-markdown` (860 px, 15 px,
  code `overflow:auto`) и `.dsh-aipilot-docs-preview`; редактора нет.
- История отдаёт страницы `{items,total,hasMore}` по `limit`/`offset`.

## 9. Долговечность

Состояние — fold по session log. `stateVersion=10`, `parseState` принимает 5–10.
view содержит task id/title/status/mode/stage/phase/phaseReached/steps/plan/
planConfirmedAt/confirmedStep/runbook/depth/gateIndex/gateTitle/gateState/gateAt/runState/
lastError/timestamps и `autoApprove`/`autoAll`. `sessionTitle.rename` даёт безымянной AI Pilot-сессии имя
`AI Pilot: <task>`; существующее название не меняется. Неизменённые дефолтные
промпты и workflow-шаги обновляются из `prompts/*.md` по хэшу старого тела;
пользовательские правки не перезаписываются.

Базовый и stage-промпты редактируются в настройках и хранятся в таблице
`prompt_texts` (`key`, `body`, `updated_at`): ключи `base` и
`stage:none|planning|review|awaiting-approval|executing|done`.
`ensurePromptTexts` при apply добавляет отсутствующие ключи из файлов
(`INSERT OR IGNORE`), поэтому правки пользователя сохраняются при обновлении.
`config.get` отдаёт `texts`, запись — через `texts.save`; сборка промпта и
«Подробно» используют `promptTextValue(db, key, fallback)`.

## 10. Обновление по Git

`config.get` отдаёт `version` (из `package.json`). API `update.check` читает
`package.json` из `main` на GitHub и сравнивает semver (`compareSemver`);
`update.apply` выполняет `git fetch --tags` и `git pull --ff-only origin main`
только при origin `lewka151/aipilot-harness`, ветке `main` и чистом worktree.
Без git-клона возвращается инструкция, файлы не перезаписываются. После pull
host-часть применяется только после перезапуска DSH.

## 11. Web-поставка

Web-версия временно выключена и убрана из `main`. Docker-обвязка, auth-proxy и
документация сохранены в ветке Git `web-interface`. Desktop-профиль не
затронут.
