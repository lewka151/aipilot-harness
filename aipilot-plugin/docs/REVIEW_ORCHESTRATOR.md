# Ревью оркестратора AI Pilot

Дата: 2026-12-08. Область: промпты, workflow-шаги, режимы, стадии, запуск задачи,
phase/followup, guard, карточки подтверждения, команды `/aipilot`, финальный
результат и работа агентов.

## Метод

- Прочитаны: `prompts/base.md`, `prompts/modes/*.md`, `prompts/stages/*.md`,
  `prompts/steps/*.md`, сиды `defaultWorkflowSteps`/`SHIPPED_*_HASHES`,
  `phasePrompt`, `taskKickoffPrompt`, `followupPrompt`, `phaseSteerKind`,
  `planningGuardReason`, `askAipilotGate`, `assistantPrintedStep`,
  `concludeTurn`, `parseCommand`, `config.get`, `buildTaskDetail`.
- Сверено с фактическим поведением после t1–t4: шаг печатается в чате,
  поле ответа карточки = feedback, «Авто» пропускает карточки, но не шаг,
  `/aipilot execute|revise` существуют в `parseCommand`.

## Находки и действия

| # | Область | Находка | Действие |
|---|---------|---------|----------|
| 1 | Запуск/phase | `phasePrompt`, `taskKickoffPrompt`, `followupPrompt` не требовали печати шага в чате перед `step` | Добавлено требование в `index.js`; согласовано со `stages/executing.md` и `steps/execute.md` |
| 2 | План | Нигде не сказано, что гейтами считаются только верхнеуровневые пункты; вложенные подпункты игнорируются `majorPlanItems` | Правило добавлено в `modes/agent.md`, `stages/planning.md`, `steps/plan.md` |
| 3 | Авто | «Авто» описан в базовом промпте, но не в phase/followup и не в `stages/executing.md` | Добавлено: карточки пропускаются, чат-шаг/прогресс/проверки — нет |
| 4 | Ревью | `stages/review.md` говорил «в других режимах вердикт применяет pipeline» — неточно для plan mode | Уточнено: layout — автоматически, agent — карточка, plan — awaiting-approval |
| 5 | Plan mode | Режим не говорил сохранять план через tool и как начинать исполнение | Добавлено в `modes/plan.md`: `plan` + `/aipilot execute`/`revise` |
| 6 | Layout | Формулировка guard «until the review approves the task» расходилась с фактическим вердиктом плана | Заменено на «until the plan review verdict is applied» |
| 7 | none | «Следующее сообщение становится задачей» не оговаривало, что AI Pilot включён | Уточнено в `stages/none.md` |
| 8 | Карточки | Проверено: поле ответа = feedback, закрытие без текста = ожидание, нет кнопки «запросить изменения» | Изменений не требуется; поведение оставлено, покрыто тестами |
| 9 | Команды | `stages/awaiting-approval.md` ссылается на `/aipilot execute|revise` | Проверено в `parseCommand`: команды существуют, текст оставлен |
| 10 | Старт | Kickoff сразу требовал план, не оставляя места уточнениям | Добавлены до трёх вопросов `ask_user_question`, если ответ меняет результат |
| 11 | Ревью-шаг | `steps/review.md` не различал карточку agent и автовердикт layout | Уточнено |
| 12 | Проверка | `steps/verify.md` требовал команды, но не поведение | Добавлена проверка изменённой поверхности |
| 13 | Редакторы | Инструкции режима были высотой `rows:3`; base/stage-промпты не редактировались в настройках | `rows:16`, `min-height:360px`; таблица `prompt_texts`, API `texts.save`, секция «Тексты оркестратора» |

## Что оставлено без изменений

- `planningGuardReason`: блокирует мутации до подтверждения плана/шага; сообщения
  соответствуют действиям `plan`/`review`/`step`.
- `GATE_LABELS`: один вариант подтверждения + поле ответа; «Авто» пропускает
  карточки на уровне `autoApproves`.
- Финальный результат: обязательные критерии, автозавершение задачи.
- Single-session: без субагентов и новых сессий; work только в текущем чате.
- Команды `/aipilot`: `mode`, `add`, `start`, `execute`, `revise`, `status`,
  `remove`, `auto`, `clear`, `reset`, `off` — все разобраны и обработаны.

## Риски и что осталось непроверенным

- Живой клик по высокому редактору и секции «Тексты оркестратора» после
  HMR/refresh не автоматизирован: проверено кодом, тестами и `node --check`.
- Существующие строки `prompt_texts` не перезаписываются при обновлении
  плагина (правки пользователя сохраняются); новые ключи сидятся из файлов.
- HMR-перезагрузка host-кода нужна для новых текстов и API; клиенту — refresh.
