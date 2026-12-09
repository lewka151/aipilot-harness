# Command Center vs AI Pilot: архитектурная оценка и сравнение

> **Объекты сравнения:** [Vkuvalin/command-center-public](https://github.com/Vkuvalin/command-center-public) (commit `7af70b4`, 2026-11-01) и AI Pilot `aipilot-plugin` 1.7.0 (commit `7f7639b`, 2026-12-09).
> **Метод:** статический разбор исходников, документации и Git-истории. Command Center не запускался в ChatGPT/Codex; AI Pilot проверен тестами и live-инспекцией. Это сравнение архитектур, а не бенчмарк скорости или качества моделей.
> **Важно:** Command Center — это **протокольная система организации работы** (ChatGPT web + Codex repo + человек), а AI Pilot — **исполняемый плагин-оркестратор** внутри DeepSeek Harness. Их нельзя честно сравнивать как два одинаковых продукта; ниже сравниваются архитектурные решения и пригодность для сценариев.
> **Версия:** оценка сделана для AI Pilot 1.7.0. В 1.8.0 добавлены режим «Проект», проектная библиотека и детерминированный runbook; в 1.9.0 — адаптивная глубина, динамические stage-шаги и редактируемая память; в 1.10.0 — защищённый веб-доступ с мобильной версией. Это усиливает пункты о состоянии, контексте, детерминизме и удалённой работе; базовые выводы сравнения не меняются.

## 1. Краткий вердикт

| Вопрос | Ответ |
|---|---|
| Что лучше для ежедневной работы в одном чате? | **AI Pilot**: глубокая интеграция, автоматические гейты, состояние, тесты, обновление. |
| Что лучше для длинного многомесячного проекта с аудитом? | **Command Center**: Stage/Step/Gate, независимые аудиторы, diff-handoff, файловая память проекта. |
| Что архитектурно строже? | **Command Center** — больше владельцев контекста, review-дисциплины и явных границ. |
| Что инженерно надёжнее как ПО? | **AI Pilot** — детерминированное состояние, 44 теста, CI, версионирование, security-hardening. |
| Можно ли назвать один проект «лучше»? | Только для конкретного профиля. В двух весовых профилях победители разные; см. [COMPARISON_SCORECARD.md](COMPARISON_SCORECARD.md). |

**Пять главных выводов:**

1. **Command Center — «операционная система процесса»**, AI Pilot — **«runtime выполнения задач»**. Command Center управляет тем, *как думать и передавать работу*; AI Pilot — тем, *как задача живёт и исполняется в чате*.
2. **Command Center сильнее в контекст-инжиниринге и review**: последовательный bootstrap, L0–L5, skills, read-only/write-limited субагенты, Stage Brief, diff-handoff, P0/P1/P2 dispositions.
3. **AI Pilot сильнее в автоматизации, UX и инженерной эксплуатации**: состояние из session log, интерактивные карточки, auto/force, SQLite, 44 теста, CI, semver-обновление.
4. **Главный риск Command Center — человеческая шина и отсутствие машинной проверки протоколов**; главный риск AI Pilot — монолитность, single-agent слепые зоны и зависимость от DSH.
5. **Оптимальная стратегия — не выбирать, а гибридизировать**: перенести в AI Pilot review-ledger, diff-handoff, ExecPlan и проектную working-state; не переносить ручную передачу контекста и Windows-only PowerShell.

### 1.1. Метрики

| Метрика | Command Center | AI Pilot |
|---|---:|---:|
| Файлов (без `.git`) | 47 | 43 |
| Объём | 1 129 371 байт | 749 443 байта |
| Markdown | 6 661 строка | документация в `docs/` |
| Основной код | PowerShell 1 718 строк | `client.js` 4 393 + `index.js` 5 252 + `server.js` 311 |
| Тесты | нет автотестов/CI | 44 теста, CI-workflow |
| Лицензия | нет `LICENSE` в публичном дереве | MIT |
| Артефакт поставки | клон + `.bat`/`.ps1` + протоколы | DSH bundle-плагин + Git-обновление |

---

## 2. Метод и границы

- Command Center склонирован в `%TEMP%\cc-public-research` на commit `7af70b4`; разобраны README, `docs/guide/*`, `Stage_Plan_Protocol.md`, `OPS_CENTER_CODEX_PROTOCOL.md`, `Command_Center_Working_State_Protocol.md`, `AGENTS.md`, `.agents/*`, `.codex/agents/*`, `scripts/command-center.ps1`.
- Публичный `AGENTS.md` — **шаблон**, а не заполненный проект: секции 5–11 содержат `текст` (см. [AGENTS.md, строки 244–268](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/AGENTS.md#L244-L268)). Это меняет оценку: репозиторий — reference implementation протокола, не turnkey-продукт.
- В публичном дереве нет `LICENSE`, `package.json`, CI, каталога тестов. Это наблюдение, не юридическая консультация: без лицензии права на переиспользование по умолчанию ограничены.
- AI Pilot разобран по `aipilot-plugin/docs/ARCHITECTURE.md`, `DETAIL.md`, `client.js`, `index.js`, `server.js`, `scripts/test-orchestrator.mjs`; тесты и live-проверки выполнены локально.
- Оценки 1–5 субъективны, но привязаны к критериям и evidence; веса вынесены в отдельный scorecard, чтобы их можно было изменить.

---

## 3. Архитектура Command Center

### 3.1. Две среды и человек как шина

Command Center явно разделяет два контура ([SYSTEM.md, строки 9–54](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/docs/guide/SYSTEM.md#L9-L54)):

```text
Специалист
  ↕ обсуждение, решения, приёмка
ChatGPT web (Command Center + Library)
  ↓ Task/Brief (передаёт человек)
Codex repo (основной агент + субагенты + ExecPlan)
  ↑ результат, diff, report (передаёт человек)
```

Ключевое архитектурное решение: **человек — не только approver, но и транспорт**. Он переносит Task/Brief в репозиторий и результат обратно в веб-чат. Это даёт контроль и переносимость между инструментами, но создаёт задержку, риск потери контекста и зависимость от дисциплины.

### 3.2. Слои и владельцы

| Слой | Ответственность | Evidence |
|---|---|---|
| `Command_Center_Role.md` | инженерная роль ChatGPT: logic-first, architecture-first, scope-aware, review-oriented | [Role](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Command_Center_Role.md) |
| `Stage_Plan_Protocol.md` | Stage, Step, Step-loop, Gate, Decision gate, Review, Fix-loop, Commit | [Stage Plan](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Stage_Plan_Protocol.md) |
| `OPS_CENTER_CODEX_PROTOCOL.md` | Task/Brief, Fixed Launch Prompt, routes, review/test/subagent requests, stop conditions | [OPS](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/OPS_CENTER_CODEX_PROTOCOL.md) |
| `Command_Center_Working_State_Protocol.md` | четыре владельца памяти, поколения, конкурентность, recovery | [Working State](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Command_Center_Working_State_Protocol.md) |
| `Architecture_Map.md` | карта repo-side workflow и владельцев артефактов | [Map](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Architecture_Map.md) |
| `Architecture_Reasoning_Guide.md` | decision levels, architecture areas, lenses — без workflow | [Guide](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Architecture_Reasoning_Guide.md) |
| `AGENTS.md` | repo-side router и guardrails; sequential bootstrap | [AGENTS](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/AGENTS.md) |
| `.agents/skills/*` | 7 процедур: reasoning, audit, review, tests, docs, report, subagent-routing | [skills](https://github.com/Vkuvalin/command-center-public/tree/7af70b4/.agents/skills) |
| `.codex/agents/*.toml` | 4 субагента: 3 read-only, 1 write-limited reviewer | [agents](https://github.com/Vkuvalin/command-center-public/tree/7af70b4/.codex/agents) |
| `.agents/PLANS.md` | ExecPlan как living-спецификация | [PLANS](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/.agents/PLANS.md) |
| `scripts/command-center.ps1` | локальная инфраструктура, синхронизация, Guard | [script](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/scripts/command-center.ps1) |

Сильная сторона — **явное владение**: каждый слой знает, что он не заменяет. Слабая — объём: 6 661 строка Markdown и 1 718 строк PowerShell, при этом публичный `AGENTS.md` не заполнен.

### 3.3. Управляющий цикл

Command Center использует Stage/Loop-модель ([Stage Plan, строки 43–68](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Stage_Plan_Protocol.md#L43-L68)):

```text
Stage 0 (замысел)
  → верхнеуровневый Stage Plan
  → Stage X.0 (рамка этапа)
  → Step (один вопрос)
      ↺ Step-loop (уточнения)
      → Gate (решение по вопросу)
  → Decision gate (сборка решения Stage)
      ├─ принять
      ├─ Codex Audit
      └─ вернуть вопрос в Step-loop
  → Stage Brief (для TS-B)
  → OPS Task
  → Fixed Launch Prompt
  → Codex execution
  → Repo change handoff (status + diff + checks)
  → Review / Fix-loop
  → Commit cleanup
  → Commit / Remote sync
  → завершение Stage
```

Это **стратегический** цикл: он управляет решениями и границами, а не отдельными tool-вызовами. AI Pilot управляет тактикой (шаг → карточка → изменение → результат) и делает это автоматически в одном чате.

### 3.4. Контекст-инжиниринг

Command Center — сильнейшая часть сравнения. Bootstrap строго последовательный, без «прочитать всё» ([AGENTS.md, строки 80–115](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/AGENTS.md#L80-L115); [Architecture Map, строки 82–115](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Architecture_Map.md#L82-L115)):

```text
Fixed Launch Prompt (точный путь Task)
  → AGENTS.md
  → OPS Task
  → reasoning-patterns (если нужен выбор маршрута)
  → точный route file L0–L5
  → Stage Brief (только TS-B)
  → skills/PLANS/report-writing (по триггеру)
  → документы/код по необходимости
  → субагенты (только если полезны)
```

Маршруты L0–L5 ([AGENTS.md, строки 126–136](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/AGENTS.md#L126-L136)) задают «вес» тактики: от простой локальной задачи до architecture-sensitive сравнения и глубоких ветвлений. Skills активируются только по триггеру, а не все сразу. Это хороший паттерн **context economy**: меньше шума, меньше ложных связей, воспроизводимый вход.

### 3.5. Память и непрерывность

Command Center хранит не «историю чата», а **четыре текущих владельца состояния** ([LIBRARY.md, строки 13–26](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/docs/guide/LIBRARY.md#L13-L26)):

| Файл | Смысл |
|---|---|
| `PROJECT_DEFINITION.md` | назначение, аудитория, требования, границы |
| `ARCHITECTURE.md` | действующая архитектура и принятые решения |
| `STAGE_PLAN.md` | маршрут Stage, статусы, итоги |
| `OPERATION_MEMORY.md` | текущий вопрос, факты, гипотезы, blockers, точка продолжения |

Физически это generation-файлы `*__g000001.md` в Library; логическая идентичность важнее имени ([Working State, строки 56–93](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Command_Center_Working_State_Protocol.md#L56-L93)). Обновление идёт по модели **optimistic concurrency**: прочитать текущую generation → собрать кандидат в `/tmp` → проверить diff → опубликовать новую generation → верифицировать → retire предыдущую. `/tmp` — только рабочая копия, не source of truth.

Это архитектурно богаче, чем task-memory AI Pilot, но требует ручного/модельного исполнения и зависит от Library ChatGPT. В AI Pilot состояние задачи детерминированно сворачивается из session log, а проектная память — SQLite + `.md`; меньше семантики, но выше воспроизводимость.

### 3.6. Repo-side агенты, skills и ExecPlan

- **Read-only аудиторы:** `architecture_auditor`, `test_auditor`, `docs_auditor`; `sandbox_mode = "read-only"`, не пишут код/доки, не коммитят ([architecture_auditor.toml](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/.codex/agents/architecture_auditor.toml)).
- **Write-limited reviewer:** `code_reviewer`; имеет право только на один Batched Code Review Report в `docs/codex/reports/`, не правит production-код и не утверждает реализацию.
- **7 skills:** reasoning-patterns, audit-only, report-writing, subagent-routing, review-code, write-tests, docs-update.
- **ExecPlan** — living-спецификация для существенной работы: Progress, Surprises, Decision Log, Outcomes, validation, recovery ([PLANS.md, строки 84–120](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/.agents/PLANS.md#L84-L120)).

Это сильнее AI Pilot в **независимости проверки**: аудитор и ревьюер — отдельные роли с ограниченными полномочиями. AI Pilot сознательно работает в одном чате и запрещает субагентов, поэтому его review — это самопроверка того же агента.

### 3.7. Локальная инфраструктура PowerShell

`scripts/command-center.ps1` (1 718 строк) — не «запуск всего», а инфраструктурный слой ([TOOLING.md](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/docs/guide/TOOLING.md)):

- реестр managed-проектов и папок;
- копирование `.agents/`, `.codex/`, `docs/codex/reasoning/` по точным путям с SHA-256;
- обновление общего блока `AGENTS.md` между маркерами, сохраняя проектную часть;
- управляемый блок `.gitignore`;
- атомарная запись, проверки пути, privacy-untracking;
- изолированный временный Git index для служебного коммита;
- push preflight: local HEAD vs remote SHA, повторная проверка перед push и после;
- опциональный Windows Scheduled Task Guard каждые 30 минут.

Сильная инженерная деталь: **операции изменения защищены expected state → verify → mutate → verify**, а не «сделай и надеясь». Слабость: Windows-only, `gh`-зависимость, нет тестов на 1 718 строк, Guard — это восстановление инфраструктуры, а не контроль продукта.

### 3.8. Управление и безопасность

- Человек утверждает архитектуру, scope, реализацию и commit.
- Codex не делает staging/commit/push без явной инструкции ([OPS, строки 101–118](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/OPS_CENTER_CODEX_PROTOCOL.md#L101-L118)).
- Review требует disposition для P0/P1/P2: fixed now, accepted risk, deferred, converted to task, rejected, keep as-is ([Stage Plan, строки 554–587](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Stage_Plan_Protocol.md#L554-L587)).
- Stop conditions и approval boundaries заданы текстом; машинное enforcement — только sandbox_mode субагентов и PowerShell-проверки, не весь протокол.

---

## 4. Архитектура AI Pilot

### 4.1. Форм-фактор

AI Pilot — bundle-плагин DeepSeek Harness: Host-часть (`index.js`), Client-часть (`client.js`), общий `server.js` для опциональной истории. Он живёт в текущем чате и не создаёт отдельные сессии/субагентов ([ARCHITECTURE.md](ARCHITECTURE.md)).

### 4.2. Состояние как проекция

Состояние — чистый fold по session log: `aipilotProjection` (`stateVersion` 8) восстанавливает board после resume/fork/reload. Действия модели (`aipilot` tool) и команды пользователя меняют projection только после успешного `tool/result`/`command/done`. Это даёт **детерминированную воспроизводимость** и отсутствие «потерянного» промежуточного состояния.

### 4.3. Конвейер и гейты

- 5 режимов: agent, architecture, plan, review, layout.
- 11 фаз: intake → planner → plan-review → team-design → clarify → acceptance → approval → execute → verify → review → report.
- Workflow steps (recall, clarify, research, plan, review, execute, verify, summarize, chunk, handoff).
- Plan → интерактивная карточка → step-карточки; auto/force; guard блокирует преждевременные мутации.

Гейты granular (план, шаг), но их enforcement — код и tool policy, а не текстовый протокол. Это лучше для UX и хуже для стратегических решений: AI Pilot не знает «Stage Brief» и «Decision gate» как first-class сущности.

### 4.4. Промпт и контекст

`promptText` собирает base + режим + стадию + workflow + gate + память + final; бюджет токенов и сжатие. Есть recall проектной памяти (SQLite chunks). Это автоматический context assembly «под капотом», в отличие от ручного sequential bootstrap Command Center. AI Pilot экономит контекст на отдельном запросе, но не строит долгоживущую проектную картину уровня четырёх Library-файлов.

### 4.5. Память и артефакты

- `~/.dsh/aipilot/aipilot.db` — board/history/prompts.
- `<project>/.aipilot/memory.db` — семантические chunks проекта.
- `.aipilot/{plans,reports,questions}/*.md` — планы, отчёты, вопросы.
- `task.detail.get` — окно «Подробно»; «Сводка» — список md-файлов.

Это практичная, но более «плоская» память: задачи и артефакты, а не формальные PROJECT_DEFINITION/ARCHITECTURE/STAGE_PLAN.

### 4.6. Исполнение и безопасность

- Tool guard блокирует мутации до плана/шага.
- Auto/force: «Авто» сохраняет план-карточку, «!» подтверждает всё.
- `server.js`: `timingSafeEqual`, лимиты, таймауты, `nosniff`.
- Path validation для Markdown/summary; `.aipilot` не попадает в docs viewer.
- Git-обновление: `update.check`/`update.apply` только для чистого клона с правильным origin.

AI Pilot лучше защищён **на уровне кода**, но не имеет ролевой модели «независимый аудитор/ревьюер»; review — это тот же агент.

### 4.7. Эксплуатация

44 теста, CI, semver, tag `v1.7.0`, self-update, публичный README, MIT, SECURITY. Это ближе к промышленному ПО, чем к протокольному репозиторию.

---

## 5. Сходства

| Общее | Command Center | AI Pilot |
|---|---|---|
| План до реализации | Stage Plan/OPS Task | `plan` + review |
| Явные гейты | Gate/Decision gate | plan/step cards |
| Разделение контекста | role, AGENTS, routes, skills | base/mode/stage/workflow/memory |
| Память проекта | Library 4 файла | SQLite + `.aipilot` md |
| Review перед завершением | Review/Fix-loop | result criteria/checks |
| Защита от расширения scope | Stage Brief, guardrails | planning guard, criteria |
| Человек утверждает | да, всегда | да, кроме force |

Оба проекта решают одну проблему: **как не потерять контекст, решения и границы при длительной работе с ИИ**. Решают разными средствами: Command Center — процессом и ролями, AI Pilot — кодом и UI.

---

## 6. Различия по 12 измерениям

| # | Измерение | Command Center | AI Pilot | Победитель |
|---|---|---|---|---|
| 1 | Форм-фактор | протоколы + PowerShell + два инструмента | DSH-плагин в одном чате | AI Pilot (удобство), CC (переносимость) |
| 2 | Оркестратор | человек + ChatGPT + Codex | код + модель в чате | AI Pilot (автоматизация), CC (контроль) |
| 3 | Контекст | ручной sequential bootstrap, L0–L5 | автоматическая сборка промпта | CC (глубина), AI Pilot (простота) |
| 4 | Планирование | Stage/Step/Gate/Decision gate | план + шаги + карточки | CC (стратегия), AI Pilot (тактика) |
| 5 | Гейты | человеческие решения | tool-enforced карточки | AI Pilot (enforcement), CC (смысл) |
| 6 | Review | независимые аудиторы + P0/P1/P2 + diff | self-review + criteria/checks | CC |
| 7 | Состояние | 4 owners, generations, recovery | projection + SQLite | CC (семантика), AI Pilot (детерминизм) |
| 8 | Мультиагентность | 4 TOML-субагента | single-chat, subagents запрещены | CC |
| 9 | Инструменты | 1 718 строк PowerShell, Guard | JS-плагин, Git update | AI Pilot (кроссплатформенность), CC (локальная инфраструктура) |
| 10 | Безопасность | approvals, sandbox_mode, path checks | token auth, path validation, guard | ничья (разные слои) |
| 11 | Установка/обновление | клон, Windows, ChatGPT/Codex | bundle, CI, semver self-update | AI Pilot |
| 12 | Тесты/наблюдаемость | нет тестов/CI, файлы/диффы | 44 теста, CI, detail/events | AI Pilot |

### 6.1. Форм-фактор и границы

Command Center — **методология**, которая работает поверх чужих инструментов. AI Pilot — **продукт**, который сам является частью инструмента. Отсюда все производные различия: CC можно переносить между ChatGPT/Codex/другими агентами, но нельзя «просто установить»; AI Pilot ставится как плагин, но привязан к DSH.

### 6.2. Кто оркестрирует

В Command Center оркестратор — **человек + ChatGPT**, а Codex — исполнитель. В AI Pilot оркестратор — **сам плагин**: он ведёт board, стадии, карточки, guard. Это меняет природу ошибок: у CC — «человек забыл передать/обновить», у AI Pilot — «код/модель неверно интерпретировали состояние».

### 6.3. Контекст

Command Center тратит больше усилий на **что читать и в каком порядке**, и меньше — на автоматическое сжатие. AI Pilot наоборот: контекст собирается автоматически, но проектная картина беднее. Для длинного проекта CC даёт более управляемый контекст; для одной задачи AI Pilot быстрее.

### 6.4. Планирование

CC различает **Stage** (большой блок), **Step** (вопрос), **Gate** (закрытие вопроса) и **Decision gate** (сборка решения). AI Pilot различает **план** и **шаг**, но не имеет Stage как first-class сущности. Для многомесячной работы CC точнее; для задачи на 1–2 часа AI Pilot достаточно.

### 6.5. Гейты

AI Pilot **машинно** требует карточку и блокирует мутации; CC **протокольно** требует approval, но не может гарантировать, что модель его не обойдёт (кроме sandbox-ограничений субагентов). Зато CC различает типы решений (Step Gate vs Decision gate), а AI Pilot — типы карточек (plan/step).

### 6.6. Review

CC: отдельный reviewer, батчи, stable finding IDs, disposition, diff как evidence, запрет «review = approval». AI Pilot: result criteria, checks, files, self-review. CC строже, но дороже; AI Pilot быстрее, но слепее.

### 6.7. Состояние

CC: четыре семантических владельца + generations + optimistic concurrency + recovery. AI Pilot: детерминированный projection + SQLite + md. CC лучше для «что мы решили и почему»; AI Pilot — для «что сейчас происходит и не потерялось ли».

### 6.8. Мультиагентность

CC: read-only аудиторы и write-limited reviewer с явными sandbox-правами. AI Pilot: single-chat, субагенты запрещены. Это осознанный trade-off AI Pilot: нет независимости, но нет и рассинхронизации ролей.

### 6.9. Инструменты

CC: PowerShell-инфраструктура с атомарными записями, SHA-256, privacy-untracking, isolated index, push preflight, Guard. AI Pilot: JS-плагин с API, тестами, CI и self-update. CC сильнее в «наведении порядка в репозиториях», AI Pilot — в «работе из коробки».

### 6.10. Безопасность

CC: человеческие approvals, read-only/write-limited субагенты, stop conditions, path assertions. AI Pilot: code-level auth, token timing-safe, path validation, guard, local data. Оба сильны в своих слоях; ни один не является полноценной security-моделью для недоверенного кода.

### 6.11. Установка и обновление

CC: клон, Windows, ChatGPT web, Codex, `gh`, настройка путей. AI Pilot: DSH bundle, CI, semver, `update.check/apply`. AI Pilot на порядок проще для конечного пользователя.

### 6.12. Тесты и наблюдаемость

CC: нет автотестов/CI; наблюдаемость — файлы, diff, reports, Guard log. AI Pilot: 44 теста, CI, detail window, event log, token stats, summary. AI Pilot инженерно зрелее; CC прозрачнее как процесс.

---

## 7. Сильные и слабые стороны

### 7.1. Command Center

**Сильные:**

- Лучшая модель контекста: sequential bootstrap, L0–L5, skills only when triggered.
- Лучшая review-дисциплина: независимые аудиторы, diff-handoff, P0/P1/P2, Fix-loop.
- Семантическая память проекта: 4 владельца, generations, recovery.
- Ролевая безопасность: read-only/write-limited субагенты, approvals, stop conditions.
- Переносимость процесса между инструментами и проектами; PowerShell-инфраструктура для многих репозиториев.

**Слабые:**

- Человек — обязательная шина; высокая стоимость переключений и риск потери контекста.
- Нет автотестов/CI на 1 718 строк PowerShell; нет LICENSE; публичный AGENTS — шаблон.
- Огромный объём документации и дублирование; риск drift между протоколами.
- Windows-only инфраструктура; зависимость от ChatGPT Library и Codex-специфичных skills/TOML.
- Большая часть правил не enforced машинно; качество зависит от дисциплины модели и человека.

### 7.2. AI Pilot

**Сильные:**

- Интеграция в чат: board, карточки, trace, detail, summary — низкое трение.
- Детерминированное состояние и tool-enforced gates.
- 44 теста, CI, semver, self-update, MIT, security-hardening.
- Локальная изоляция данных; опциональный сервер; path validation.
- Быстрый цикл: один чат, один агент, меньше передач.

**Слабые:**

- Single-agent review: нет независимого аудитора/ревьюера.
- Монолитные `client.js`/`index.js`; сложность поддержки и тестирования UI.
- Привязка к DSH (slots, projection, host reload).
- Нет Stage/Stage Brief/Decision gate как first-class сущностей.
- Нет diff-handoff и finding-ledger уровня CC; result проверяет критерии, но не доказывает качество.
- Ограниченная проектная память по сравнению с четырьмя Library-владельцами.

---

## 8. Риски и ограничения

### Command Center

1. **Protocol drift** — 6 661 строка Markdown, несколько владельцев; при изменении одного протокола легко забыть другой. Нет тестов, которые поймают расхождение.
2. **Human bus** — специалист переносит Task/Brief и результат; при усталости или смене чата контекст теряется.
3. **No license** — правовая неопределённость для повторного использования/форка.
4. **Platform lock-in** — ChatGPT Library, Codex skills/TOML, Windows Scheduled Tasks, PowerShell.
5. **Prompt-only enforcement** — большинство границ держится на инструкциях; sandbox-режимы покрывают только субагентов.
6. **Operational complexity** — новому пользователю нужно понять Stage/OPS/Working State/AGENTS/routes/skills/TOML/Guard.

### AI Pilot

1. **Single-agent blind spots** — тот же агент проверяет свою работу; сложные архитектурные ошибки могут пройти.
2. **Monolith** — 4 393 строки client + 5 252 index; изменения UI/состояния рискованны.
3. **DSH coupling** — slots, projection, host reload; обновление может требовать перезапуска.
4. **Test shape** — 44 теста в основном unit/source-assertions; мало E2E/visual/behavioral сценариев.
5. **No formal threat model** — security hardening есть, но нет систематической модели угроз (кроме server/path).
6. **Update limitation** — self-update работает только для чистого git-клона с правильным origin; иначе manual.

---

## 9. Что стоит перенять AI Pilot

### P0 — дешёво и сразу повышает качество

| Идея CC | Как внедрить в AI Pilot | Эффект |
|---|---|---|
| **Finding ledger + disposition** | В `result`/`task_reports` добавить массив findings: `id`, severity P0–P2, status (`fixed`, `accepted-risk`, `deferred`, `converted`, `rejected`, `keep`), evidence. Отображать в «Подробно» и отчёте. | Review перестаёт быть «галочкой»; видно, что осталось. |
| **Repo change handoff** | В result сохранять `git diff --stat`, `git diff --check`, список изменённых файлов и diff-артефакт в `.aipilot/diffs/<task>.diff` (опционально). | Проверяемые изменения, а не только summary. |
| **Stop conditions** | Формализовать в prompt/guard: при конфликте scope/architecture/approval — остановка и вопрос, а не «догадка». | Меньше скрытого расширения scope. |

### P1 — средняя стоимость, сильный эффект

| Идея CC | Как внедрить | Эффект |
|---|---|---|
| **Четыре владельца проекта** | Добавить в `.aipilot/` файлы `PROJECT_DEFINITION.md`, `ARCHITECTURE.md`, `STAGE_PLAN.md`, `OPERATION_MEMORY.md`; писать/читать через API, версионировать `g000001` или `updatedAt` + optimistic lock. | Долгая проектная память, а не только task memory. |
| **ExecPlan** | Для крупных задач сохранять `.aipilot/plans/<task>.md` уже есть; добавить секции Progress, Surprises, Decision Log, Outcomes, Validation/Recovery. | Лучше восстановление после паузы. |
| **L0–L5 routing** | Добавить в prompt/режим выбор «веса» анализа: L0 простой, L2 шаги, L3 аудит, L4 архитектура. Не читать всё по умолчанию. | Экономия контекста и меньше шума. |
| **Stage/Decision gate** | Ввести Stage как набор задач/шагов с явным `Decision gate` и Stage Brief перед крупным планом. | Стратегическая рамка для многомесячной работы. |

### P2 — дороже, но усиливает независимость

| Идея CC | Как внедрить | Эффект |
|---|---|---|
| **Независимый аудитор** | Если DSH позволит — отдельный read-only субагент/линза для architecture/test/docs review; иначе — отдельный «review pass» с другим prompt и запретом правок. | Снижение self-review bias. |
| **Batch review** | Для больших diff/отчётов — batch-режим с промежуточными dispositions. | Контроль качества на больших изменениях. |
| **Commit cleanup/remote verification** | Опциональный финальный commit/push с preflight и проверкой remote SHA. | Воспроизводимый результат. |

**Приоритет:** P0 — в следующем релизе; P1 — после стабилизации; P2 — по запросу.

---

## 10. Что не стоит копировать

1. **Человека как обязательную шину** — AI Pilot выигрывает именно интеграцией; не превращайте его в ручной перенос файлов.
2. **Гигантские протоколы без исполняемых тестов** — 6 661 строка Markdown не заменяет guard/CI.
3. **Windows-only PowerShell** — для публичного AI Pilot нужна кроссплатформенность; лучше Node.js + API.
4. **ChatGPT Library generations как основную модель** — это платформенная особенность; AI Pilot может использовать SQLite + версионируемые md, проще и переносимо.
5. **Дублирование правил в нескольких документах** — один источник истины + генерация/проверка.
6. **Отсутствие LICENSE/CI** — публичному репозиторию нужны лицензия и автоматические проверки (у AI Pilot уже есть).

---

## 11. Выбор по сценарию

| Сценарий | Рекомендация |
|---|---|
| Ежедневные задачи в одном чате, быстрый цикл | **AI Pilot** |
| Длинный проект на месяцы, много архитектурных решений | **Command Center** (или гибрид: CC-процесс + AI Pilot runtime) |
| Нужен независимый аудит кода/тестов/документации | **Command Center** |
| Нужна установка «в один клик» и self-update | **AI Pilot** |
| Работа в Windows-репозиториях с массовой синхронизацией | **Command Center** PowerShell |
| Работа в нескольких ОС/редакторах | **AI Pilot** |
| Нужна строгая трассировка «решение → Stage Brief → diff → review → commit» | **Command Center** |
| Нужна автоматическая защита от преждевременных изменений | **AI Pilot** |

---

## 12. Итоговая оценка

- **Command Center 7af70b4** — зрелая **методология управления длинной разработкой**. Её ценность — в контекст-инжиниринге, ролевой модели, review-дисциплине и семантической памяти. Её цена — человек-шина, объём, отсутствие тестов/лицензии и платформенная привязка.
- **AI Pilot 1.7.0** — зрелый **исполняемый оркестратор для чата**. Его ценность — в интеграции, детерминизме, гейтах, тестах, обновлении и локальной изоляции данных. Его цена — single-agent review, монолитность и привязка к DSH.

**Практический вывод:** не заменять AI Pilot на Command Center и наоборот. Сильная стратегия — **взять у Command Center дисциплину контекста/review/памяти, а у AI Pilot — исполнение, UX и инженерную эксплуатацию**. Конкретные P0/P1 шаги — в разделе 9.

Числовые оценки и два весовых профиля: [COMPARISON_SCORECARD.md](COMPARISON_SCORECARD.md).

---

## Приложение A. Карта доказательств

| Утверждение | Источник |
|---|---|
| Две среды и человек-шина | [SYSTEM.md, 9–54](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/docs/guide/SYSTEM.md#L9-L54) |
| Stage/Step/Step-loop/Gate/Decision gate | [Stage Plan, 43–68](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Stage_Plan_Protocol.md#L43-L68) |
| Sequential bootstrap и L0–L5 | [AGENTS.md, 80–150](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/AGENTS.md#L80-L150) |
| Repo change handoff и diff | [Stage Plan, 474–552](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Stage_Plan_Protocol.md#L474-L552) |
| Review dispositions P0/P1/P2 | [Stage Plan, 554–587](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Stage_Plan_Protocol.md#L554-L587) |
| Четыре владельца памяти | [LIBRARY.md, 13–26](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/docs/guide/LIBRARY.md#L13-L26) |
| Generation/optimistic concurrency | [Working State, 56–93](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/Command_Center_Working_State_Protocol.md#L56-L93) |
| 4 read-only/write-limited субагента | [.codex/agents](https://github.com/Vkuvalin/command-center-public/tree/7af70b4/.codex/agents) |
| PowerShell 1 718 строк | `scripts/command-center.ps1` (локальный клон) |
| AGENTS-заглушки | [AGENTS.md, 244–268](https://github.com/Vkuvalin/command-center-public/blob/7af70b4/AGENTS.md#L244-L268) |
| AI Pilot projection/stateVersion 8 | [ARCHITECTURE.md](ARCHITECTURE.md), `../index.js` |
| AI Pilot 44 теста | `node scripts/test-orchestrator.mjs` |
| AI Pilot CI/MIT/1.7.0 | `../package.json`, `../../.github/workflows/ci.yml`, `../../LICENSE` |

## Приложение B. Ограничения анализа

- Command Center не запускался в ChatGPT/Codex; выводы о поведении — из протоколов и кода, а не из наблюдения.
- Публичный `AGENTS.md` — шаблон; реальный проект может иметь заполненные секции и другую дисциплину.
- Нет LICENSE: права на переиспользование не оценивались юридически.
- AI Pilot тесты в основном unit/source-level; E2E/visual-поведение не проверялось в браузере.
- Оценки 1–5 — экспертные, а не измеренные; scorecard позволяет пересчитать при других весах.

## Приложение C. Глоссарий

| Термин | Смысл |
|---|---|
| **Stage** | крупный блок работы с целью и границами |
| **Step** | один текущий вопрос внутри Stage |
| **Step-loop** | уточнения внутри Step без фиксированного числа |
| **Gate** | закрытие решения по Step |
| **Decision gate** | сборка/проверка решения по всему Stage |
| **Stage Brief** | подробная approved-спецификация для OPS Task |
| **OPS Task** | контракт задания Codex |
| **Repo change handoff** | проверяемый пакет изменений: status/diff/checks |
| **ExecPlan** | living-план существенной локальной работы |
| **Projection** | свёрнутое состояние AI Pilot из session log |
| **Gate card** | интерактивная карточка подтверждения AI Pilot |
