window.__ModuleLoader__.load({
  id: '@local/aipilot',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'aipilot'
    // Agent is first on purpose: it is the default execution mode.
    const MODES = [
      { id: 'agent', key: 'mode.agent' },
      { id: 'project', key: 'mode.project' },
      { id: 'architecture', key: 'mode.architecture' },
      { id: 'plan', key: 'mode.plan' },
      { id: 'review', key: 'mode.review' },
      { id: 'layout', key: 'mode.layout' },
    ]
    const MODE_KEY = Object.fromEntries(MODES.map(mode => [mode.id, mode.key]))
    const WORKFLOW_KINDS = ['recall', 'clarify', 'research', 'plan', 'review', 'execute', 'verify', 'summarize', 'chunk', 'handoff', 'instruction']
    const WORKFLOW_STAGES = ['any', 'planning', 'review', 'awaiting-approval', 'executing', 'done']
    const STATUS_KEY = {
      queued: 'status.queued',
      active: 'status.active',
      blocked: 'status.blocked',
      done: 'status.done',
    }
    const STAGE_KEY = {
      planning: 'stage.planning',
      review: 'stage.review',
      'awaiting-approval': 'stage.awaiting-approval',
      executing: 'stage.executing',
      done: 'stage.done',
    }

    // Generated from locale/ui.en.json and locale/ui.ru.json; run npm run sync:locales.
    // Generated from locale/ui.en.json and locale/ui.ru.json; run npm run sync:locales.
    // Generated from locale/ui.en.json and locale/ui.ru.json; run npm run sync:locales.
    // Generated from locale/ui.en.json and locale/ui.ru.json; run npm run sync:locales.
    // Generated from locale/ui.en.json and locale/ui.ru.json; run npm run sync:locales.
    // Generated from locale/ui.en.json and locale/ui.ru.json; run npm run sync:locales.
    // Generated from locale/ui.en.json and locale/ui.ru.json; run npm run sync:locales.
    const en = {
  "mode.architecture": "Architecture",
  "mode.plan": "Plan",
  "mode.review": "Review",
  "mode.layout": "Layout",
  "mode.agent": "Agent",
  "mode.project": "Project",
  "mode.off": "No mode",
  "modes.label": "AI Pilot mode",
  "title": "AI Pilot",
  "empty": "No tasks yet. Tasks appear automatically from your chat messages.",
  "start.label": "Start task in the current mode",
  "start.active": "This task is already active",
  "start.otherActive": "Finish or pause the active task first",
  "done.label": "Mark task done",
  "remove.label": "Remove task",
  "clear.label": "Clear done",
  "reset.label": "Reset board",
  "off.label": "Turn off AI Pilot",
  "close.label": "Close AI Pilot panel",
  "remove.confirm": "Remove “{title}” from the board?",
  "reset.confirm": "Reset the whole AI Pilot board? This cannot be undone.",
  "auto.short": "AUTO",
  "auto.label": "Auto",
  "auto.hint": "Auto-confirm all AI Pilot requests (plan, steps and tool approvals)",
  "command.empty": "The board is empty.",
  "status.queued": "Queued",
  "status.active": "Active",
  "status.blocked": "Blocked",
  "status.done": "Done",
  "error.label": "AI Pilot command failed",
  "busy.label": "Applying AI Pilot change…",
  "notice.added": "Task added.",
  "notice.started": "Task started.",
  "notice.done": "Task marked done.",
  "notice.removed": "Task removed.",
  "notice.cleared": "Done tasks cleared.",
  "notice.reset": "Board reset.",
  "notice.off": "AI Pilot off.",
  "notice.autoOn": "Auto-approve armed.",
  "notice.autoOff": "Auto-approve off.",
  "view.tasks": "Tasks",
  "view.settings": "Settings",
  "view.history": "History",
  "history.title": "AI Pilot history",
  "settings.title": "AI Pilot settings",
  "settings.open": "Open AI Pilot settings",
  "history.device": "Device",
  "history.refresh": "Refresh",
  "history.empty": "No AI Pilot requests yet.",
  "history.local": "local",
  "history.remote": "shared",
  "history.tasks": "Tasks",
  "history.noTasks": "No tasks yet.",
  "history.detail": "Details",
  "history.hide": "Collapse",
  "history.fullDetail": "Log details",
  "current.plan": "Plan",
  "current.steps": "Steps",
  "current.process": "Process",
  "current.done": "Completed",
  "current.step": "Step",
  "current.planItem": "Plan item",
  "current.stage": "Stage",
  "current.report": "Report",
  "current.error": "Error",
  "current.stopped": "Stopped",
  "current.gate": "Confirmation",
  "current.planConfirmed": "Plan confirmed",
  "gate.waiting": "waiting for confirmation",
  "gate.confirmed": "confirmed",
  "gate.revise": "needs rework",
  "gate.skipped": "skipped",
  "phase.intake": "Intake",
  "phase.planner": "Planner",
  "phase.plan-review": "Plan review",
  "phase.team-design": "Team design",
  "phase.clarify": "Clarify",
  "phase.acceptance": "Acceptance",
  "phase.approval": "Approval",
  "phase.execute": "Execute",
  "phase.verify": "Verify",
  "phase.review": "Review",
  "phase.report": "Report",
  "summary.title": "Work summary",
  "summary.files": "files",
  "summary.checks": "checks",
  "summary.noResult": "Task completed.",
  "summary.open": "Details",
  "summary.plan": "Plan",
  "summary.report": "Report",
  "summary.digest": "Summary",
  "force.short": "!",
  "force.label": "!",
  "force.hint": "Confirm absolutely everything automatically: plan, steps, questions and tool approvals",
  "planView.title": "Task plan",
  "planView.empty": "No plan saved for this task.",
  "reportView.title": "Task report",
  "reportView.empty": "No report saved for this task yet.",
  "digest.title": "Reports and plans",
  "digest.open": "Open the reports and plans summary",
  "digest.button": "Summary",
  "digest.plans": "Plans",
  "digest.reports": "Reports",
  "digest.questions": "Questions",
  "digest.empty": "No markdown files yet.",
  "digest.loading": "Loading markdown…",
  "digest.error": "Summary request failed",
  "digest.refresh": "Refresh",
  "digest.search": "Search files",
  "digest.truncated": "The list is truncated by the safety limit.",
  "digest.task": "Task",
  "detail.title": "Work details",
  "detail.mode": "Mode",
  "detail.status": "Status",
  "detail.plan": "Plan and progress",
  "detail.project": "Project library",
  "detail.projectEmpty": "Project library is not initialized.",
  "detail.runbook": "Deterministic runbook",
  "detail.runbookEmpty": "No runbook planned.",
  "detail.depth": "Depth and dynamic stages",
  "detail.depthEmpty": "Depth is not assessed yet.",
  "detail.depthAuto": "auto",
  "detail.depthUser": "user",
  "detail.result": "Result",
  "detail.files": "Changed files",
  "detail.checks": "Checks",
  "detail.notes": "Notes",
  "detail.empty": "No data saved.",
  "detail.steps": "Major steps",
  "detail.planSteps": "Plan steps",
  "detail.workflowSteps": "Workflow steps",
  "detail.stepsEmpty": "No steps yet.",
  "detail.prompts": "Orchestrator prompts",
  "detail.promptAssembled": "Assembled prompt",
  "detail.promptMode": "Mode prompt cells",
  "detail.promptStage": "Stage prompt",
  "detail.promptMemory": "Compressed task memory",
  "detail.promptRecalled": "Recalled project memory",
  "detail.promptInstruction": "Instruction ref",
  "detail.chars": "chars",
  "detail.agents": "Agents",
  "detail.agentRoot": "Root agent",
  "detail.agentSubagents": "Subagents",
  "detail.agentNone": "None — AI Pilot works in one chat.",
  "detail.responses": "Request responses",
  "detail.responsesEmpty": "No responses recorded.",
  "detail.events": "Orchestrator events",
  "detail.eventsEmpty": "No events yet.",
  "detail.roleUser": "User",
  "detail.roleAssistant": "Assistant",
  "detail.turn": "turn",
  "detail.turnEmpty": "step",
  "detail.truncated": "truncated",
  "detail.session": "Session",
  "detail.preset": "Preset",
  "detail.cwd": "Workspace",
  "detail.origin": "Origin",
  "detail.provider": "Provider",
  "detail.model": "Model",
  "docs.title": "Markdown files",
  "docs.button": ".md",
  "docs.open": "Open Markdown files",
  "memory.button": "Memory",
  "memory.title": "Project memory",
  "memory.open": "Open project memory",
  "memory.loading": "Loading memory…",
  "memory.empty": "Project memory is not initialized.",
  "memory.save": "Save file",
  "memory.saved": "Saved",
  "memory.error": "Memory request failed",
  "memory.init": "Initialize memory",
  "memory.readOnly": "Read-only in the web version.",
  "web.button": "Web",
  "web.title": "Web server",
  "web.open": "Open web server settings",
  "web.openSettings": "Configure web server",
  "web.hint": "Login-protected access to the native DSH Web UI: projects, chats, questions and AI Pilot modes.",
  "web.settings": "Web access",
  "web.settings.hint": "Runs on port 3331 while Harness is running. Disabled by default; a password is required.",
  "web.running": "Running",
  "web.stopped": "Stopped",
  "web.enable": "Enable",
  "web.disable": "Stop",
  "web.save": "Save settings",
  "web.saved": "Settings saved",
  "web.loading": "Loading web settings…",
  "web.error": "Web server request failed",
  "web.username": "Login",
  "web.password": "Password",
  "web.passwordHint": "Leave empty to keep the current password.",
  "web.port": "Port",
  "web.access": "Access",
  "web.access.local": "This computer only",
  "web.access.lan": "Local network",
  "web.access.internet": "Internet (via tunnel/reverse proxy)",
  "web.publicUrl": "Public URL",
  "web.publicUrlHint": "Optional; used for links and Secure cookies behind HTTPS.",
  "web.trustProxy": "Trust X-Forwarded-Proto from a reverse proxy",
  "web.copy": "Copy link",
  "web.copied": "Link copied",
  "web.openLink": "Open",
  "web.needPassword": "Set a password before enabling the web server.",
  "web.internetWarn": "Internet mode binds 0.0.0.0 and allows plain HTTP. Traffic is not encrypted: use a strong password, and prefer HTTPS when available.",
  "web.target": "DSH origin",
  "web.noUrl": "No URL yet",
  "web.refresh": "Refresh",
  "docs.search": "Search files",
  "docs.refresh": "Refresh",
  "docs.empty": "No Markdown files found.",
  "docs.loading": "Loading Markdown…",
  "docs.error": "Markdown request failed",
  "docs.raw": "Raw",
  "docs.preview": "Preview",
  "docs.files": "Files",
  "docs.workspace": "Workspace",
  "docs.truncated": "The file list was truncated by the safety limit.",
  "docs.linkMissing": "Linked Markdown file not found",
  "docs.copyPath": "Copy path",
  "docs.imageFailed": "Image unavailable",
  "language.label": "Reply language",
  "language.auto": "Auto-detect",
  "language.ru": "Russian",
  "language.en": "English",
  "settings.language": "Language",
  "settings.language.hint": "Hard contract for every request: reply and user-facing task output use this language.",
  "plugin.title": "AI Pilot server and language",
  "plugin.hint": "Use one shared server for history from all computers. Each installation needs a unique device and the same token.",
  "plugin.server": "Shared history server",
  "plugin.host": "Server IP / host",
  "plugin.port": "Port",
  "plugin.token": "Token",
  "plugin.device": "Device name",
  "plugin.deviceId": "Device id",
  "plugin.test": "Test connection",
  "plugin.sync": "Sync now",
  "plugin.saved": "Server settings saved.",
  "plugin.disabled": "Server sync is disabled.",
  "plugin.lastSync": "Last sync",
  "plugin.lastError": "Last error",
  "plugin.git": "Git sync",
  "plugin.git.hint": "Dedicated .aipilot/sync repository. Source files are never committed.",
  "plugin.gitRemote": "Remote URL",
  "plugin.gitBranch": "Branch",
  "plugin.gitAutoCommit": "Commit each completed task",
  "plugin.gitAutoPush": "Push after commit",
  "plugin.gitSync": "Sync now",
  "plugin.gitLast": "Last Git sync",
  "turn.current": "Current AI Pilot task",
  "turn.open": "Open task",
  "views.label": "Panel sections",
  "settings.loading": "Loading settings…",
  "settings.error": "Settings request failed",
  "settings.saved": "Settings saved.",
  "settings.retry": "Retry",
  "settings.save": "Save",
  "settings.add": "Add step",
  "settings.addTitle": "New step title",
  "settings.addBody": "New step text",
  "settings.addRequired": "Enter a step title.",
  "settings.enabled": "Enabled",
  "settings.up": "Move up",
  "settings.down": "Move down",
  "settings.remove": "Delete step",
  "settings.prompt.title": "Step title",
  "settings.prompt.body": "Step text",
  "settings.prompts": "Mode prompts",
  "settings.prompts.hint": "Ordered steps appended while this mode is active.",
  "settings.texts": "Orchestrator texts",
  "settings.texts.hint": "Base prompt and every stage prompt; saved to the database and used from the next turn.",
  "settings.texts.empty": "No stored prompt texts yet.",
  "settings.texts.base": "Base prompt",
  "settings.texts.stage": "Stage",
  "settings.texts.stageNone": "No active task",
  "settings.texts.stagePlanning": "Planning",
  "settings.texts.stageReview": "Review",
  "settings.texts.stageAwaiting": "Awaiting approval",
  "settings.texts.stageExecuting": "Executing",
  "settings.texts.stageDone": "Done",
  "settings.mode": "Mode to configure",
  "settings.emptyPrompts": "No steps for this mode yet.",
  "settings.final": "Final result",
  "settings.final.hint": "What the active task must deliver before it is done.",
  "settings.final.title": "Result title",
  "settings.final.instructions": "Instructions",
  "settings.final.criteria": "Criteria (one per line)",
  "settings.final.requireFiles": "Require changed files",
  "settings.final.requireChecks": "Require checks",
  "settings.memory": "Memory compression",
  "settings.memory.hint": "Older task memory is compressed to fit the limit.",
  "settings.memory.maxChars": "Maximum characters",
  "settings.memory.maxPromptTokens": "Prompt token budget",
  "settings.memory.chunkLimit": "Recalled chunks",
  "settings.memory.invalid": "Maximum characters, token budget, and chunks must be positive numbers.",
  "settings.history": "History",
  "settings.history.empty": "No revisions yet.",
  "settings.history.restore": "Restore",
  "settings.history.current": "current",
  "settings.workflow": "Workflow steps",
  "settings.workflow.hint": "Recall, instruction, verification, and post-task steps in execution order.",
  "settings.workflow.empty": "No workflow steps yet.",
  "settings.workflow.kind": "Kind",
  "settings.workflow.stage": "Stage",
  "settings.workflow.add": "Add step",
  "settings.workflow.title": "Step title",
  "settings.workflow.body": "Step instruction",
  "settings.project": "Project memory",
  "settings.project.hint": "Compact task summaries and semantic chunks stored inside the project.",
  "settings.project.path": "Database",
  "settings.project.chunks": "Chunks: {chunks} · estimated tokens: {tokens}",
  "settings.project.none": "No project memory yet. It is created after the first completed task.",
  "settings.web": "Web server",
  "settings.web.hint": "Mobile-friendly web access on port 3331; off by default.",
  "settings.web.open": "Open web server settings",
  "settings.tokens": "Token economy",
  "settings.tokens.hint": "Prompt budget {budget}, {prompts} prompt cells, {revisions} revisions.",
  "settings.result": "Active task result",
  "settings.result.hint": "Final result of the active task.",
  "settings.result.summary": "Summary",
  "settings.result.files": "Files (one per line)",
  "settings.result.checks": "Checks (one per line)",
  "settings.result.criteria": "Satisfied criteria",
  "settings.result.notes": "Notes",
  "settings.result.validate": "Validate",
  "settings.result.noResult": "No result saved yet.",
  "settings.result.status": "Status",
  "settings.result.passed": "Passed",
  "settings.result.failed": "Failed",
  "settings.result.errors": "Errors",
  "settings.result.validated": "Result validated.",
  "settings.taskMemory": "Task memory",
  "settings.taskMemory.hint": "Plan and memory of the active task.",
  "settings.taskMemory.plan": "Plan",
  "settings.taskMemory.memory": "Memory",
  "settings.taskMemory.compressed": "Compressed memory",
  "settings.taskMemory.stats": "Plan {planChars} · Memory {memoryChars} · Compressed {compressedChars}",
  "settings.taskMemory.empty": "No plan or memory yet.",
  "settings.dbPath": "Settings database",
  "settings.updates": "Updates",
  "settings.updates.hint": "Compare the installed version with the GitHub main branch and fast-forward the Git checkout.",
  "settings.updates.current": "Installed version",
  "settings.updates.latest": "Latest version",
  "settings.updates.check": "Check for updates",
  "settings.updates.apply": "Update",
  "settings.updates.upToDate": "The latest version is installed.",
  "settings.updates.available": "A newer version is available.",
  "settings.updates.applied": "Updated {from} → {to}. Restart DSH to apply the host part.",
  "settings.updates.noChange": "Update applied; the version is unchanged.",
  "settings.updates.manual": "This installation is not a Git checkout. Update it manually:",
  "settings.updates.noGit": "Install from a git clone to enable one-click updates.",
  "settings.updates.dirty": "The checkout has local changes; commit or stash them first.",
  "settings.updates.restart": "Restart DSH after updating.",
  "settings.updates.error": "Update failed",
  "settings.updates.checking": "Checking…",
  "settings.updates.applying": "Updating…",
  "settings.updates.git": "Git checkout",
  "settings.updates.repo": "Repository",
  "stage.planning": "Planning",
  "stage.review": "Review",
  "stage.awaiting-approval": "Awaiting approval",
  "stage.executing": "Executing",
  "stage.done": "Done",
  "stage.label": "Stage",
  "language.custom": "Custom language",
  "settings.language.customLabel": "Language name",
  "settings.language.customPlaceholder": "For example: Deutsch",
  "settings.language.customHint": "Up to 150 characters, one line.",
  "settings.language.translate": "Translate UI",
  "settings.language.recraft": "Recraft translation",
  "settings.language.translationHint": "Creates a task translating locale/ui.ru.json into the selected language. Russian recraft is forbidden.",
  "web.2fa": "Two-factor authentication",
  "web.2fa.hint": "TOTP for Google Authenticator, Yandex Key and compatible apps.",
  "web.2fa.enabled": "2FA enabled",
  "web.2fa.disabled": "2FA disabled",
  "web.2fa.setup": "Enable 2FA",
  "web.2fa.enable": "Confirm code",
  "web.2fa.disable": "Disable 2FA",
  "web.2fa.secret": "Secret (enter manually)",
  "web.2fa.uri": "otpauth:// URI",
  "web.2fa.code": "App code",
  "web.2fa.setupHint": "Scan the QR in your app or enter the secret manually, then confirm the 6-digit code.",
  "web.2fa.qr": "QR code for setup",
  "settings.notes": "MCP for Markdown",
  "settings.notes.hint": "Store documentation and long reports in the connected NoteDiscovery MCP vault. The MCP API key lives in credentials, not in AI Pilot.",
  "settings.notes.enabled": "Use the MCP vault",
  "settings.notes.server": "MCP server name",
  "settings.notes.root": "Root folder",
  "settings.notes.save": "Save MCP"
}
    const ru = {
  "mode.architecture": "Архитектура",
  "mode.plan": "План",
  "mode.review": "Ревью",
  "mode.layout": "Вёрстка",
  "mode.agent": "Агент",
  "mode.project": "Проект",
  "mode.off": "Без режима",
  "modes.label": "Режим AI Pilot",
  "title": "AI Pilot",
  "empty": "Задач пока нет. Они появляются автоматически из сообщений чата.",
  "start.label": "Запустить задачу в текущем режиме",
  "start.active": "Эта задача уже активна",
  "start.otherActive": "Сначала завершите или приостановите активную задачу",
  "done.label": "Отметить выполненной",
  "remove.label": "Удалить задачу",
  "clear.label": "Убрать выполненные",
  "reset.label": "Сбросить доску",
  "off.label": "Выключить AI Pilot",
  "close.label": "Закрыть панель AI Pilot",
  "remove.confirm": "Удалить «{title}» с доски?",
  "reset.confirm": "Сбросить всю доску AI Pilot? Это действие нельзя отменить.",
  "auto.short": "АВТО",
  "auto.label": "Авто",
  "auto.hint": "Автоподтверждение всех запросов AI Pilot (план, шаги и инструменты)",
  "command.empty": "Доска пуста.",
  "status.queued": "В очереди",
  "status.active": "В работе",
  "status.blocked": "Заблокирована",
  "status.done": "Готово",
  "error.label": "Команда AI Pilot не выполнена",
  "busy.label": "Применяю изменение AI Pilot…",
  "notice.added": "Задача добавлена.",
  "notice.started": "Задача запущена.",
  "notice.done": "Задача отмечена выполненной.",
  "notice.removed": "Задача удалена.",
  "notice.cleared": "Выполненные задачи убраны.",
  "notice.reset": "Доска сброшена.",
  "notice.off": "AI Pilot выключен.",
  "notice.autoOn": "Авто-аппрув взведён.",
  "notice.autoOff": "Авто-аппрув выключен.",
  "view.tasks": "Задачи",
  "view.settings": "Настройки",
  "view.history": "История",
  "history.title": "История AI Pilot",
  "settings.title": "Настройки AI Pilot",
  "settings.open": "Открыть настройки AI Pilot",
  "history.device": "Устройство",
  "history.refresh": "Обновить",
  "history.empty": "Запросов AI Pilot пока нет.",
  "history.local": "локально",
  "history.remote": "общая",
  "history.tasks": "Задачи",
  "history.noTasks": "Задач пока нет.",
  "history.detail": "Подробнее",
  "history.hide": "Свернуть",
  "history.fullDetail": "Детали лога",
  "current.plan": "План",
  "current.steps": "Шаги",
  "current.process": "Процесс",
  "current.done": "Выполнено",
  "current.step": "Шаг",
  "current.planItem": "Пункт плана",
  "current.stage": "Стадия",
  "current.report": "Отчёт",
  "current.error": "Ошибка",
  "current.stopped": "Остановлено",
  "current.gate": "Подтверждение",
  "current.planConfirmed": "План подтверждён",
  "gate.waiting": "ожидает подтверждения",
  "gate.confirmed": "подтверждён",
  "gate.revise": "нужна переработка",
  "gate.skipped": "пропущен",
  "phase.intake": "Приём",
  "phase.planner": "Планировщик",
  "phase.plan-review": "Ревью плана",
  "phase.team-design": "Состав агентов",
  "phase.clarify": "Уточнения",
  "phase.acceptance": "Критерии и тесты",
  "phase.approval": "Утверждение",
  "phase.execute": "Выполнение",
  "phase.verify": "Проверка",
  "phase.review": "Ревью",
  "phase.report": "Отчёт",
  "summary.title": "Итог работы",
  "summary.files": "файлов",
  "summary.checks": "проверок",
  "summary.noResult": "Задача выполнена.",
  "summary.open": "Подробно",
  "summary.plan": "План",
  "summary.report": "Отчёт",
  "summary.digest": "Сводка",
  "force.short": "!",
  "force.label": "!",
  "force.hint": "Автоматически подтверждать вообще всё: план, шаги, вопросы и инструменты",
  "planView.title": "План задачи",
  "planView.empty": "Для этой задачи план не сохранён.",
  "reportView.title": "Отчёт задачи",
  "reportView.empty": "Для этой задачи отчёт ещё не сохранён.",
  "digest.title": "Отчёты и планы",
  "digest.open": "Открыть сводку отчётов и планов",
  "digest.button": "Сводка",
  "digest.plans": "Планы",
  "digest.reports": "Отчёты",
  "digest.questions": "Вопросы",
  "digest.empty": "Markdown-файлов пока нет.",
  "digest.loading": "Загружаю Markdown…",
  "digest.error": "Ошибка запроса сводки",
  "digest.refresh": "Обновить",
  "digest.search": "Поиск файлов",
  "digest.truncated": "Список усечён защитным лимитом.",
  "digest.task": "Задача",
  "detail.title": "Подробности работы",
  "detail.mode": "Режим",
  "detail.status": "Статус",
  "detail.plan": "План и прогресс",
  "detail.project": "Проектная библиотека",
  "detail.projectEmpty": "Проектная библиотека не инициализирована.",
  "detail.runbook": "Детерминированный runbook",
  "detail.runbookEmpty": "Runbook ещё не создан.",
  "detail.depth": "Глубина и динамические стадии",
  "detail.depthEmpty": "Глубина ещё не оценена.",
  "detail.depthAuto": "авто",
  "detail.depthUser": "пользователь",
  "detail.result": "Результат",
  "detail.files": "Изменённые файлы",
  "detail.checks": "Проверки",
  "detail.notes": "Заметки",
  "detail.empty": "Данные пока не сохранены.",
  "detail.steps": "Крупные шаги",
  "detail.planSteps": "Шаги плана",
  "detail.workflowSteps": "Этапы выполнения",
  "detail.stepsEmpty": "Шагов пока нет.",
  "detail.prompts": "Промпты оркестратора",
  "detail.promptAssembled": "Собранный промпт",
  "detail.promptMode": "Ячейки режима",
  "detail.promptStage": "Промпт стадии",
  "detail.promptMemory": "Сжатая память задачи",
  "detail.promptRecalled": "Вспомненная память проекта",
  "detail.promptInstruction": "Ссылка на инструкцию",
  "detail.chars": "симв.",
  "detail.agents": "Агенты",
  "detail.agentRoot": "Основной агент",
  "detail.agentSubagents": "Субагенты",
  "detail.agentNone": "Нет — AI Pilot работает в одном чате.",
  "detail.responses": "Ответы запроса",
  "detail.responsesEmpty": "Ответы не найдены.",
  "detail.events": "События оркестратора",
  "detail.eventsEmpty": "Событий нет.",
  "detail.roleUser": "Пользователь",
  "detail.roleAssistant": "Ассистент",
  "detail.turn": "ход",
  "detail.turnEmpty": "шаг",
  "detail.truncated": "усечено",
  "detail.session": "Сессия",
  "detail.preset": "Пресет",
  "detail.cwd": "Воркспейс",
  "detail.origin": "Источник",
  "detail.provider": "Провайдер",
  "detail.model": "Модель",
  "docs.title": "Markdown-файлы",
  "docs.button": ".md",
  "docs.open": "Открыть Markdown-файлы",
  "memory.button": "Память",
  "memory.title": "Память проекта",
  "memory.open": "Открыть память проекта",
  "memory.loading": "Загружаю память…",
  "memory.empty": "Память проекта не инициализирована.",
  "memory.save": "Сохранить файл",
  "memory.saved": "Сохранено",
  "memory.error": "Ошибка запроса памяти",
  "memory.init": "Инициализировать память",
  "memory.readOnly": "Только просмотр в веб-версии.",
  "web.button": "Веб",
  "web.title": "Веб-сервер",
  "web.open": "Открыть настройки веб-сервера",
  "web.openSettings": "Настроить веб-сервер",
  "web.hint": "Доступ к штатному DSH Web UI по логину и паролю: проекты, чаты, вопросы и режимы AI Pilot.",
  "web.settings": "Веб-доступ",
  "web.settings.hint": "Работает на порту 3331, пока запущен Harness. По умолчанию выключен; нужен пароль.",
  "web.running": "Запущен",
  "web.stopped": "Остановлен",
  "web.enable": "Включить",
  "web.disable": "Остановить",
  "web.save": "Сохранить настройки",
  "web.saved": "Настройки сохранены",
  "web.loading": "Загружаю настройки веб-сервера…",
  "web.error": "Ошибка запроса веб-сервера",
  "web.username": "Логин",
  "web.password": "Пароль",
  "web.passwordHint": "Оставьте пустым, чтобы не менять текущий пароль.",
  "web.port": "Порт",
  "web.access": "Доступ",
  "web.access.local": "Только этот компьютер",
  "web.access.lan": "Локальная сеть",
  "web.access.internet": "Интернет (через туннель/прокси)",
  "web.publicUrl": "Публичный URL",
  "web.publicUrlHint": "Необязательно; для ссылок и Secure-cookie за HTTPS.",
  "web.trustProxy": "Доверять X-Forwarded-Proto от reverse proxy",
  "web.copy": "Копировать ссылку",
  "web.copied": "Ссылка скопирована",
  "web.openLink": "Открыть",
  "web.needPassword": "Задайте пароль перед включением веб-сервера.",
  "web.internetWarn": "Интернет-режим слушает 0.0.0.0 и разрешает простой HTTP. Трафик не шифруется: используйте сильный пароль; HTTPS предпочтителен, если доступен.",
  "web.target": "Origin DSH",
  "web.noUrl": "URL пока нет",
  "web.refresh": "Обновить",
  "docs.search": "Поиск файлов",
  "docs.refresh": "Обновить",
  "docs.empty": "Markdown-файлы не найдены.",
  "docs.loading": "Загружаю Markdown…",
  "docs.error": "Ошибка запроса Markdown",
  "docs.raw": "Исходник",
  "docs.preview": "Просмотр",
  "docs.files": "Файлы",
  "docs.workspace": "Воркспейс",
  "docs.truncated": "Список файлов усечён защитным лимитом.",
  "docs.linkMissing": "Связанный Markdown-файл не найден",
  "docs.copyPath": "Копировать путь",
  "docs.imageFailed": "Изображение недоступно",
  "language.label": "Язык ответа",
  "language.auto": "Определять",
  "language.ru": "Русский",
  "language.en": "English",
  "settings.language": "Язык",
  "settings.language.hint": "Жёсткий контракт каждого запроса: ответ и пользовательский результат задачи на этом языке.",
  "plugin.title": "Сервер AI Pilot и язык",
  "plugin.hint": "Один общий сервер хранит историю со всех компьютеров. На каждой установке нужен свой device и одинаковый токен.",
  "plugin.server": "Сервер общей истории",
  "plugin.host": "IP / хост сервера",
  "plugin.port": "Порт",
  "plugin.token": "Токен",
  "plugin.device": "Имя устройства",
  "plugin.deviceId": "ID устройства",
  "plugin.test": "Проверить соединение",
  "plugin.sync": "Синхронизировать",
  "plugin.saved": "Настройки сервера сохранены.",
  "plugin.disabled": "Синхронизация с сервером выключена.",
  "plugin.lastSync": "Последняя синхронизация",
  "plugin.lastError": "Последняя ошибка",
  "plugin.git": "Git-синхронизация",
  "plugin.git.hint": "Отдельный репозиторий .aipilot/sync. Исходники проекта не коммитятся.",
  "plugin.gitRemote": "URL remote",
  "plugin.gitBranch": "Ветка",
  "plugin.gitAutoCommit": "Коммитить каждую завершённую задачу",
  "plugin.gitAutoPush": "Push после коммита",
  "plugin.gitSync": "Синхронизировать",
  "plugin.gitLast": "Последняя Git-синхронизация",
  "turn.current": "Текущая задача AI Pilot",
  "turn.open": "Открыть задачу",
  "views.label": "Разделы панели",
  "settings.loading": "Загружаю настройки…",
  "settings.error": "Ошибка запроса настроек",
  "settings.saved": "Настройки сохранены.",
  "settings.retry": "Повторить",
  "settings.save": "Сохранить",
  "settings.add": "Добавить шаг",
  "settings.addTitle": "Название нового шага",
  "settings.addBody": "Текст нового шага",
  "settings.addRequired": "Введите название шага.",
  "settings.enabled": "Включено",
  "settings.up": "Переместить вверх",
  "settings.down": "Переместить вниз",
  "settings.remove": "Удалить шаг",
  "settings.prompt.title": "Название шага",
  "settings.prompt.body": "Текст шага",
  "settings.prompts": "Инструкции режима",
  "settings.prompts.hint": "Упорядоченные шаги, добавляемые пока активен этот режим.",
  "settings.texts": "Тексты оркестратора",
  "settings.texts.hint": "Базовый промпт и промпты всех стадий; сохраняются в БД и используются со следующего хода.",
  "settings.texts.empty": "Сохранённых текстов промптов пока нет.",
  "settings.texts.base": "Базовый промпт",
  "settings.texts.stage": "Стадия",
  "settings.texts.stageNone": "Нет активной задачи",
  "settings.texts.stagePlanning": "Планирование",
  "settings.texts.stageReview": "Ревью",
  "settings.texts.stageAwaiting": "Ожидание подтверждения",
  "settings.texts.stageExecuting": "Выполнение",
  "settings.texts.stageDone": "Готово",
  "settings.mode": "Настраиваемый режим",
  "settings.emptyPrompts": "Для этого режима шагов пока нет.",
  "settings.final": "Финальный результат",
  "settings.final.hint": "Что должна выдать активная задача до завершения.",
  "settings.final.title": "Название результата",
  "settings.final.instructions": "Инструкции",
  "settings.final.criteria": "Критерии (по одному в строке)",
  "settings.final.requireFiles": "Требовать изменённые файлы",
  "settings.final.requireChecks": "Требовать проверки",
  "settings.memory": "Сжатие памяти",
  "settings.memory.hint": "Старая память задачи сжимается под лимит.",
  "settings.memory.maxChars": "Максимум символов",
  "settings.memory.maxPromptTokens": "Бюджет токенов запроса",
  "settings.memory.chunkLimit": "Чанков в контексте",
  "settings.memory.invalid": "Максимум символов, бюджет токенов и число чанков должны быть положительными.",
  "settings.history": "История",
  "settings.history.empty": "Ревизий пока нет.",
  "settings.history.restore": "Восстановить",
  "settings.history.current": "текущая",
  "settings.workflow": "Этапы выполнения",
  "settings.workflow.hint": "Recall, инструкции, проверка и пост-обработка в порядке выполнения.",
  "settings.workflow.empty": "Шагов пока нет.",
  "settings.workflow.kind": "Тип",
  "settings.workflow.stage": "Стадия",
  "settings.workflow.add": "Добавить шаг",
  "settings.workflow.title": "Название шага",
  "settings.workflow.body": "Инструкция шага",
  "settings.project": "Память проекта",
  "settings.project.hint": "Короткие сводки и смысловые чанки внутри проекта.",
  "settings.project.path": "База",
  "settings.project.chunks": "Чанков: {chunks} · оценка токенов: {tokens}",
  "settings.project.none": "Памяти проекта пока нет. Она появится после первой завершённой задачи.",
  "settings.web": "Веб-сервер",
  "settings.web.hint": "Мобильный веб-доступ на порту 3331; по умолчанию выключен.",
  "settings.web.open": "Открыть настройки веб-сервера",
  "settings.tokens": "Экономия токенов",
  "settings.tokens.hint": "Бюджет промпта {budget}, ячеек {prompts}, ревизий {revisions}.",
  "settings.result": "Результат активной задачи",
  "settings.result.hint": "Итог выполнения активной задачи.",
  "settings.result.summary": "Итог",
  "settings.result.files": "Файлы (по одному в строке)",
  "settings.result.checks": "Проверки (по одной в строке)",
  "settings.result.criteria": "Выполненные критерии",
  "settings.result.notes": "Заметки",
  "settings.result.validate": "Проверить",
  "settings.result.noResult": "Результат пока не сохранён.",
  "settings.result.status": "Статус",
  "settings.result.passed": "Пройдено",
  "settings.result.failed": "Не пройдено",
  "settings.result.errors": "Ошибки",
  "settings.result.validated": "Результат проверен.",
  "settings.taskMemory": "Память задачи",
  "settings.taskMemory.hint": "План и память активной задачи.",
  "settings.taskMemory.plan": "План",
  "settings.taskMemory.memory": "Память",
  "settings.taskMemory.compressed": "Сжатая память",
  "settings.taskMemory.stats": "План {planChars} · Память {memoryChars} · Сжато {compressedChars}",
  "settings.taskMemory.empty": "Плана и памяти пока нет.",
  "settings.dbPath": "База настроек",
  "settings.updates": "Обновления",
  "settings.updates.hint": "Сверка установленной версии с веткой main на GitHub и fast-forward обновление git-клона.",
  "settings.updates.current": "Установленная версия",
  "settings.updates.latest": "Последняя версия",
  "settings.updates.check": "Проверить обновление",
  "settings.updates.apply": "Обновить",
  "settings.updates.upToDate": "Установлена последняя версия.",
  "settings.updates.available": "Доступна новая версия.",
  "settings.updates.applied": "Обновлено {from} → {to}. Перезапустите DSH, чтобы применить host-часть.",
  "settings.updates.noChange": "Обновление применено, версия не изменилась.",
  "settings.updates.manual": "Эта установка не является git-клоном. Обновите вручную:",
  "settings.updates.noGit": "Установите из git-клона, чтобы включить обновление одной кнопкой.",
  "settings.updates.dirty": "В git-клоне есть локальные изменения; сначала закоммитьте или спрячьте их.",
  "settings.updates.restart": "После обновления перезапустите DSH.",
  "settings.updates.error": "Ошибка обновления",
  "settings.updates.checking": "Проверяю…",
  "settings.updates.applying": "Обновляю…",
  "settings.updates.git": "Git-репозиторий",
  "settings.updates.repo": "Репозиторий",
  "stage.planning": "Планирование",
  "stage.review": "Ревью",
  "stage.awaiting-approval": "Ждёт подтверждения",
  "stage.executing": "Выполняется",
  "stage.done": "Готово",
  "stage.label": "Этап",
  "language.custom": "Другой язык",
  "settings.language.customLabel": "Название языка",
  "settings.language.customPlaceholder": "Например: Deutsch",
  "settings.language.customHint": "До 150 символов, одна строка.",
  "settings.language.translate": "Перевести интерфейс",
  "settings.language.recraft": "Перекрафтить перевод",
  "settings.language.translationHint": "Создаст задачу перевода locale/ui.ru.json на выбранный язык. Русский перекрафт запрещён.",
  "web.2fa": "Двухфакторная авторизация",
  "web.2fa.hint": "TOTP для Google Authenticator, Яндекс Ключа и совместимых приложений.",
  "web.2fa.enabled": "2FA включена",
  "web.2fa.disabled": "2FA выключена",
  "web.2fa.setup": "Включить 2FA",
  "web.2fa.enable": "Подтвердить код",
  "web.2fa.disable": "Отключить 2FA",
  "web.2fa.secret": "Секрет (введите вручную)",
  "web.2fa.uri": "Ссылка otpauth://",
  "web.2fa.code": "Код из приложения",
  "web.2fa.setupHint": "Отсканируйте QR в приложении или введите секрет вручную, затем подтвердите 6-значный код.",
  "web.2fa.qr": "QR-код для подключения",
  "settings.notes": "MCP для Markdown",
  "settings.notes.hint": "Храните документацию и долгие отчёты в подключённом MCP-хранилище NoteDiscovery. API-ключ MCP хранится в credentials, не в AI Pilot.",
  "settings.notes.enabled": "Использовать MCP-хранилище",
  "settings.notes.server": "Имя MCP-сервера",
  "settings.notes.root": "Корневая папка",
  "settings.notes.save": "Сохранить MCP"
}

    const CSS = [
      '.dsh-aipilot-trigger{position:relative;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:28px;height:28px;margin:0 2px;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:50%;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}',
      '.dsh-aipilot-trigger:hover:not(:disabled){border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-trigger[data-active="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
      '.dsh-aipilot-trigger[data-auto="true"]{outline:2px solid var(--dsw-alias-state-warn-primary);outline-offset:1px}',
      '.dsh-aipilot-trigger[aria-expanded="true"]{background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-aipilot-tool-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:background .12s ease,border-color .12s ease,color .12s ease}',
      '.dsh-aipilot-tool-btn:hover:not(:disabled){border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-tool-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dsh-aipilot-sidebar-btn{display:flex;align-items:center;gap:8px;width:100%;height:30px;min-width:0;padding:0 8px;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;text-align:left}',
      '.dsh-aipilot-sidebar-btn:hover{border-color:var(--dsw-alias-border-secondary);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-sidebar-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dsh-aipilot-sidebar-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dsh-aipilot-sidebar-icon{justify-content:center;width:30px;padding:0}',
      '.dsh-aipilot-memory-tabs{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0}',
      '.dsh-aipilot-memory-editor{width:100%;min-height:320px;resize:vertical;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px;line-height:1.5}',
      '.dsh-aipilot-memory-actions{display:flex;justify-content:flex-end;margin-top:8px}',
      '.dsh-aipilot-web{display:flex;flex-direction:column;gap:10px;min-width:0}',
      '.dsh-aipilot-web-status{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);font-size:12px}',
      '.dsh-aipilot-web-status strong{font-size:12px}',
      '.dsh-aipilot-web-status[data-running="true"]{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1))}',
      '.dsh-aipilot-web-url{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}',
      '.dsh-aipilot-qr-wrap{display:flex;flex-direction:column;gap:6px;margin:8px 0}',
      '.dsh-aipilot-qr{display:block;width:180px;height:180px;image-rendering:pixelated;background:#fff;padding:8px;border-radius:8px}',
      '.dsh-aipilot-web-url a{color:var(--dsw-alias-brand-primary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}',
      '.dsh-aipilot-web-url code{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}',
      '.dsh-aipilot-web-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}',
      '.dsh-aipilot-web-field{display:flex;flex-direction:column;gap:4px;min-width:0;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-aipilot-web-field > span{font-weight:600}',
      '.dsh-aipilot-web-field input,.dsh-aipilot-web-field select{width:100%;min-width:0;box-sizing:border-box}',
      '.dsh-aipilot-web-check{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-aipilot-web-warn{padding:8px 10px;border:1px solid color-mix(in srgb,var(--dsw-alias-warning-primary) 45%,var(--dsw-alias-border-l1));border-radius:8px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.45}',
      '@media (max-width:600px){.dsh-aipilot-web-grid{grid-template-columns:1fr}}',
      '.dsh-aipilot-history-overlay{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:12px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 55%,transparent);backdrop-filter:blur(3px);pointer-events:auto}',
      '.dsh-aipilot-native-dialog{padding:0;border:0;background:transparent;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);overflow:visible;color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-native-dialog::backdrop{background:color-mix(in srgb,var(--dsw-alias-bg-base) 55%,transparent);backdrop-filter:blur(3px)}',
      '.dsh-aipilot-history-dialog{display:flex;flex-direction:column;gap:0;width:min(980px,calc(100vw - 32px));max-height:min(90vh,920px);overflow:hidden;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 18px 48px color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent)}',
      '.dsh-aipilot-history-dialog-head{display:flex;flex:none;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid var(--dsw-alias-border-secondary);background:var(--dsw-alias-bg-layer-1);border-radius:14px 14px 0 0;z-index:2}',
      '.dsh-aipilot-history-dialog-title{display:flex;align-items:center;gap:7px;font-weight:600;font-size:16px;color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-dialog-body{display:flex;flex:1 1 auto;flex-direction:column;gap:10px;min-height:0;min-width:0;overflow:auto;padding:12px 16px 20px;font-size:14px}',
      '.dsh-aipilot-settings-dialog{width:min(1180px,calc(100vw - 32px));max-height:min(92vh,980px)}',
      '.dsh-aipilot-docs-dialog{width:min(1400px,calc(100vw - 32px));height:min(92vh,980px);max-height:min(92vh,980px);overflow:hidden}',
      '.dsh-aipilot-docs-dialog .dsh-aipilot-dialog-body{overflow:hidden;padding:10px 14px 16px}',
      '.dsh-aipilot-docs{display:flex;flex-direction:column;gap:6px;min-height:0;min-width:0;flex:1 1 auto}',
      '.dsh-aipilot-docs-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
      '.dsh-aipilot-docs-workspace{display:flex;align-items:center;gap:5px;min-width:0;color:var(--dsw-alias-label-secondary);font-size:10px}',
      '.dsh-aipilot-docs-workspace select{max-width:420px;min-width:0;padding:2px 5px;border:1px solid var(--dsw-alias-border-l1);border-radius:5px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:10px}',
      '.dsh-aipilot-docs-notice{padding:3px 6px;border:1px solid var(--dsw-alias-state-warn-primary);border-radius:5px;color:var(--dsw-alias-label-secondary);font-size:10px}',
      '.dsh-aipilot-docs-layout{display:grid;grid-template-columns:270px minmax(0,1fr);gap:8px;min-height:0;flex:1 1 auto}',
      '.dsh-aipilot-docs-sidebar{display:flex;flex-direction:column;gap:4px;min-height:0;min-width:0;padding-right:7px;border-right:1px solid var(--dsw-alias-border-secondary)}',
      '.dsh-aipilot-docs-count{color:var(--dsw-alias-label-secondary);font-size:9px}',
      '.dsh-aipilot-docs-files{display:flex;flex-direction:column;gap:5px;min-height:0;overflow:auto;padding-right:2px}',
      '.dsh-aipilot-docs-group{display:flex;flex-direction:column;gap:1px}',
      '.dsh-aipilot-docs-dir{color:var(--dsw-alias-label-secondary);font-size:9px;font-weight:600;letter-spacing:.03em;padding:2px 3px;position:sticky;top:0;background:var(--dsw-alias-bg-layer-1)}',
      '.dsh-aipilot-docs-file{display:flex;align-items:center;justify-content:space-between;gap:5px;min-width:0;padding:3px 5px;border:1px solid transparent;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:10px;text-align:left;cursor:pointer}',
      '.dsh-aipilot-docs-file:hover{border-color:var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-aipilot-docs-file[data-active="true"]{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-docs-file:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dsh-aipilot-docs-file-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dsh-aipilot-docs-file-meta{flex:none;color:var(--dsw-alias-label-secondary);font-size:9px}',
      '.dsh-aipilot-docs-preview{display:flex;flex-direction:column;gap:5px;min-height:0;min-width:0;overflow:auto;padding-right:3px}',
      '.dsh-aipilot-docs-preview-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;position:sticky;top:0;z-index:1;padding-bottom:4px;background:var(--dsw-alias-bg-layer-1);border-bottom:1px solid var(--dsw-alias-border-secondary)}',
      '.dsh-aipilot-docs-path{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:9px}',
      '.dsh-aipilot-docs-raw{margin:0;padding:6px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:10px;line-height:1.45;color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-markdown{color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.65;overflow-wrap:anywhere}',
      '.dsh-aipilot-markdown h1,.dsh-aipilot-markdown h2,.dsh-aipilot-markdown h3,.dsh-aipilot-markdown h4,.dsh-aipilot-markdown h5,.dsh-aipilot-markdown h6{margin:10px 0 4px;line-height:1.3;color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-markdown h1{font-size:24px;border-bottom:1px solid var(--dsw-alias-border-secondary);padding-bottom:4px}',
      '.dsh-aipilot-markdown h2{font-size:20px;border-bottom:1px solid var(--dsw-alias-border-secondary);padding-bottom:3px}',
      '.dsh-aipilot-markdown h3{font-size:17px}',
      '.dsh-aipilot-markdown h4{font-size:15px}',
      '.dsh-aipilot-markdown p{margin:5px 0}',
      '.dsh-aipilot-markdown ul,.dsh-aipilot-markdown ol{margin:4px 0;padding-left:20px}',
      '.dsh-aipilot-markdown li{margin:1px 0}',
      '.dsh-aipilot-markdown blockquote{margin:6px 0;padding:3px 8px;border-left:3px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-aipilot-markdown code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}',
      '.dsh-aipilot-md-code-inline{padding:1px 3px;border:1px solid var(--dsw-alias-border-l1);border-radius:3px;background:var(--dsw-alias-bg-layer-2);font-size:12px}',
      '.dsh-aipilot-md-codeblock{margin:6px 0;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;overflow:visible;background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-aipilot-md-codehead{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 6px;border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:10px}',
      '.dsh-aipilot-md-copy{padding:1px 4px;border:1px solid var(--dsw-alias-border-l1);border-radius:3px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:10px;cursor:pointer}',
      '.dsh-aipilot-md-pre{margin:0;padding:7px;overflow:visible;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;line-height:1.5}',
      '.dsh-aipilot-md-table-wrap{overflow:visible;margin:6px 0}',
      '.dsh-aipilot-md-table{border-collapse:collapse;width:100%;font-size:12px}',
      '.dsh-aipilot-md-table th,.dsh-aipilot-md-table td{border:1px solid var(--dsw-alias-border-l1);padding:3px 6px;text-align:left;vertical-align:top}',
      '.dsh-aipilot-md-table th{background:var(--dsw-alias-bg-layer-2);font-weight:600}',
      '.dsh-aipilot-md-image{max-width:100%;height:auto;border-radius:5px}',
      '.dsh-aipilot-md-image-missing{display:inline-block;padding:2px 5px;border:1px dashed var(--dsw-alias-border-l2);border-radius:4px;color:var(--dsw-alias-label-secondary);font-size:10px}',
      '.dsh-aipilot-md-task{display:inline-flex;align-items:center;gap:5px}',
      '.dsh-aipilot-md-hr{border:0;border-top:1px solid var(--dsw-alias-border-secondary);margin:8px 0}',
      '.dsh-aipilot-markdown a{color:var(--dsw-alias-brand-primary);text-decoration:underline;text-underline-offset:2px}',
      '.dsh-aipilot-md-link-disabled{color:var(--dsw-alias-label-secondary);text-decoration:line-through}',
      '@media (max-width:700px){.dsh-aipilot-docs-dialog{height:min(94vh,900px);max-height:min(94vh,900px)}.dsh-aipilot-docs-layout{grid-template-columns:1fr;grid-template-rows:minmax(160px,0.42fr) minmax(0,1fr)}.dsh-aipilot-docs-sidebar{padding-right:0;border-right:0;border-bottom:1px solid var(--dsw-alias-border-secondary);padding-bottom:5px}.dsh-aipilot-docs-files{max-height:180px}.dsh-aipilot-docs-workspace select{max-width:100%}}',
      '.dsh-aipilot-message-trace{display:flex;align-items:center;gap:7px;min-width:0;margin:4px 0 2px;padding:5px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;box-sizing:border-box}',
      '.dsh-aipilot-message-trace[data-status="error"],.dsh-aipilot-message-trace[data-status="stopped"]{border-color:var(--dsw-alias-state-error-primary)}',
      '.dsh-aipilot-message-trace-copy{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1 1 auto}',
      '.dsh-aipilot-message-trace-kicker{color:var(--dsw-alias-label-secondary);font-size:9px;letter-spacing:.03em;text-transform:uppercase}',
      '.dsh-aipilot-message-trace-title{color:var(--dsw-alias-label-primary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dsh-aipilot-message-trace-meta{color:var(--dsw-alias-label-secondary);font-size:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dsh-aipilot-message-trace-summary{color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}',
      '.dsh-aipilot-message-trace-error{color:var(--dsw-alias-state-error-primary);font-size:10px;line-height:1.3;overflow-wrap:anywhere}',
      '.dsh-aipilot-message-trace-gate{color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-left:7px;border-left:2px solid var(--dsw-alias-border-secondary)}',
      '.dsh-aipilot-message-trace-gate[data-state="confirmed"]{border-left-color:var(--dsw-alias-state-success-primary,var(--dsw-alias-border-secondary))}',
      '.dsh-aipilot-message-trace-gate[data-state="revise"]{border-left-color:var(--dsw-alias-state-warning-primary,var(--dsw-alias-border-secondary))}',
      '.dsh-aipilot-detail-steps{margin:2px 0 6px;padding-left:18px;display:flex;flex-direction:column;gap:2px}',
      '.dsh-aipilot-detail-steps li{font-size:10px;line-height:1.4;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '.dsh-aipilot-detail-steps li[data-state="current"]{color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-detail-step-index{margin-right:4px;font-variant-numeric:tabular-nums;opacity:.8}',
      '.dsh-aipilot-detail-step-badge{margin-left:4px;color:var(--dsw-alias-state-success-primary,var(--dsw-alias-label-secondary))}',
      '.dsh-aipilot-detail-workflow{display:flex;flex-direction:column;gap:2px}',
      '.dsh-aipilot-detail-wf>summary{cursor:pointer;font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-aipilot-detail-wf[open]>summary{color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-detail-fold{margin:3px 0}',
      '.dsh-aipilot-detail-fold>summary{cursor:pointer;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-aipilot-prompt-text{margin:0;padding:8px;border:0;border-radius:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.45;white-space:pre-wrap;word-break:break-word;overflow:visible}',
      '.dsh-aipilot-prompt-frame{margin:5px 0 7px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l1));border-left:3px solid var(--dsw-alias-brand-primary);border-radius:7px;background:var(--dsw-alias-bg-layer-1);overflow:visible}',
      '.dsh-aipilot-prompt-frame-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:3px 8px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l1));color:var(--dsw-alias-label-primary);font-size:10px;font-weight:600}',
      '.dsh-aipilot-detail-facts{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;margin:2px 0;font-size:10px}',
      '.dsh-aipilot-detail-facts dt{color:var(--dsw-alias-label-secondary)}',
      '.dsh-aipilot-detail-facts dd{margin:0;overflow-wrap:anywhere}',
      '.dsh-aipilot-detail-responses{display:flex;flex-direction:column;gap:6px;overflow:visible;padding-right:3px}',
      '.dsh-aipilot-detail-response{border-left:2px solid var(--dsw-alias-border-secondary);padding-left:7px}',
      '.dsh-aipilot-detail-response[data-role="assistant"]{border-left-color:var(--dsw-alias-brand-primary)}',
      '.dsh-aipilot-detail-response-meta{font-size:9px;color:var(--dsw-alias-label-secondary);text-transform:uppercase;letter-spacing:.04em}',
      '.dsh-aipilot-detail-response-text{margin:2px 0 0;overflow:visible;font-size:10px;line-height:1.4;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-detail-events{margin:2px 0;padding-left:16px;display:flex;flex-direction:column;gap:2px;font-size:10px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '.dsh-aipilot-trace-label{margin-top:3px;color:var(--dsw-alias-label-secondary);font-size:8px;letter-spacing:.05em;text-transform:uppercase}',
      '.dsh-aipilot-trace-stages,.dsh-aipilot-trace-steps{display:flex;flex-wrap:wrap;gap:2px;min-width:0}',
      '.dsh-aipilot-stage-chip,.dsh-aipilot-step-chip{max-width:100%;padding:1px 4px;border:1px solid var(--dsw-alias-border-l1);border-radius:4px;color:var(--dsw-alias-label-secondary);font-size:8px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dsh-aipilot-stage-chip[data-state="done"],.dsh-aipilot-step-chip[data-state="done"]{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-state-success-primary)}',
      '.dsh-aipilot-stage-chip[data-state="current"],.dsh-aipilot-step-chip[data-state="current"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:600}',
      '.dsh-aipilot-step-chip[data-state="pending"],.dsh-aipilot-stage-chip[data-state="pending"]{opacity:.6}',
      '.dsh-aipilot-trace-dock{box-sizing:border-box;position:relative;z-index:2;flex:0 0 auto;width:calc(100% - 2*var(--dsh-composer-side-clearance,0px) - 4*var(--dsh-composer-dock-inset,0px));max-width:calc(var(--dsh-composer-card-max-width,100%) - 4*var(--dsh-composer-dock-inset,0px));margin:4px auto 2px;padding:5px 0 3px;border-radius:12px;background:var(--dsw-alias-bg-base);isolation:isolate}',
      '.dsh-aipilot-message-trace[data-working="true"]{border-color:var(--dsw-alias-brand-primary)}',
      '.dsh-aipilot-history-stack{display:flex;flex-direction:column;gap:8px;min-height:0}',
      '.dsh-aipilot-history-tasks{display:flex;flex-direction:column;gap:3px;padding-bottom:7px;border-bottom:1px solid var(--dsw-alias-border-secondary)}',
      '.dsh-aipilot-history-subhead{margin:0;font-size:11px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-history-task-list{display:flex;flex-direction:column;gap:2px;margin:0;padding:0;list-style:none;max-height:140px;overflow:auto}',
      '.dsh-aipilot-history-task{display:flex;align-items:center;gap:5px;min-width:0;padding:2px 4px;border-radius:4px;background:var(--dsw-alias-bg-layer-1);font-size:10px}',
      '.dsh-aipilot-history-task[data-status="done"]{opacity:.75}',
      '.dsh-aipilot-history-task-id{flex:none;color:var(--dsw-alias-label-secondary);font-size:9px}',
      '.dsh-aipilot-history-task-title{min-width:0;flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-history-task-stage,.dsh-aipilot-history-task-status{flex:none;color:var(--dsw-alias-label-secondary);font-size:9px}',
      '.dsh-aipilot-history-task-mode{flex:none;color:var(--dsw-alias-label-secondary);font-size:9px}',
      '.dsh-aipilot-task-error{flex:1 1 100%;color:var(--dsw-alias-state-error-primary);white-space:normal;overflow-wrap:anywhere}',
      '.dsh-aipilot-turn-btn{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;min-height:0;padding:0;flex:none;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:10px;cursor:pointer}',
      '.dsh-aipilot-turn-btn:hover{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l2)}',
      '.dsh-aipilot-turn-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dsh-aipilot-history-view{display:flex;flex-direction:column;gap:5px;min-width:0}',
      '.dsh-aipilot-history-head{display:flex;align-items:center;justify-content:space-between;gap:6px}',
      '.dsh-aipilot-history-list{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;list-style:none;max-height:min(48vh,440px);overflow:auto}',
      '.dsh-aipilot-history-item{display:flex;flex-direction:column;gap:2px;padding:4px 5px;border:1px solid var(--dsw-alias-border-secondary);border-radius:5px;min-width:0}',
      '.dsh-aipilot-history-item[data-status="failed"]{border-color:var(--dsw-alias-state-error-primary)}',
      '.dsh-aipilot-history-item-head{display:flex;align-items:center;gap:5px;min-width:0;width:100%;padding:0;border:0;background:transparent;font:inherit;font-size:10px;color:var(--dsw-alias-label-secondary);text-align:left;cursor:pointer}',
      '.dsh-aipilot-history-item-head:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dsh-aipilot-history-chevron{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:9px}',
      '.dsh-aipilot-history-detail{display:flex;flex-direction:column;gap:4px;margin-top:3px;padding:5px;border-top:1px solid var(--dsw-alias-border-secondary);background:var(--dsw-alias-bg-layer-1);border-radius:4px}',
      '.dsh-aipilot-history-detail-head{display:flex;justify-content:space-between;gap:8px;color:var(--dsw-alias-label-secondary);font-size:9px;text-transform:uppercase;letter-spacing:.03em}',
      '.dsh-aipilot-history-error{color:var(--dsw-alias-state-error-primary);font-size:10px;white-space:pre-wrap}',
      '.dsh-aipilot-history-facts{display:grid;grid-template-columns:60px minmax(0,1fr);gap:1px 6px;margin:0;font-size:9px}',
      '.dsh-aipilot-history-facts dt{color:var(--dsw-alias-label-secondary)}',
      '.dsh-aipilot-history-facts dd{margin:0;color:var(--dsw-alias-label-primary);overflow-wrap:anywhere}',
      '.dsh-aipilot-history-detail-pre{margin:2px 0 0;padding:5px;overflow:visible;border:1px solid var(--dsw-alias-border-l1);border-radius:4px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-size:9px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}',
      '.dsh-aipilot-history-source{text-transform:uppercase;letter-spacing:.05em;font-size:9px}',
      '.dsh-aipilot-history-source[data-source="remote"]{color:var(--dsw-alias-brand-primary)}',
      '.dsh-aipilot-history-device,.dsh-aipilot-history-time{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dsh-aipilot-history-item-title{font-size:11px;color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-history-summary{margin:0;font-size:10px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '.dsh-aipilot-history-meta{display:flex;gap:6px;min-width:0;font-size:9px;color:var(--dsw-alias-label-secondary);overflow:hidden}',
      '.dsh-aipilot-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dsh-aipilot-trigger-auto{position:absolute;right:-3px;bottom:-3px;display:inline-flex;align-items:center;justify-content:center;min-width:13px;height:13px;padding:0 2px;border:1px solid var(--dsw-alias-state-warn-primary);border-radius:999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-state-warn-primary);font-size:9px;font-weight:700;line-height:1}',
      '.dsh-aipilot-trigger[data-force="true"]{outline:2px solid var(--dsw-alias-state-error-primary);outline-offset:1px}',
      '.dsh-aipilot-trigger-force{position:absolute;right:-3px;bottom:-3px;display:inline-flex;align-items:center;justify-content:center;min-width:13px;height:13px;padding:0 2px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:999px;background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-layer-1);font-size:9px;font-weight:800;line-height:1}',
      '.dsh-aipilot-trigger-dot{position:absolute;top:1px;right:1px;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px var(--dsw-alias-bg-layer-1)}',
      '.dsh-aipilot-panel{box-sizing:border-box;position:relative;z-index:2;width:calc(100% - 2*var(--dsh-composer-side-clearance,0px) - 4*var(--dsh-composer-dock-inset,0px));max-width:calc(var(--dsh-composer-card-max-width,100%) - 4*var(--dsh-composer-dock-inset,0px));margin:2px auto;padding:3px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.35;flex:0 0 auto;overflow:visible}',
      '.dsh-aipilot-panel *{box-sizing:border-box}',
      '.dsh-aipilot-panel button{font:inherit;color:inherit}',
      '.dsh-aipilot-modes{display:flex;align-items:center;gap:3px;flex-wrap:wrap;min-width:0;margin:0}',
      '.dsh-aipilot-mode-btn{padding:2px 7px;min-height:24px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11px;cursor:pointer;white-space:nowrap}',
      '.dsh-aipilot-mode-btn:hover:not(:disabled){border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-aipilot-mode-btn[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);font-weight:600}',
      '.dsh-aipilot-auto-btn{margin-left:4px}',
      '.dsh-aipilot-auto-btn[aria-pressed="true"]{border-color:var(--dsw-alias-state-success-primary,var(--dsw-alias-brand-primary));color:var(--dsw-alias-state-success-primary,var(--dsw-alias-brand-primary))}',
      '.dsh-aipilot-force-btn{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary);font-weight:800;letter-spacing:0}',
      '.dsh-aipilot-force-btn:hover:not(:disabled){border-color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 14%,transparent);color:var(--dsw-alias-state-error-primary)}',
      '.dsh-aipilot-force-btn[aria-pressed="true"]{border-color:var(--dsw-alias-state-error-primary);background:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-bg-layer-1)}',
      '.dsh-aipilot-trace-actions{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;flex-wrap:nowrap;gap:3px;flex:0 0 auto}',
      '.dsh-aipilot-summary-dialog{width:min(900px,calc(100vw - 32px));height:min(84vh,820px);max-height:min(84vh,820px);overflow:hidden}',
      '.dsh-aipilot-summary-dialog .dsh-aipilot-dialog-body{overflow:hidden;padding:10px 14px 16px}',
      '.dsh-aipilot-viewer-dialog{width:min(940px,calc(100vw - 32px));height:min(86vh,900px);max-height:min(86vh,900px);overflow:hidden}',
      '.dsh-aipilot-viewer-dialog .dsh-aipilot-dialog-body{overflow:hidden;padding:10px 14px 16px}',
      '.dsh-aipilot-viewer-stack{display:flex;flex:1 1 auto;flex-direction:column;gap:8px;min-height:0}',
      '.dsh-aipilot-doc-scroll{flex:1 1 auto;min-height:0;overflow:auto;padding:8px 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);overscroll-behavior:contain}',
      '.dsh-aipilot-summary-grid{display:grid;grid-template-columns:300px minmax(0,1fr);gap:10px;min-height:0;flex:1 1 auto}',
      '.dsh-aipilot-summary-side{display:flex;flex-direction:column;gap:5px;min-height:0;min-width:0;padding-right:8px;border-right:1px solid var(--dsw-alias-border-secondary)}',
      '.dsh-aipilot-summary-list{display:flex;flex-direction:column;gap:6px;min-height:0;overflow:auto;padding-right:2px}',
      '.dsh-aipilot-summary-group{display:flex;flex-direction:column;gap:2px}',
      '.dsh-aipilot-summary-group-title{position:sticky;top:0;z-index:1;padding:2px 4px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:10px;font-weight:700;letter-spacing:.03em;text-transform:uppercase}',
      '.dsh-aipilot-summary-file{display:flex;align-items:baseline;justify-content:space-between;gap:6px;min-width:0;padding:4px 6px;border:1px solid transparent;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;text-align:left;cursor:pointer}',
      '.dsh-aipilot-summary-file:hover{border-color:var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-aipilot-summary-file[data-active="true"]{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-summary-file:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dsh-aipilot-summary-file-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dsh-aipilot-summary-file-meta{flex:none;font-size:9px}',
      '.dsh-aipilot-summary-preview{display:flex;flex-direction:column;gap:5px;min-height:0;min-width:0;overflow:auto;padding-right:3px}',
      '.dsh-aipilot-summary-path{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:10px}',
      '.dsh-aipilot-error{margin:4px 2px 2px;color:var(--dsw-alias-state-error-primary);word-break:break-word}',
      '.dsh-aipilot-notice{margin:2px 2px 4px;color:var(--dsw-alias-state-success-primary);font-size:11px}',
      '.dsh-aipilot-empty{margin:2px 2px 6px;color:var(--dsw-alias-label-secondary)}',
      '.dsh-aipilot-icon-btn{width:28px;height:28px;padding:0;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1;cursor:pointer}',
      '.dsh-aipilot-icon-btn:hover:not(:disabled){border-color:var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-icon-btn[data-kind="start"]:hover:not(:disabled){color:var(--dsw-alias-brand-primary)}',
      '.dsh-aipilot-icon-btn[data-kind="done"]:hover:not(:disabled){color:var(--dsw-alias-state-success-primary)}',
      '.dsh-aipilot-icon-btn[data-kind="remove"]:hover:not(:disabled){color:var(--dsw-alias-state-error-primary)}',
      '.dsh-aipilot-panel button:disabled,.dsh-aipilot-panel input:disabled,.dsh-aipilot-panel textarea:disabled{opacity:.45;cursor:default}',
      '.dsh-aipilot-panel button:focus-visible,.dsh-aipilot-panel input:focus-visible,.dsh-aipilot-panel textarea:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dsh-aipilot-command{margin:2px 0;padding:4px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.35;white-space:pre-wrap;word-break:break-word}',
      '.dsh-aipilot-command[data-kind="error"]{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.dsh-aipilot-settings{display:flex;flex-direction:column;gap:8px;min-width:0;width:100%;box-sizing:border-box}',
      '.dsh-aipilot-section{display:flex;flex-direction:column;gap:5px;min-width:0;width:100%;box-sizing:border-box;padding:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-2)}',
      '.dsh-aipilot-section h3{margin:0;color:var(--dsw-alias-label-primary);font-size:11px;font-weight:700}',
      '.dsh-aipilot-section h4{margin:4px 0 0;color:var(--dsw-alias-label-secondary);font-size:10px;font-weight:600}',
      '.dsh-aipilot-section ul{margin:0;padding-left:16px;color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.4}',
      '.dsh-aipilot-preview-line{margin:0;color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.45;white-space:pre-wrap;word-break:break-word}',
      '.dsh-aipilot-section-head{display:flex;flex-direction:column;gap:1px;min-width:0}',
      '.dsh-aipilot-section-title{margin:0;color:var(--dsw-alias-label-primary);font-size:11px;font-weight:700;letter-spacing:.02em;text-transform:uppercase}',
      '.dsh-aipilot-section-hint{color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.3}',
      '.dsh-aipilot-settings-modes{display:flex;flex-wrap:wrap;gap:3px}',
      '.dsh-aipilot-prompt-list{display:flex;flex-direction:column;gap:6px;margin-top:2px}',
      '.dsh-aipilot-prompt-row{display:flex;flex-direction:column;gap:3px;min-width:0;width:100%;box-sizing:border-box;padding:0 0 6px;border:0;border-bottom:1px solid var(--dsw-alias-border-l1);border-radius:0;background:transparent}',
      '.dsh-aipilot-prompt-head{display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0}',
      '.dsh-aipilot-prompt-order{min-width:15px;color:var(--dsw-alias-label-secondary);font-size:10px;font-variant-numeric:tabular-nums}',
      '.dsh-aipilot-row-actions{display:flex;align-items:center;flex-wrap:wrap;gap:2px;margin-left:auto}',
      '.dsh-aipilot-step-selects{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px;width:100%;min-width:0}',
      '.dsh-aipilot-step-selects .dsh-aipilot-input{width:100%;min-width:0}',
      '.dsh-aipilot-field{display:flex;flex-direction:column;gap:2px;min-width:0;width:100%;box-sizing:border-box}',
      '.dsh-aipilot-label{color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.25}',
      '.dsh-aipilot-input,.dsh-aipilot-textarea{width:100%;min-width:0;box-sizing:border-box;padding:3px 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;line-height:1.3}',
      '.dsh-aipilot-textarea{min-height:44px;resize:vertical}',
      '.dsh-aipilot-instruction-editor{min-height:360px;font-size:13px;line-height:1.5}',
      '.dsh-aipilot-texts-editor{min-height:220px;font-size:13px;line-height:1.5}',
      '.dsh-aipilot-input:focus-visible,.dsh-aipilot-textarea:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.dsh-aipilot-check{display:inline-flex;align-items:center;gap:4px;min-width:0;color:var(--dsw-alias-label-secondary);font-size:11px;cursor:pointer}',
      '.dsh-aipilot-check input{margin:0;accent-color:var(--dsw-alias-brand-primary)}',
      '.dsh-aipilot-checks{display:flex;flex-wrap:wrap;gap:3px 10px}',
      '.dsh-aipilot-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:2px 8px;min-height:26px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11px;cursor:pointer;white-space:nowrap}',
      '.dsh-aipilot-btn:hover:not(:disabled){border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.dsh-aipilot-btn[data-kind="primary"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:600}',
      '.dsh-aipilot-btn[data-kind="primary"]:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}',
      '.dsh-aipilot-btn[data-kind="danger"]:hover:not(:disabled){border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.dsh-aipilot-add-step{display:flex;flex-direction:column;gap:3px;width:100%;box-sizing:border-box;margin-top:2px;padding-top:5px;border-top:1px dashed var(--dsw-alias-border-l1)}',
      '.dsh-aipilot-loading{color:var(--dsw-alias-label-secondary);font-size:11px}',
      '.dsh-aipilot-inline-error{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:2px 0;color:var(--dsw-alias-state-error-primary);font-size:11px;word-break:break-word}',
      '.dsh-aipilot-result-status{align-self:flex-start;padding:2px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;font-size:11px}',
      '.dsh-aipilot-result-status[data-status="passed"]{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-state-success-primary)}',
      '.dsh-aipilot-result-status[data-status="failed"]{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.dsh-aipilot-result-errors{margin:1px 0;color:var(--dsw-alias-state-error-primary);font-size:11px}',
      '.dsh-aipilot-result-errors ul{margin:1px 0 0;padding-left:16px}',
      '.dsh-aipilot-stats{color:var(--dsw-alias-label-secondary);font-size:10px;font-variant-numeric:tabular-nums}',
      '.dsh-aipilot-preview-wrap{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.dsh-aipilot-preview{margin:0;padding:6px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:10px;line-height:1.4;white-space:pre-wrap;word-break:break-word;overflow:visible}',
      '.dsh-aipilot-dbpath{display:flex;flex-direction:column;gap:1px;margin-top:2px;word-break:break-all}',
      '.dsh-aipilot-dbpath code{color:var(--dsw-alias-label-secondary);font-size:10px}',
      '.dsh-aipilot-history{display:flex;flex-direction:column;gap:3px;margin-top:4px;padding:4px;border:1px solid var(--dsw-alias-border-secondary);border-radius:6px}',
      '.dsh-aipilot-history-row{display:flex;align-items:center;gap:5px;min-width:0;font-size:11px}',
      '.dsh-aipilot-workflow-list{display:flex;flex-direction:column;gap:3px}',
      '.dsh-aipilot-workflow-row{display:flex;align-items:center;gap:5px;min-width:0;font-size:11px}',
      '.dsh-aipilot-workflow-row code{color:var(--dsw-alias-label-secondary);font-size:10px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-icon-btn{width:34px;height:34px;font-size:16px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-empty{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-loading,.dsh-aipilot-history-dialog .dsh-aipilot-inline-error{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-section{padding:8px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-section h3{font-size:13px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-section h4{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-section ul{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-preview-line{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-preview{font-size:12px;line-height:1.5;padding:6px 8px;overflow:visible}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-label{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-input,.dsh-aipilot-history-dialog .dsh-aipilot-textarea{font-size:13px;padding:5px 8px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-check{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-btn{min-height:30px;font-size:12px;padding:3px 10px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-section-title{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-section-hint{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-stats{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-dbpath code{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-result-status{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-result-errors{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-history-row,.dsh-aipilot-history-dialog .dsh-aipilot-workflow-row{font-size:12px}',
      '.dsh-aipilot-history-dialog .dsh-aipilot-history-row code,.dsh-aipilot-history-dialog .dsh-aipilot-workflow-row code{font-size:11px}',
      '.dsh-aipilot-history-subhead{font-size:14px}',
      '.dsh-aipilot-history-task-list{max-height:none;overflow:visible}',
      '.dsh-aipilot-history-task{font-size:12px;padding:3px 6px}',
      '.dsh-aipilot-history-task-id,.dsh-aipilot-history-task-stage,.dsh-aipilot-history-task-status,.dsh-aipilot-history-task-mode{font-size:11px}',
      '.dsh-aipilot-history-list{max-height:none;overflow:visible}',
      '.dsh-aipilot-history-item{padding:7px 9px;gap:3px}',
      '.dsh-aipilot-history-item-head{font-size:12px}',
      '.dsh-aipilot-history-item-title{font-size:14px}',
      '.dsh-aipilot-history-summary{font-size:12px}',
      '.dsh-aipilot-history-meta{font-size:11px}',
      '.dsh-aipilot-history-detail-head{font-size:11px}',
      '.dsh-aipilot-history-facts{grid-template-columns:86px minmax(0,1fr);font-size:11px}',
      '.dsh-aipilot-history-detail-pre{font-size:11px;line-height:1.5;overflow:visible}',
      '.dsh-aipilot-history-error{font-size:12px}',
      '.dsh-aipilot-docs-layout{grid-template-columns:320px minmax(0,1fr);gap:12px}',
      '.dsh-aipilot-docs-workspace{font-size:12px}',
      '.dsh-aipilot-docs-workspace select{font-size:12px;padding:3px 6px}',
      '.dsh-aipilot-docs-count{font-size:11px}',
      '.dsh-aipilot-docs-dir{font-size:11px}',
      '.dsh-aipilot-docs-file{font-size:12px;padding:4px 6px}',
      '.dsh-aipilot-docs-file-meta{font-size:11px}',
      '.dsh-aipilot-docs-path{font-size:11px}',
      '.dsh-aipilot-docs-raw{font-size:12px;line-height:1.5}',
      '.dsh-aipilot-docs-notice{font-size:12px}',
      '.dsh-aipilot-md-image-missing{font-size:12px}',
      '.dsh-aipilot-settings{gap:10px}',
      '.dsh-aipilot-settings-modes .dsh-aipilot-mode-btn{font-size:12px;min-height:28px;padding:3px 8px}',
      '@media (max-width:700px){.dsh-aipilot-history-dialog,.dsh-aipilot-settings-dialog,.dsh-aipilot-docs-dialog{width:calc(100vw - 16px);max-height:94vh}.dsh-aipilot-docs-dialog{height:94vh}.dsh-aipilot-summary-dialog,.dsh-aipilot-viewer-dialog{width:calc(100vw - 16px);height:92vh;max-height:92vh}.dsh-aipilot-summary-grid{grid-template-columns:1fr;grid-template-rows:minmax(130px,0.38fr) minmax(0,1fr)}.dsh-aipilot-summary-side{padding-right:0;border-right:0;border-bottom:1px solid var(--dsw-alias-border-secondary);padding-bottom:5px}.dsh-aipilot-dialog-body{padding:10px 10px 18px}.dsh-aipilot-history-dialog-head{padding:10px 12px}.dsh-aipilot-docs-layout{grid-template-columns:1fr}.dsh-aipilot-markdown{font-size:13px}}',
      '@media (max-width:600px){.dsh-aipilot-mode-btn{font-size:11px;padding:2px 6px}}',
      '@media (pointer: coarse){.dsh-aipilot-trigger{width:44px;height:44px}.dsh-aipilot-icon-btn{width:44px;height:44px;font-size:13px}.dsh-aipilot-mode-btn{min-height:44px}.dsh-aipilot-btn{min-height:44px}.dsh-aipilot-check{min-height:44px}.dsh-aipilot-input{min-height:44px}.dsh-aipilot-tool-btn{width:44px;height:44px}.dsh-aipilot-sidebar-btn{min-height:44px}}',
      '@media (forced-colors: active){.dsh-aipilot-trigger[data-auto="true"]{outline:2px solid CanvasText}}',
    ].join('')

    function AipilotGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 14,
        height: 14,
        'aria-hidden': true,
        style: { flex: '0 0 auto', display: 'block' },
      },
      h('g', { fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' },
        h('path', { d: 'M4 3.2h4.2a2 2 0 0 1 2 2v1.2M4 12.8h4.2a2 2 0 0 0 2-2V9.6' }),
        h('path', { d: 'M10.2 8h2.2' })),
      h('g', { fill: 'currentColor' },
        h('circle', { cx: 3, cy: 3.2, r: 1.3 }),
        h('circle', { cx: 3, cy: 12.8, r: 1.3 }),
        h('circle', { cx: 12.8, cy: 8, r: 1.3 })))
    }

    function AipilotHistoryGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 15,
        height: 15,
        'aria-hidden': true,
        style: { flex: '0 0 auto', display: 'block' },
      },
      h('g', { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M8 2.2a5.8 5.8 0 1 1-5.2 3.2' }),
        h('path', { d: 'M2.2 2.4v3.4h3.4' }),
        h('path', { d: 'M8 4.8v3.6l2.4 1.4' })))
    }

    function AipilotSettingsGlyph() {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: 16,
        height: 16,
        'aria-hidden': true,
        style: { flex: '0 0 auto', display: 'block' },
      },
      h('path', {
        fill: 'currentColor',
        d: 'M19.14 12.94a7.43 7.43 0 0 0 .05-.94 7.43 7.43 0 0 0-.05-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39 1a7.3 7.3 0 0 0-1.62-.94L14.5 3.42A.5.5 0 0 0 14 3h-4a.5.5 0 0 0-.49.42L9.25 5.36a7.3 7.3 0 0 0-1.62.94l-2.39-1a.5.5 0 0 0-.61.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58a7.43 7.43 0 0 0 0 1.88L2.83 14.52a.5.5 0 0 0-.12.64l1.92 3.32a.5.5 0 0 0 .61.22l2.39-1a7.3 7.3 0 0 0 1.62.94l.26 1.94A.5.5 0 0 0 10 21h4a.5.5 0 0 0 .49-.42l.26-1.94a7.3 7.3 0 0 0 1.62-.94l2.39 1a.5.5 0 0 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64ZM12 15.5A3.5 3.5 0 1 1 15.5 12 3.5 3.5 0 0 1 12 15.5Z',
      }))
    }

    function AipilotDocsGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 15,
        height: 15,
        'aria-hidden': true,
        style: { flex: '0 0 auto', display: 'block' },
      },
      h('g', { fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round' },
        h('path', { d: 'M4 1.8h5.3L13 5.5v8.7H4z' }),
        h('path', { d: 'M9.3 1.8v3.7H13' }),
        h('path', { d: 'M6 8h5M6 10.4h5M6 12.8h3.4' })))
    }

    function AipilotDigestGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 15,
        height: 15,
        'aria-hidden': true,
        style: { flex: '0 0 auto', display: 'block' },
      },
      h('g', { fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('rect', { x: 2.2, y: 2.2, width: 11.6, height: 11.6, rx: 1.6 }),
        h('path', { d: 'M4.8 6h6.4M4.8 8.4h6.4M4.8 10.8h4.2' })))
    }

    function AipilotMemoryGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 15,
        height: 15,
        'aria-hidden': true,
        style: { flex: '0 0 auto', display: 'block' },
      },
      h('g', { fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('ellipse', { cx: 8, cy: 3.5, rx: 5.4, ry: 2 }),
        h('path', { d: 'M2.6 3.5v9c0 1.1 2.4 2 5.4 2s5.4-.9 5.4-2v-9' }),
        h('path', { d: 'M2.6 8c0 1.1 2.4 2 5.4 2s5.4-.9 5.4-2' })))
    }

    function AipilotWebGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 15,
        height: 15,
        'aria-hidden': true,
        style: { flex: '0 0 auto', display: 'block' },
      },
      h('g', { fill: 'none', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('circle', { cx: 8, cy: 8, r: 5.7 }),
        h('path', { d: 'M2.3 8h11.4M8 2.3c1.7 1.6 2.5 3.5 2.5 5.7S9.7 11.9 8 13.7C6.3 11.9 5.5 10 5.5 8S6.3 4.1 8 2.3z' })))
    }

    function AipilotPlanGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 14,
        height: 14,
        'aria-hidden': true,
        style: { flex: '0 0 auto', display: 'block' },
      },
      h('g', { fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('rect', { x: 2.2, y: 2.2, width: 11.6, height: 11.6, rx: 2 }),
        h('path', { d: 'M4.5 5.6l1.1 1.1 2-2M9.1 5.7h2.4M4.5 10l1.1 1.1 2-2M9.1 10.1h2.4' })))
    }

    function AipilotDetailsGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 14,
        height: 14,
        'aria-hidden': true,
        style: { flex: '0 0 auto', display: 'block' },
      },
      h('g', { fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' },
        h('circle', { cx: 8, cy: 8, r: 5.8 }),
        h('path', { d: 'M8 7.2v3.6M8 5.1h.01' })))
    }

    function markdownAssetUrl(root, path) {
      return '/aipilot/markdown/asset?root=' + encodeURIComponent(root) + '&path=' + encodeURIComponent(path)
    }

    function posixDirname(value) {
      const normalized = String(value ?? '').replace(/\\/g, '/')
      const index = normalized.lastIndexOf('/')
      return index < 0 ? '' : normalized.slice(0, index)
    }

    function resolveMarkdownRelative(filePath, target) {
      let value = String(target ?? '').replace(/\\/g, '/').split('#')[0].split('?')[0]
      if (value === '') return ''
      if (value.startsWith('/')) {
        value = value.replace(/^\/+/, '')
      } else {
        const dir = posixDirname(filePath)
        value = dir === '' ? value : `${dir}/${value}`
      }
      const parts = []
      for (const part of value.split('/')) {
        if (part === '' || part === '.') continue
        if (part === '..') {
          parts.pop()
          continue
        }
        parts.push(part)
      }
      return parts.join('/')
    }

    function safeMarkdownUrl(value) {
      const url = String(value ?? '').trim()
      if (url === '') return null
      if (url.startsWith('#')) return url
      if (/^(https?:|mailto:)/i.test(url)) return url
      if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return null
      if (url.startsWith('//')) return null
      return url
    }

    function markdownLinkInfo(href, context) {
      const value = String(href ?? '').trim()
      if (value === '') return { kind: 'none' }
      if (value.startsWith('#')) return { kind: 'anchor', hash: value }
      if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('//')) {
        const safe = safeMarkdownUrl(value)
        return safe === null ? { kind: 'unsafe' } : { kind: 'external', href: safe }
      }
      const relativePath = resolveMarkdownRelative(context.filePath, value)
      if (/\.(md|markdown)$/i.test(relativePath)) {
        return { kind: 'internal', path: relativePath, hash: value.includes('#') ? value.slice(value.indexOf('#')) : '' }
      }
      return { kind: 'external', href: safeMarkdownUrl(value) ?? undefined }
    }

    function markdownInline(text, context, keyPrefix = 'md') {
      const source = String(text ?? '')
      const nodes = []
      let buffer = ''
      let index = 0
      let serial = 0
      const flush = () => {
        if (buffer === '') return
        nodes.push(buffer)
        buffer = ''
      }
      const patterns = [
        {
          re: /`([^`\n]+)`/y,
          build: (match) => h('code', { key: `${keyPrefix}-code-${serial++}`, className: 'dsh-aipilot-md-code-inline' }, match[1]),
        },
        {
          re: /!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/y,
          build: (match) => {
            const alt = match[1]
            const raw = match[2]
            if (/^https?:/i.test(raw)) {
              return h('img', {
                key: `${keyPrefix}-img-${serial++}`,
                className: 'dsh-aipilot-md-image',
                src: raw,
                alt,
                loading: 'lazy',
                decoding: 'async',
              })
            }
            if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('//') || /\.(md|markdown)$/i.test(resolveMarkdownRelative(context.filePath, raw))) {
              return h('span', { key: `${keyPrefix}-img-${serial++}`, className: 'dsh-aipilot-md-image-missing', title: raw }, alt || raw)
            }
            return h('img', {
              key: `${keyPrefix}-img-${serial++}`,
              className: 'dsh-aipilot-md-image',
              src: markdownAssetUrl(context.root, resolveMarkdownRelative(context.filePath, raw)),
              alt,
              loading: 'lazy',
              decoding: 'async',
            })
          },
        },
        {
          re: /\[([^\]]+)\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/y,
          build: (match) => {
            const label = match[1]
            const link = markdownLinkInfo(match[2], context)
            const children = markdownInline(label, context, `${keyPrefix}-link-${serial}`)
            if (link.kind === 'unsafe' || link.kind === 'none') {
              return h('span', { key: `${keyPrefix}-link-${serial++}`, className: 'dsh-aipilot-md-link-disabled' }, children)
            }
            if (link.kind === 'internal') {
              return h('a', {
                key: `${keyPrefix}-link-${serial++}`,
                href: link.hash || '#',
                onClick: (event) => {
                  event.preventDefault()
                  context.onOpenFile?.(link.path, link.hash)
                },
              }, children)
            }
            if (link.kind === 'anchor') {
              return h('a', { key: `${keyPrefix}-link-${serial++}`, href: link.hash }, children)
            }
            return h('a', {
              key: `${keyPrefix}-link-${serial++}`,
              href: link.href,
              target: '_blank',
              rel: 'noopener noreferrer',
            }, children)
          },
        },
        {
          re: /\*\*([^*\n]+)\*\*/y,
          build: (match) => h('strong', { key: `${keyPrefix}-strong-${serial++}` }, markdownInline(match[1], context, `${keyPrefix}-s`)),
        },
        {
          re: /__([^_\n]+)__/y,
          build: (match) => h('strong', { key: `${keyPrefix}-strong2-${serial++}` }, markdownInline(match[1], context, `${keyPrefix}-s2`)),
        },
        {
          re: /~~([^~\n]+)~~/y,
          build: (match) => h('del', { key: `${keyPrefix}-del-${serial++}` }, markdownInline(match[1], context, `${keyPrefix}-d`)),
        },
        {
          re: /\*([^*\n]+)\*/y,
          build: (match) => h('em', { key: `${keyPrefix}-em-${serial++}` }, markdownInline(match[1], context, `${keyPrefix}-e`)),
        },
        {
          re: /_([^_\n]+)_/y,
          build: (match) => h('em', { key: `${keyPrefix}-em2-${serial++}` }, markdownInline(match[1], context, `${keyPrefix}-e2`)),
        },
      ]
      while (index < source.length) {
        let matched = false
        for (const pattern of patterns) {
          pattern.re.lastIndex = index
          const match = pattern.re.exec(source)
          if (match === null || match.index !== index) continue
          flush()
          nodes.push(pattern.build(match))
          index = pattern.re.lastIndex
          matched = true
          break
        }
        if (matched) continue
        buffer += source[index]
        index += 1
      }
      flush()
      return nodes
    }

    function markdownCodeBlock(code, language, keyPrefix) {
      return h('div', { key: keyPrefix, className: 'dsh-aipilot-md-codeblock' },
        h('div', { className: 'dsh-aipilot-md-codehead' },
          h('span', { className: 'dsh-aipilot-md-codelang' }, language || 'text'),
          h('button', {
            type: 'button',
            className: 'dsh-aipilot-md-copy',
            onClick: () => {
              navigator.clipboard?.writeText(code).catch(() => undefined)
            },
          }, 'copy')),
        h('pre', { className: 'dsh-aipilot-md-pre' }, h('code', null, code)))
    }

    function markdownTable(lines, start, context, keyPrefix) {
      const splitCells = (line) => line.replace(/^\s*\|?/, '').replace(/\|?\s*$/, '').split('|').map(cell => cell.trim())
      const header = splitCells(lines[start])
      const align = splitCells(lines[start + 1]).map((cell) => {
        const left = cell.startsWith(':')
        const right = cell.endsWith(':')
        if (left && right) return 'center'
        if (right) return 'right'
        if (left) return 'left'
        return undefined
      })
      const rows = []
      let index = start + 2
      while (index < lines.length && lines[index].includes('|') && lines[index].trim() !== '') {
        rows.push(splitCells(lines[index]))
        index += 1
      }
      return {
        node: h('div', { key: keyPrefix, className: 'dsh-aipilot-md-table-wrap' },
          h('table', { className: 'dsh-aipilot-md-table' },
            h('thead', null, h('tr', null, header.map((cell, column) => h('th', {
              key: `h-${column}`,
              style: align[column] === undefined ? undefined : { textAlign: align[column] },
            }, markdownInline(cell, context, `${keyPrefix}-h${column}`))))),
            h('tbody', null, rows.map((row, rowIndex) => h('tr', { key: `r-${rowIndex}` },
              row.map((cell, column) => h('td', {
                key: `c-${column}`,
                style: align[column] === undefined ? undefined : { textAlign: align[column] },
              }, markdownInline(cell, context, `${keyPrefix}-r${rowIndex}c${column}`)))))))),
        next: index,
      }
    }

    function markdownList(lines, start, context, keyPrefix) {
      const first = /^(\s*)([-+*]|\d+[.)])\s+(.*)$/.exec(lines[start])
      if (first === null) return { node: null, next: start }
      const baseIndent = first[1].replace(/\t/g, '  ').length
      const ordered = /^\d/.test(first[2])
      const items = []
      let index = start
      while (index < lines.length) {
        const match = /^(\s*)([-+*]|\d+[.)])\s+(.*)$/.exec(lines[index])
        if (match === null) break
        const indent = match[1].replace(/\t/g, '  ').length
        if (indent < baseIndent) break
        if (indent > baseIndent) {
          if (items.length === 0) break
          const nested = markdownList(lines, index, context, `${keyPrefix}-n${items.length}`)
          if (nested.node === null) break
          items[items.length - 1].children.push(nested.node)
          index = nested.next
          continue
        }
        let itemText = match[3]
        let checked = null
        const task = /^\[([ xX])\]\s+(.*)$/.exec(itemText)
        if (task !== null) {
          checked = task[1].toLowerCase() === 'x'
          itemText = task[2]
        }
        const item = {
          text: itemText,
          children: [],
          checked,
          ordered,
        }
        items.push(item)
        index += 1
        while (index < lines.length && lines[index].trim() !== '') {
          const nextMatch = /^(\s*)([-+*]|\d+[.)])\s+/.exec(lines[index])
          if (nextMatch !== null) break
          const continuation = lines[index]
          const continuationIndent = continuation.match(/^\s*/)?.[0].replace(/\t/g, '  ').length ?? 0
          if (continuationIndent <= baseIndent && !continuation.startsWith('  ')) break
          item.text += ' ' + continuation.trim()
          index += 1
        }
      }
      const list = ordered ? 'ol' : 'ul'
      const node = h(list, { key: keyPrefix, className: 'dsh-aipilot-md-list' },
        items.map((item, itemIndex) => h('li', { key: `${keyPrefix}-i${itemIndex}` },
          item.checked === null
            ? markdownInline(item.text, context, `${keyPrefix}-t${itemIndex}`)
            : h('label', { className: 'dsh-aipilot-md-task' },
                h('input', { type: 'checkbox', checked: item.checked, disabled: true }),
                h('span', null, markdownInline(item.text, context, `${keyPrefix}-t${itemIndex}`))),
          ...item.children)))
      return { node, next: index }
    }

    function markdownBlocks(source, context, keyPrefix = 'md') {
      const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n')
      const nodes = []
      let index = 0
      let serial = 0
      if (lines[0]?.trim() === '---') {
        const end = lines.findIndex((line, at) => at > 0 && line.trim() === '---')
        if (end > 0) index = end + 1
      }
      while (index < lines.length) {
        const line = lines[index]
        if (line.trim() === '') {
          index += 1
          continue
        }
        const fence = /^ {0,3}(```|~~~)\s*([^\s`]*)?\s*$/.exec(line)
        if (fence !== null) {
          const marker = fence[1]
          const language = fence[2] ?? ''
          const body = []
          index += 1
          while (index < lines.length && !lines[index].trim().startsWith(marker)) {
            body.push(lines[index])
            index += 1
          }
          if (index < lines.length) index += 1
          nodes.push(markdownCodeBlock(body.join('\n'), language, `${keyPrefix}-code-${serial++}`))
          continue
        }
        const heading = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line)
        if (heading !== null) {
          const level = heading[1].length
          const text = heading[2]
          const baseSlug = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section'
          let slug = baseSlug
          let suffix = 2
          while (context.headingIds?.has(slug)) {
            slug = `${baseSlug}-${suffix++}`
          }
          context.headingIds?.add(slug)
          nodes.push(h(`h${level}`, { key: `${keyPrefix}-h-${serial}`, id: slug, className: 'dsh-aipilot-md-heading' }, markdownInline(text, context, `${keyPrefix}-ht-${serial}`)))
          index += 1
          continue
        }
        if (/^ {0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
          nodes.push(h('hr', { key: `${keyPrefix}-hr-${serial++}`, className: 'dsh-aipilot-md-hr' }))
          index += 1
          continue
        }
        if (/^ {0,3}>\s?/.test(line)) {
          const quote = []
          while (index < lines.length && /^ {0,3}>\s?/.test(lines[index])) {
            quote.push(lines[index].replace(/^ {0,3}>\s?/, ''))
            index += 1
          }
          nodes.push(h('blockquote', { key: `${keyPrefix}-quote-${serial++}`, className: 'dsh-aipilot-md-quote' },
            markdownBlocks(quote.join('\n'), context, `${keyPrefix}-q-${serial}`)))
          continue
        }
        if (line.includes('|') && index + 1 < lines.length && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[index + 1])) {
          const table = markdownTable(lines, index, context, `${keyPrefix}-table-${serial++}`)
          nodes.push(table.node)
          index = table.next
          continue
        }
        if (/^(\s*)([-+*]|\d+[.)])\s+/.test(line)) {
          const list = markdownList(lines, index, context, `${keyPrefix}-list-${serial++}`)
          if (list.node !== null) {
            nodes.push(list.node)
            index = list.next
            continue
          }
        }
        const paragraph = [line]
        index += 1
        while (index < lines.length && lines[index].trim() !== '') {
          const next = lines[index]
          if (/^ {0,3}(#{1,6}\s|```|~~~|>\s?|([-*_])(?:\s*\1){2,})/.test(next)
            || /^(\s*)([-+*]|\d+[.)])\s+/.test(next)
            || (next.includes('|') && index + 1 < lines.length && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[index + 1]))) break
          paragraph.push(next)
          index += 1
        }
        nodes.push(h('p', { key: `${keyPrefix}-p-${serial++}`, className: 'dsh-aipilot-md-p' }, markdownInline(paragraph.join(' '), context, `${keyPrefix}-pt-${serial}`)))
      }
      return nodes
    }

    function AipilotMarkdown({ text, root, filePath, onOpenFile }) {
      const context = { root, filePath, onOpenFile, headingIds: new Set() }
      return h('div', { className: 'dsh-aipilot-markdown' }, markdownBlocks(text, context))
    }

    function createOpenStore() {
      let value = false
      const listeners = new Set()
      return {
        get: () => value,
        set(next) {
          if (next === value) return
          value = next
          for (const listener of [...listeners]) listener()
        },
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      }
    }

    function useOpen(store) {
      return React.useSyncExternalStore(store.subscribe, store.get, store.get)
    }

    function localizeList(text, t) {
      return text
        .replace(/^The board is empty\.$/, t('command.empty'))
        .replace(/^AI Pilot board:$/, t('title') + ':')
        .split('\n')
        .map(line => line.replace(/^(\S+) \[(queued|active|blocked|done)\]/, (_match, id, status) => `${id} [${t('status.' + status)}]`))
        .join('\n')
    }

    /**
     * Call the host settings API. Every call is a same-origin POST with JSON and
     * credentials; any transport failure, HTTP error, or `{ok:false}` becomes a
     * rejected Error whose message is safe to show inline.
     */
    async function requestApi(action, payload) {
      let response
      try {
        response = await fetch('/aipilot/api', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, ...(payload ?? {}) }),
        })
      } catch (error) {
        throw new Error(error instanceof Error && error.message !== '' ? error.message : 'network error')
      }
      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }
      if (data === null || typeof data !== 'object' || data.ok !== true) {
        const message = data !== null && typeof data === 'object' && typeof data.error === 'string' && data.error !== ''
          ? data.error
          : 'HTTP ' + String(response.status)
        throw new Error(message)
      }
      return data
    }

    function reasonMessage(reason) {
      if (reason instanceof Error) return reason.message !== '' ? reason.message : 'unknown error'
      const text = String(reason ?? '')
      return text !== '' ? text : 'unknown error'
    }

    function stringList(value) {
      if (!Array.isArray(value)) return []
      return value.filter(item => typeof item === 'string')
    }

    function splitLines(text) {
      return String(text ?? '')
        .split('\n')
        .map(line => line.trim())
        .filter(line => line !== '')
    }

    function normalizeFinalResult(value) {
      const source = value !== null && typeof value === 'object' ? value : {}
      return {
        enabled: source.enabled === true,
        title: typeof source.title === 'string' ? source.title : '',
        instructions: typeof source.instructions === 'string' ? source.instructions : '',
        criteria: stringList(source.criteria),
        requireFiles: source.requireFiles === true,
        requireChecks: source.requireChecks === true,
      }
    }

    function normalizeTaskResult(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
      return {
        summary: typeof value.summary === 'string' ? value.summary : '',
        files: stringList(value.files),
        checks: stringList(value.checks),
        criteria: stringList(value.criteria),
        notes: typeof value.notes === 'string' ? value.notes : '',
        status: value.status === 'passed' ? 'passed' : 'failed',
        errors: stringList(value.errors),
        createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
      }
    }

    function resultDraftFrom(result) {
      if (result === null) return { summary: '', filesText: '', checksText: '', criteria: [], notes: '' }
      return {
        summary: result.summary,
        filesText: result.files.join('\n'),
        checksText: result.checks.join('\n'),
        criteria: result.criteria,
        notes: result.notes,
      }
    }

    function normalizeTaskMemory(data) {
      const source = data !== null && typeof data === 'object' ? data : {}
      const stats = source.stats !== null && typeof source.stats === 'object' ? source.stats : {}
      const stat = (key) => (typeof stats[key] === 'number' && Number.isFinite(stats[key]) ? stats[key] : 0)
      return {
        plan: typeof source.plan === 'string' ? source.plan : '',
        memory: typeof source.memory === 'string' ? source.memory : '',
        compressed: typeof source.compressed === 'string' ? source.compressed : '',
        stats: { planChars: stat('planChars'), memoryChars: stat('memoryChars'), compressedChars: stat('compressedChars') },
      }
    }

    /** Defensive read of the `task.detail.get` payload for the Details window. */
    function normalizeTaskDetail(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
      const source = value.detail !== null && typeof value.detail === 'object' && !Array.isArray(value.detail)
        ? value.detail
        : value
      const record = (item) => (item !== null && typeof item === 'object' && !Array.isArray(item) ? item : {})
      const text = (item) => (typeof item === 'string' ? item : '')
      const number = (item) => (Number.isFinite(Number(item)) ? Number(item) : 0)
      const stepsSource = record(source.steps)
      const plan = []
      for (const row of Array.isArray(stepsSource.plan) ? stepsSource.plan : []) {
        const item = record(row)
        const stepText = text(item.text)
        if (stepText === '') continue
        plan.push({
          index: number(item.index),
          text: stepText,
          state: item.state === 'done' || item.state === 'current' ? item.state : 'pending',
          confirmed: item.confirmed === true,
        })
      }
      const workflow = []
      for (const row of Array.isArray(stepsSource.workflow) ? stepsSource.workflow : []) {
        const item = record(row)
        workflow.push({
          id: number(item.id),
          kind: text(item.kind),
          stage: text(item.stage),
          title: text(item.title),
          body: text(item.body),
          enabled: item.enabled !== false,
          state: ['done', 'current', 'pending', 'disabled'].includes(item.state) ? item.state : 'pending',
        })
      }
      const promptsSource = record(source.prompts)
      const modeRows = []
      for (const row of Array.isArray(promptsSource.modeRows) ? promptsSource.modeRows : []) {
        const item = record(row)
        modeRows.push({ title: text(item.title), body: text(item.body), enabled: item.enabled !== false })
      }
      const stageSource = record(promptsSource.stage)
      const instruction = record(promptsSource.instructionRef)
      const agentsSource = record(source.agents)
      const root = record(agentsSource.root)
      const subagents = []
      for (const row of Array.isArray(agentsSource.subagents) ? agentsSource.subagents : []) {
        const item = record(row)
        subagents.push({
          sessionId: text(item.sessionId),
          preset: text(item.preset),
          origin: text(item.origin),
          delegationDepth: number(item.delegationDepth),
          provider: text(item.provider),
          model: text(item.model),
        })
      }
      const responsesSource = record(source.responses)
      const entries = []
      for (const row of Array.isArray(responsesSource.entries) ? responsesSource.entries : []) {
        const item = record(row)
        const responseText = text(item.text)
        if (responseText === '') continue
        entries.push({
          role: item.role === 'assistant' ? 'assistant' : 'user',
          text: responseText,
          clipped: item.clipped === true,
          time: number(item.time),
          turn: item.turn === null || item.turn === undefined ? null : number(item.turn),
          step: item.step === null || item.step === undefined ? null : number(item.step),
          provider: text(item.provider),
          model: text(item.model),
        })
      }
      const events = []
      for (const row of Array.isArray(source.events) ? source.events : []) {
        const item = record(row)
        events.push({
          kind: text(item.kind),
          status: text(item.status),
          summary: text(item.summary),
          error: text(item.error),
          at: text(item.at),
        })
      }
      const projectSource = record(source.project)
      const projectFiles = []
      for (const row of Array.isArray(projectSource.files) ? projectSource.files : []) {
        const item = record(row)
        const name = text(item.name)
        if (name === '') continue
        projectFiles.push({ name, chars: number(item.chars) })
      }
      const project = {
        available: projectSource.available === true,
        version: number(projectSource.version),
        updatedAt: text(projectSource.updatedAt),
        files: projectFiles,
        totalChars: number(projectSource.totalChars),
      }
      const runbookSource = record(source.runbook)
      const runbookSteps = []
      for (const row of Array.isArray(runbookSource.steps) ? runbookSource.steps : []) {
        const item = record(row)
        const title = text(item.title)
        if (title === '') continue
        runbookSteps.push({
          index: number(item.index),
          title,
          status: ['pending', 'active', 'done', 'blocked'].includes(item.status) ? item.status : 'pending',
          evidence: text(item.evidence),
          checks: Array.isArray(item.checks) ? item.checks.map(value => text(value)).filter(Boolean) : [],
        })
      }
      const runbook = runbookSteps.length === 0
        ? null
        : {
            title: text(runbookSource.title),
            status: ['active', 'done', 'blocked'].includes(runbookSource.status) ? runbookSource.status : 'active',
            current: number(runbookSource.current),
            total: number(runbookSource.total) || runbookSteps.length,
            steps: runbookSteps,
          }
      const depthSource = record(source.depth)
      const depthStages = []
      for (const row of Array.isArray(depthSource.stages) ? depthSource.stages : []) {
        const item = record(row)
        const stageTitle = text(item.title)
        if (stageTitle === '') continue
        const steps = []
        for (const stepRow of Array.isArray(item.steps) ? item.steps : []) {
          const step = record(stepRow)
          const stepTitle = text(step.title)
          if (stepTitle === '') continue
          steps.push({
            index: number(step.index),
            title: stepTitle,
            detail: text(step.detail),
            checks: Array.isArray(step.checks) ? step.checks.map(value => text(value)).filter(Boolean) : [],
          })
        }
        depthStages.push({
          index: number(item.index),
          title: stageTitle,
          goal: text(item.goal),
          steps,
        })
      }
      const depth = ['quick', 'standard', 'deep', 'epic'].includes(depthSource.level)
        ? {
            level: depthSource.level,
            source: depthSource.source === 'user' ? 'user' : 'auto',
            reason: text(depthSource.reason),
            maxStages: number(depthSource.maxStages),
            maxSteps: number(depthSource.maxSteps),
            maxIterations: number(depthSource.maxIterations) || 1,
            iteration: number(depthSource.iteration) || 1,
            stages: depthStages,
          }
        : null
      const optionalNumber = (item) => (item === null || item === undefined ? null : number(item))
      return {
        steps: { plan, workflow },
        project,
        runbook,
        depth,
        prompts: {
          assembled: text(promptsSource.assembled),
          modeRows,
          stage: { name: text(stageSource.name), text: text(stageSource.text) },
          memory: text(promptsSource.memory),
          recalled: text(promptsSource.recalled),
          language: text(promptsSource.language),
          instruction: {
            promptId: optionalNumber(instruction.promptId),
            revisionId: optionalNumber(instruction.revisionId),
          },
        },
        agents: {
          root: {
            sessionId: text(root.sessionId),
            preset: text(root.preset),
            cwd: text(root.cwd),
            origin: text(root.origin),
            delegationDepth: number(root.delegationDepth),
            provider: text(root.provider),
            model: text(root.model),
          },
          subagents,
        },
        responses: {
          entries,
          total: number(responsesSource.total),
          dropped: number(responsesSource.dropped),
          truncated: responsesSource.truncated === true,
        },
        events,
      }
    }

    function formatDetailTime(value) {
      const time = Number(value)
      if (!Number.isFinite(time) || time <= 0) return ''
      const date = new Date(time)
      return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
    }

    function normalizeConfig(data) {
      const source = data !== null && typeof data === 'object' ? data : {}
      const modes = []
      if (Array.isArray(source.modes)) {
        for (const mode of source.modes) {
          if (mode === null || typeof mode !== 'object') continue
          if (typeof mode.id !== 'string' || !MODES.some(item => item.id === mode.id)) continue
          const rows = []
          let fallbackPosition = 0
          if (Array.isArray(mode.rows)) {
            for (const row of mode.rows) {
              if (row === null || typeof row !== 'object') continue
              const id = typeof row.id === 'string' && row.id !== ''
                ? row.id
                : (typeof row.id === 'number' && Number.isFinite(row.id) ? String(row.id) : null)
              if (id === null) continue
              rows.push({
                id,
                title: typeof row.title === 'string' ? row.title : '',
                body: typeof row.body === 'string' ? row.body : '',
                enabled: row.enabled !== false,
                position: typeof row.position === 'number' && Number.isFinite(row.position) ? row.position : fallbackPosition,
                revision: typeof row.revision === 'number' && Number.isFinite(row.revision) ? row.revision : 1,
                revisionStatus: typeof row.revisionStatus === 'string' ? row.revisionStatus : 'active',
                historyCount: typeof row.historyCount === 'number' && Number.isFinite(row.historyCount) ? row.historyCount : 1,
              })
              fallbackPosition += 1
            }
          }
          rows.sort((left, right) => left.position - right.position)
          modes.push({
            id: mode.id,
            label: typeof mode.label === 'string' ? mode.label : '',
            rows,
          })
        }
      }
      const memory = source.memory !== null && typeof source.memory === 'object' ? source.memory : {}
      const workflow = []
      if (Array.isArray(source.workflow)) {
        for (const group of source.workflow) {
          if (group === null || typeof group !== 'object' || typeof group.id !== 'string') continue
          const rows = Array.isArray(group.rows) ? group.rows.filter(row => row !== null && typeof row === 'object').map(row => ({
            id: String(row.id ?? ''),
            kind: typeof row.kind === 'string' ? row.kind : 'instruction',
            stage: typeof row.stage === 'string' ? row.stage : 'any',
            title: typeof row.title === 'string' ? row.title : '',
            body: typeof row.body === 'string' ? row.body : '',
            promptId: row.promptId === null || row.promptId === undefined ? null : String(row.promptId),
            enabled: row.enabled !== false,
            position: typeof row.position === 'number' && Number.isFinite(row.position) ? row.position : 0,
          })) : []
          rows.sort((left, right) => left.position - right.position)
          workflow.push({ id: group.id, rows })
        }
      }
      const project = source.project !== null && typeof source.project === 'object' ? source.project : {}
      const texts = []
      if (Array.isArray(source.texts)) {
        for (const row of source.texts) {
          if (row === null || typeof row !== 'object' || typeof row.key !== 'string' || row.key === '') continue
          texts.push({
            key: row.key,
            title: typeof row.title === 'string' ? row.title : '',
            body: typeof row.body === 'string' ? row.body : '',
            updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : '',
          })
        }
      }
      return {
        modes,
        texts,
        workflow,
        finalResult: normalizeFinalResult(source.finalResult),
        version: typeof source.version === 'string' ? source.version : '',
        memory: {
          enabled: memory.enabled === true,
          maxChars: typeof memory.maxChars === 'number' && Number.isFinite(memory.maxChars) ? memory.maxChars : 0,
          maxPromptTokens: typeof memory.maxPromptTokens === 'number' && Number.isFinite(memory.maxPromptTokens) ? memory.maxPromptTokens : 6000,
          chunkLimit: typeof memory.chunkLimit === 'number' && Number.isFinite(memory.chunkLimit) ? memory.chunkLimit : 3,
        },
        tokenStats: source.tokenStats !== null && typeof source.tokenStats === 'object' ? source.tokenStats : {},
        language: {
          mode: source.language !== null && typeof source.language === 'object'
            && (source.language.mode === 'auto' || source.language.mode === 'en' || source.language.mode === 'ru' || source.language.mode === 'custom')
            ? source.language.mode
            : 'ru',
          label: source.language !== null && typeof source.language === 'object'
            && typeof source.language.label === 'string'
            ? source.language.label.slice(0, 150)
            : '',
        },
        notes: {
          enabled: source.notes !== null && typeof source.notes === 'object' ? source.notes.enabled !== false : true,
          server: source.notes !== null && typeof source.notes === 'object' && typeof source.notes.server === 'string'
            ? source.notes.server.slice(0, 64)
            : 'notediscovery',
          root: source.notes !== null && typeof source.notes === 'object' && typeof source.notes.root === 'string'
            ? source.notes.root.slice(0, 200)
            : 'ai pilot',
        },
        server: {
          enabled: source.server !== null && typeof source.server === 'object' && source.server.enabled === true,
          host: source.server !== null && typeof source.server === 'object' && typeof source.server.host === 'string' ? source.server.host : '',
          port: source.server !== null && typeof source.server === 'object' && Number.isFinite(Number(source.server.port)) ? Number(source.server.port) : 8787,
          token: source.server !== null && typeof source.server === 'object' && typeof source.server.token === 'string' ? source.server.token : '',
          deviceName: source.server !== null && typeof source.server === 'object' && typeof source.server.deviceName === 'string' ? source.server.deviceName : '',
          deviceId: source.server !== null && typeof source.server === 'object' && typeof source.server.deviceId === 'string' ? source.server.deviceId : '',
          lastSyncAt: source.server !== null && typeof source.server === 'object' && typeof source.server.lastSyncAt === 'string' ? source.server.lastSyncAt : null,
          lastError: source.server !== null && typeof source.server === 'object' && typeof source.server.lastError === 'string' ? source.server.lastError : '',
        },
        project: {
          path: typeof project.path === 'string' ? project.path : '',
          exists: project.exists === true,
          chunks: typeof project.chunks === 'number' && Number.isFinite(project.chunks) ? project.chunks : 0,
          tokens: typeof project.tokens === 'number' && Number.isFinite(project.tokens) ? project.tokens : 0,
        },
        gitSync: {
          enabled: source.gitSync !== null && typeof source.gitSync === 'object' && source.gitSync.enabled === true,
          remote: source.gitSync !== null && typeof source.gitSync === 'object' && typeof source.gitSync.remote === 'string' ? source.gitSync.remote : '',
          branch: source.gitSync !== null && typeof source.gitSync === 'object' && typeof source.gitSync.branch === 'string' ? source.gitSync.branch : 'main',
          autoCommit: source.gitSync === null || typeof source.gitSync !== 'object' || source.gitSync.autoCommit !== false,
          autoPush: source.gitSync !== null && typeof source.gitSync === 'object' && source.gitSync.autoPush === true,
          lastSyncAt: source.gitSync !== null && typeof source.gitSync === 'object' && typeof source.gitSync.lastSyncAt === 'string' ? source.gitSync.lastSyncAt : null,
          lastError: source.gitSync !== null && typeof source.gitSync === 'object' && typeof source.gitSync.lastError === 'string' ? source.gitSync.lastError : '',
        },
        dbPath: typeof source.dbPath === 'string' ? source.dbPath : '',
      }
    }

    function stageOf(task) {
      if (task === null || typeof task !== 'object') return null
      return typeof task.stage === 'string' && task.stage !== '' ? task.stage : null
    }

    const PHASE_SEQUENCE = ['intake', 'planner', 'plan-review', 'team-design', 'clarify', 'acceptance', 'approval', 'execute', 'verify', 'review', 'report']
    const STAGE_PHASE = {
      planning: 'intake',
      review: 'plan-review',
      'awaiting-approval': 'approval',
      executing: 'execute',
      done: 'report',
    }
    function phaseOf(task) {
      if (task === null || typeof task !== 'object') return null
      if (task.status === 'done' && typeof task.phaseReachedName === 'string'
        && PHASE_SEQUENCE.includes(task.phaseReachedName)) return task.phaseReachedName
      if (typeof task.phase === 'string' && PHASE_SEQUENCE.includes(task.phase)) return task.phase
      return STAGE_PHASE[stageOf(task)] ?? 'intake'
    }
    function phaseIndexFor(task) {
      if (task !== null && typeof task === 'object' && task.status === 'done'
        && Number(task.phaseReached) > 0) return Number(task.phaseReached)
      if (task !== null && typeof task === 'object'
        && typeof task.phase === 'string' && PHASE_SEQUENCE.includes(task.phase)
        && Number(task.phaseIndex) > 0) return Number(task.phaseIndex)
      return Math.max(1, PHASE_SEQUENCE.indexOf(phaseOf(task)) + 1)
    }
    function phaseTotalFor() {
      return PHASE_SEQUENCE.length
    }

    // #region aipilot-trace-state (pure helpers; checked by scripts/test-orchestrator.mjs)
    const WORKFLOW_TITLE_RU = {
      'Recall project memory': 'Вспомнить память проекта',
      'Clarify the request': 'Уточнить запрос',
      'Research the workspace': 'Исследовать воркспейс',
      'Build the plan': 'Построить план',
      'Review the plan': 'Проверить план',
      'Execute the plan': 'Выполнить план',
      'Verification checkpoint': 'Проверка результата',
      'Summarize the task': 'Подвести итог',
      'Archive semantic chunks': 'Сохранить смысловые фрагменты',
      'Hand off the result': 'Передать результат',
    }
    function workflowStepTitle(title, t) {
      const value = String(title ?? '')
      if (typeof t === 'function' && t('current.steps') !== 'Шаги') return value
      return WORKFLOW_TITLE_RU[value] ?? value
    }
    function chipStates(task, count, current) {
      const total = Math.max(0, Number(count) || 0)
      if (total === 0) return []
      if (task !== null && typeof task === 'object' && task.status === 'done') return new Array(total).fill('done')
      const index = Math.max(0, Math.min(Number(current) || 0, total))
      return Array.from({ length: total }, (_, position) => {
        const step = position + 1
        if (index <= 0) return 'pending'
        return step < index ? 'done' : step === index ? 'current' : 'pending'
      })
    }
    function traceStepIndex(task, stepTotal) {
      const total = Math.max(0, Number(stepTotal) || 0)
      if (task !== null && typeof task === 'object' && task.status === 'done') return total
      const raw = Number(task?.stepIndex)
      const index = Number.isFinite(raw) ? raw : 0
      return Math.max(0, Math.min(index, total))
    }
    // #endregion aipilot-trace-state

    function AipilotCommandRow({ node, t }) {
      const outcome = node.outcome
      const args = String(node.args ?? '').trim()
      if (outcome === null) return null
      const isList = args === '' || /^(list|state)\b/i.test(args)
      if (outcome.kind !== 'error' && !isList) return null
      let text = outcome.text || (outcome.kind === 'error' ? t('error.label') : t('command.empty'))
      if (outcome.kind === 'success' && isList) text = localizeList(text, t)
      const failed = outcome.kind === 'error'
      return h('div', {
        className: 'dsh-aipilot-command',
        'data-kind': outcome.kind,
        role: failed ? 'alert' : 'status',
        style: {
          margin: '2px 0',
          padding: '4px 8px',
          border: '1px solid var(' + (failed ? '--dsw-alias-state-error-primary' : '--dsw-alias-border-l1') + ')',
          borderRadius: '8px',
          background: 'var(--dsw-alias-bg-layer-1)',
          color: 'var(' + (failed ? '--dsw-alias-state-error-primary' : '--dsw-alias-label-secondary') + ')',
          fontSize: '12px',
          lineHeight: '1.35',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        },
      }, failed ? t('error.label') + ': ' + text : text)
    }

    function AipilotButton({ useProjection, sessionId, t, store }) {
      const state = useProjection('aipilot')
      const open = useOpen(store)
      if (state === undefined) return null
      const hasCurrent = state.activeTaskId !== null
      const activeTask = hasCurrent ? state.tasks.find(task => task.id === state.activeTaskId) : undefined
      const working = activeTask?.runState === 'working'
      const triggerId = 'aipilot-trigger-' + sessionId
      const label = (state.active
        ? t('title') + ' · ' + (state.mode === null ? t('mode.off') : t(MODE_KEY[state.mode] ?? 'mode.agent'))
        : t('title'))
        + (state.autoAll ? ' · ' + t('force.short') : state.autoApprove ? ' · ' + t('auto.short') : '')
      return h(React.Fragment, null,
        h('style', null, CSS),
        h('button', {
          type: 'button',
          id: triggerId,
          className: 'dsh-aipilot-trigger',
          'data-active': state.active,
          'data-working': working ? 'true' : 'false',
          'data-auto': state.autoApprove && !state.autoAll ? 'true' : undefined,
          'data-force': state.autoAll ? 'true' : undefined,
          'aria-expanded': open,
          'aria-controls': open ? 'aipilot-panel-' + sessionId : undefined,
          'aria-label': label,
          title: label,
          onClick: () => {
            if (open) {
              store.set(false)
            } else {
              store.set(true)
            }
          },
        },
        h(AipilotGlyph),
        state.autoAll
          ? h('span', { className: 'dsh-aipilot-trigger-force', 'aria-hidden': true }, '!')
          : state.autoApprove ? h('span', { className: 'dsh-aipilot-trigger-auto', 'aria-hidden': true }, '!') : null,
        state.active && hasCurrent ? h('span', { className: 'dsh-aipilot-trigger-dot', 'aria-hidden': true }) : null))
    }

    /** Right-side gear: opens the AI Pilot settings overlay. */
    function AipilotSettingsButton({ useProjection, sessionId, t }) {
      const state = useProjection('aipilot')
      const activeTask = state === undefined || state.activeTaskId === null
        ? undefined
        : state.tasks.find(task => task.id === state.activeTaskId)
      return h('button', {
        type: 'button',
        className: 'dsh-aipilot-tool-btn',
        title: t('settings.open'),
        'aria-label': t('settings.open'),
        onClick: () => {
          window.dispatchEvent(new CustomEvent('aipilot:settings-open', {
            detail: { sessionId, activeTask, mode: state?.mode },
          }))
        },
      }, h(AipilotSettingsGlyph))
    }

    function countPlanItems(plan) {
      const lines = String(plan ?? '').split(/\r?\n/)
      const bullets = lines.filter(line => /^\s*(?:[-*+]|\d+[.)])\s+\S/.test(line))
      if (bullets.length > 0) return bullets.length
      return lines.filter(line => /^#{2,4}\s+\S/.test(line)).length
    }

    /**
     * Unified task card: the active task above the composer and the completed
     * task at the end of an assistant turn share this layout.
     */
    function AipilotTaskTrace({ task, sessionId, t, summary, dock }) {
      const [planTotal, setPlanTotal] = React.useState(0)
      const [stepTotal, setStepTotal] = React.useState(0)
      const [stepRows, setStepRows] = React.useState([])

      React.useEffect(() => {
        if (task === null || typeof task !== 'object') {
          setPlanTotal(0)
          setStepTotal(0)
          setStepRows([])
          return undefined
        }
        let alive = true
        requestApi('task.memory.get', { sessionId, taskId: task.id }).then((data) => {
          if (!alive) return
          setPlanTotal(Number(task.planTotal) > 0 ? Number(task.planTotal) : countPlanItems(data.plan))
        }, () => { if (alive) setPlanTotal(Number(task.planTotal) || 0) })
        requestApi('config.get', { sessionId }).then((data) => {
          if (!alive) return
          const rows = Array.isArray(data.workflow)
            ? (data.workflow.find(group => group.id === task.mode)?.rows ?? [])
            : []
          const enabled = rows.filter(row => row.enabled !== false)
          setStepRows(enabled)
          setStepTotal(enabled.length > 0 ? enabled.length : (Number(task.stepTotal) || 0))
        }, () => { if (alive) setStepTotal(Number(task.stepTotal) || 0) })
        return () => { alive = false }
      }, [task?.id, task?.mode, task?.status, task?.planTotal, task?.stepTotal, sessionId])

      if (task === null || typeof task !== 'object') return null
      const mode = task.mode ?? 'agent'
      const phase = phaseOf(task)
      const phaseIndex = phaseIndexFor(task)
      const phaseTotal = phaseTotalFor(task)
      const planTotalValue = planTotal > 0 ? planTotal : Math.max(0, Number(task.planTotal) || 0)
      const stepTotalValue = stepTotal > 0 ? stepTotal : Math.max(0, Number(task.stepTotal) || 0)
      const stepIndex = traceStepIndex(task, stepTotalValue)
      const planDone = task.status === 'done' && (Number(task.planDone) || 0) <= 0
        ? planTotalValue
        : Number(task.planDone) || 0
      const phaseLabel = task.status === 'done'
        ? t('current.done')
        : (phase === null ? '' : t('phase.' + phase))
      const stage = stageOf(task)
      const stageLabel = stage === null ? '' : t(STAGE_KEY[stage] ?? 'stage.planning')
      const stepText = stepTotalValue > 0 ? stepIndex + '/' + stepTotalValue : '—'
      const phaseStates = chipStates(task, phaseTotal, phaseIndex)
      const stepStates = chipStates(task, stepTotalValue, stepIndex)
      const phaseBlocks = PHASE_SEQUENCE.map((name, index) => h('span', {
        key: name,
        className: 'dsh-aipilot-stage-chip',
        'data-state': phaseStates[index],
        title: (index + 1) + '/' + phaseTotal,
      }, t('phase.' + name)))
      const stepBlocks = stepRows.slice(0, stepTotalValue).map((row, index) => h('span', {
        key: String(row.id ?? row.title ?? index),
        className: 'dsh-aipilot-step-chip',
        'data-state': stepStates[index],
        title: workflowStepTitle(row.title ?? '', t),
      }, String(index + 1).padStart(2, '0') + ' ' + workflowStepTitle(row.title ?? '', t)))
      const planConfirmed = task.planConfirmedAt !== null && task.planConfirmedAt !== undefined
      const confirmedStep = Number(task.confirmedStep) || 0
      const currentStep = Math.max(1, Number(task.stepIndex) || 1)
      const gateState = typeof task.gateState === 'string' ? task.gateState : ''
      const gateDone = confirmedStep >= currentStep
      const gateStateName = gateDone ? 'confirmed' : gateState === 'revise' ? 'revise' : gateState === 'skipped' ? 'skipped' : 'waiting'
      const gateLabel = gateDone ? t('gate.confirmed') : gateState === 'revise' ? t('gate.revise') : gateState === 'skipped' ? t('gate.skipped') : t('gate.waiting')
      const gateText = planConfirmed
        ? Math.min(currentStep, Math.max(planTotalValue, 1)) + '/' + Math.max(planTotalValue, 1) + ' · ' + gateLabel
        : t('gate.waiting')
      const summaryText = summary === null || summary === undefined || summary.summary === '' ? '' : summary.summary
      const status = task.runState === 'error' ? 'error' : task.runState === 'stopped' ? 'stopped' : task.status
      return h('div', {
        className: 'dsh-aipilot-message-trace' + (dock === true ? ' dsh-aipilot-trace-dock' : ''),
        'data-status': status,
        'data-working': task.runState === 'working' ? 'true' : 'false',
        'aria-label': t('turn.current') + ': ' + task.title,
      },
      h('div', { className: 'dsh-aipilot-message-trace-copy' },
        h('span', { className: 'dsh-aipilot-message-trace-kicker' },
          'AI Pilot · ' + t(MODE_KEY[mode] ?? 'mode.agent')),
        h('span', { className: 'dsh-aipilot-message-trace-title', title: task.title }, task.title),
        h('span', { className: 'dsh-aipilot-message-trace-meta' },
          (phaseLabel === '' ? stageLabel : phaseLabel)
            + ' · ' + t('current.plan') + ': ' + planDone + '/' + planTotalValue
            + ' · ' + t('current.steps') + ': ' + stepText
            + (task.runbook === null || task.runbook === undefined
                ? ''
                : ' · runbook: ' + Math.min(Number(task.runbook.current) + 1, Number(task.runbook.total))
                  + '/' + task.runbook.total)
            + (task.depth === null || task.depth === undefined ? '' : ' · depth: ' + task.depth.level)
            + (task.status === 'done' ? '' : ' · ' + t('current.stage') + ': ' + phaseIndex + '/' + phaseTotal)),
        task.runState === 'error' || task.runState === 'stopped'
          ? h('span', { className: 'dsh-aipilot-message-trace-error', role: 'alert' },
            t(task.runState === 'stopped' ? 'current.stopped' : 'current.error') + ': ' + (task.lastError ?? ''))
          : (task.status === 'done' && summaryText !== ''
              ? h('span', { className: 'dsh-aipilot-message-trace-summary' }, summaryText)
              : null),
        (mode === 'agent' || mode === 'project') && planTotalValue > 0 && task.status !== 'done'
          ? h('span', {
              className: 'dsh-aipilot-message-trace-gate',
              'data-state': planConfirmed ? gateStateName : 'waiting',
              'data-plan-confirmed': planConfirmed ? 'true' : 'false',
            }, t('current.gate') + ': ' + gateText)
          : null,
        h('span', { className: 'dsh-aipilot-trace-label' }, t('current.stage')),
        h('span', { className: 'dsh-aipilot-trace-stages' }, phaseBlocks),
        stepBlocks.length === 0 ? null : h('span', { className: 'dsh-aipilot-trace-label' }, t('current.steps')),
        stepBlocks.length === 0 ? null : h('span', { className: 'dsh-aipilot-trace-steps' }, stepBlocks)),
      h('div', { className: 'dsh-aipilot-trace-actions' },
        h('button', {
          type: 'button',
          className: 'dsh-aipilot-turn-btn',
          title: t('planView.title'),
          'aria-label': t('planView.title'),
          onClick: () => window.dispatchEvent(new CustomEvent('aipilot:task-plan-open', {
            detail: { sessionId, taskId: task.id, title: task.title },
          })),
        }, h(AipilotPlanGlyph)),
        h('button', {
          type: 'button',
          className: 'dsh-aipilot-turn-btn',
          title: t('reportView.title'),
          'aria-label': t('reportView.title'),
          onClick: () => window.dispatchEvent(new CustomEvent('aipilot:task-report-open', {
            detail: { sessionId, taskId: task.id, title: task.title },
          })),
        }, h(AipilotDocsGlyph)),
        h('button', {
          type: 'button',
          className: 'dsh-aipilot-turn-btn',
          title: t('digest.open'),
          'aria-label': t('digest.open'),
          onClick: () => window.dispatchEvent(new CustomEvent('aipilot:digest-open', {
            detail: { sessionId, taskId: task.id },
          })),
        }, h(AipilotDigestGlyph)),
        h('button', {
          type: 'button',
          className: 'dsh-aipilot-turn-btn',
          title: t('summary.open'),
          'aria-label': t('summary.open'),
          onClick: () => window.dispatchEvent(new CustomEvent('aipilot:detail-open', {
            detail: { sessionId, taskId: task.id, task },
          })),
        }, h(AipilotDetailsGlyph))))
    }

    /**
     * Active task card above the composer. Uses the same trace card as the
     * completed task; other tasks live in AI Pilot history only.
     */
    function AipilotCurrentTask({ useProjection, sessionId, t }) {
      const state = useProjection('aipilot')
      const activeTask = state === undefined || state.activeTaskId === null
        ? undefined
        : state.tasks.find(task => task.id === state.activeTaskId)
      React.useEffect(() => {
        const sendTasks = () => {
          window.dispatchEvent(new CustomEvent('aipilot:task-history-data', {
            detail: { sessionId, tasks: state?.tasks ?? [] },
          }))
        }
        window.addEventListener('aipilot:task-history-request', sendTasks)
        return () => window.removeEventListener('aipilot:task-history-request', sendTasks)
      }, [sessionId, state?.tasks])
      if (state === undefined || !state.active || activeTask === undefined) return null
      return h(AipilotTaskTrace, { task: activeTask, sessionId, t, summary: null, dock: true })
    }

    /**
     * Docked mode switcher above the composer. Only the mode row is rendered;
     * the board, history, settings and task details live in their own windows.
     */
    function AipilotPanel({ useProjection, sessionId, t, runCommand, store }) {
      const state = useProjection('aipilot')
      const open = useOpen(store)
      const [busy, setBusy] = React.useState(null)
      const alive = React.useRef(true)
      const busyRef = React.useRef(null)
      const panelId = 'aipilot-panel-' + sessionId

      React.useEffect(() => {
        alive.current = true
        return () => { alive.current = false }
      }, [])

      React.useEffect(() => {
        if (!open) return undefined
        const onKeyDown = (event) => {
          if (event.isComposing || event.defaultPrevented) return
          if (event.key !== 'Escape') return
          event.preventDefault()
          store.set(false)
          requestAnimationFrame(() => document.getElementById('aipilot-trigger-' + sessionId)?.focus())
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [open, sessionId, store])

      if (!open || state === undefined) return null
      const locked = busy !== null

      const setMode = (mode) => {
        if (busyRef.current !== null) return
        busyRef.current = mode
        setBusy(mode)
        Promise.resolve(runCommand(mode === null ? '/aipilot mode off' : '/aipilot mode ' + mode)).then((failure) => {
          if (alive.current && typeof failure === 'string' && failure !== '') {
            console.warn('AI Pilot mode command failed:', failure)
          }
        }, (reason) => {
          if (alive.current) console.warn('AI Pilot mode command failed:', reason)
        }).finally(() => {
          busyRef.current = null
          if (alive.current) setBusy(null)
        })
      }

      const toggleAuto = () => {
        if (busyRef.current !== null) return
        busyRef.current = 'auto'
        setBusy('auto')
        Promise.resolve(runCommand(state.autoApprove ? '/aipilot auto off' : '/aipilot auto on')).then((failure) => {
          if (alive.current && typeof failure === 'string' && failure !== '') {
            console.warn('AI Pilot auto command failed:', failure)
          }
        }, (reason) => {
          if (alive.current) console.warn('AI Pilot auto command failed:', reason)
        }).finally(() => {
          busyRef.current = null
          if (alive.current) setBusy(null)
        })
      }

      const toggleForce = () => {
        if (busyRef.current !== null) return
        busyRef.current = 'force'
        setBusy('force')
        Promise.resolve(runCommand(state.autoAll ? '/aipilot force off' : '/aipilot force on')).then((failure) => {
          if (alive.current && typeof failure === 'string' && failure !== '') {
            console.warn('AI Pilot force command failed:', failure)
          }
        }, (reason) => {
          if (alive.current) console.warn('AI Pilot force command failed:', reason)
        }).finally(() => {
          busyRef.current = null
          if (alive.current) setBusy(null)
        })
      }

      return h('div', {
        className: 'dsh-aipilot-panel',
        id: panelId,
        role: 'region',
        'aria-label': t('modes.label'),
      },
      h('style', null, CSS),
      h('div', { className: 'dsh-aipilot-modes', role: 'group', 'aria-label': t('modes.label') },
        MODES.map(mode => h('button', {
          key: mode.id,
          type: 'button',
          className: 'dsh-aipilot-mode-btn',
          'aria-pressed': state.active && state.mode === mode.id,
          disabled: locked || (state.activeTaskId !== null && state.active && state.mode === mode.id),
          onClick: () => setMode(state.active && state.mode === mode.id ? null : mode.id),
        }, t(mode.key))),
        h('button', {
          key: 'auto',
          type: 'button',
          className: 'dsh-aipilot-mode-btn dsh-aipilot-auto-btn',
          'aria-pressed': state.autoApprove === true,
          title: t('auto.hint'),
          disabled: locked,
          onClick: toggleAuto,
        }, t('auto.label')),
        h('button', {
          key: 'force',
          type: 'button',
          className: 'dsh-aipilot-mode-btn dsh-aipilot-force-btn',
          'aria-pressed': state.autoAll === true,
          title: t('force.hint'),
          disabled: locked,
          onClick: toggleForce,
        }, t('force.label')),
        h('button', {
          key: 'off',
          type: 'button',
          className: 'dsh-aipilot-mode-btn',
          'aria-pressed': !state.active || state.mode === null,
          disabled: locked || state.activeTaskId !== null,
          onClick: () => setMode(null),
        }, t('mode.off'))))
    }

    /**
     * All AI Pilot requests: local request_log plus the shared server history.
     * Read-only; the server is optional.
     */
    function AipilotHistory({ t, sessionId }) {
      const [state, setState] = React.useState({ loading: true, error: null, items: [], deviceId: '' })
      const [expanded, setExpanded] = React.useState('')
      const alive = React.useRef(true)
      React.useEffect(() => {
        alive.current = true
        return () => { alive.current = false }
      }, [])
      const load = React.useCallback(() => {
        setState(previous => ({ ...previous, loading: true, error: null }))
        requestApi('history.list', { limit: 200 }).then((data) => {
          if (!alive.current) return
          setState({
            loading: false,
            error: null,
            items: Array.isArray(data.items) ? data.items : [],
            deviceId: typeof data.deviceId === 'string' ? data.deviceId : '',
          })
        }, (reason) => {
          if (!alive.current) return
          setState(previous => ({ ...previous, loading: false, error: reasonMessage(reason) }))
        })
      }, [])
      React.useEffect(() => { load() }, [load, sessionId])
      const time = (value) => {
        if (typeof value !== 'string' || value === '') return ''
        const date = new Date(value)
        return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
      }
      const pretty = (value) => {
        if (typeof value !== 'string' || value === '') return ''
        try { return JSON.stringify(JSON.parse(value), null, 2) } catch { return value }
      }
      return h('div', { className: 'dsh-aipilot-history-view' },
        h('div', { className: 'dsh-aipilot-history-head' },
          h('span', { className: 'dsh-aipilot-section-hint' }, t('history.device') + ': ' + (state.deviceId || '—')),
          h('button', {
            type: 'button',
            className: 'dsh-aipilot-btn',
            disabled: state.loading,
            onClick: load,
          }, t('history.refresh'))),
        state.loading ? h('div', { className: 'dsh-aipilot-loading', role: 'status' }, t('settings.loading')) : null,
        state.error === null
          ? null
          : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, t('settings.error') + ': ' + state.error),
        state.items.length === 0 && !state.loading
          ? h('p', { className: 'dsh-aipilot-empty' }, t('history.empty'))
          : h('ul', { className: 'dsh-aipilot-history-list' }, state.items.map((item) => {
              const isOpen = expanded === item.requestId
              return h('li', {
                key: item.requestId,
                className: 'dsh-aipilot-history-item',
                'data-status': item.status,
                'data-expanded': String(isOpen),
              },
              h('button', {
                type: 'button',
                className: 'dsh-aipilot-history-item-head',
                'aria-expanded': isOpen,
                onClick: () => setExpanded(previous => previous === item.requestId ? '' : item.requestId),
              },
              h('span', { className: 'dsh-aipilot-history-source', 'data-source': item.source }, item.source === 'remote' ? t('history.remote') : t('history.local')),
              h('span', { className: 'dsh-aipilot-history-device', title: item.deviceId }, String(item.deviceId ?? '').slice(0, 12) || '—'),
              h('span', { className: 'dsh-aipilot-history-time' }, time(item.updatedAt || item.createdAt)),
              h('span', { className: 'dsh-aipilot-history-chevron', 'aria-hidden': true }, isOpen ? '▴' : '▾')),
              h('div', { className: 'dsh-aipilot-history-item-title' }, item.kind + ' · ' + (item.mode || '—') + ' · ' + (item.status || '—')),
              item.summary === '' ? null : h('p', { className: 'dsh-aipilot-history-summary' }, item.summary),
              h('div', { className: 'dsh-aipilot-history-meta' },
                h('code', { title: item.requestId }, item.requestId.slice(0, 18)),
                h('span', null, item.taskId || '—'),
                h('span', null, item.language || '—')),
              isOpen ? h('div', { className: 'dsh-aipilot-history-detail' },
                h('div', { className: 'dsh-aipilot-history-detail-head' },
                  h('span', null, t('history.fullDetail')),
                  h('span', null, '#' + item.id + ' · ' + (item.promptId ?? '—') + '/' + (item.promptRevisionId ?? '—'))),
                item.error === '' ? null : h('div', { className: 'dsh-aipilot-history-error' }, item.error),
                h('dl', { className: 'dsh-aipilot-history-facts' },
                  h('dt', null, 'request'), h('dd', null, item.requestId),
                  h('dt', null, 'session'), h('dd', null, item.sessionId || '—'),
                  h('dt', null, 'task'), h('dd', null, item.taskId || '—'),
                  h('dt', null, 'created'), h('dd', null, time(item.createdAt)),
                  h('dt', null, 'updated'), h('dd', null, time(item.updatedAt))),
                item.detail === '' ? null : h('pre', { className: 'dsh-aipilot-history-detail-pre' }, pretty(item.detail))) : null)
            }))
      )
    }

    /**
     * Settings view: prompt steps per mode, final result, memory compression,
     * and the active task's result and memory. Every server call goes through
     * the host `/aipilot/api`; a failure is shown inline instead of crashing.
     */
    function AipilotSettings(props) {
      const { t, sessionId, activeTask, settingsMode, onSettingsModeChange, config, configLoading, configError, reloadConfig, runCommand } = props
      const activeTaskId = activeTask === undefined ? null : activeTask.id
      const resultCriteria = config === null ? [] : config.finalResult.criteria
      const [busy, setBusy] = React.useState(null)
      const [error, setError] = React.useState(null)
      const [notice, setNotice] = React.useState(null)
      const [promptDrafts, setPromptDrafts] = React.useState({})
      const [finalDraft, setFinalDraft] = React.useState(null)
      const [notesDraft, setNotesDraft] = React.useState(null)
      const [memoryDraft, setMemoryDraft] = React.useState(null)
      const [addDraft, setAddDraft] = React.useState({ title: '', body: '' })
      const [resultState, setResultState] = React.useState({ loading: false, error: null, result: null })
      const [resultDraft, setResultDraft] = React.useState(resultDraftFrom(null))
      const [resultReload, setResultReload] = React.useState(0)
      const [taskMemoryState, setTaskMemoryState] = React.useState({ loading: false, error: null, data: null })
      const [taskMemoryDraft, setTaskMemoryDraft] = React.useState({ plan: '', memory: '' })
      const [taskMemoryReload, setTaskMemoryReload] = React.useState(0)
      const [historyState, setHistoryState] = React.useState({ id: null, loading: false, error: null, rows: [] })
      const [stepDraft, setStepDraft] = React.useState({ kind: 'instruction', stage: 'any', title: '', body: '' })
      const [updateState, setUpdateState] = React.useState({ checking: false, applying: false, info: null, error: null, notice: null })
      const [textsDraft, setTextsDraft] = React.useState({})
      const [languageMode, setLanguageMode] = React.useState('ru')
      const [languageLabel, setLanguageLabel] = React.useState('')
      const [twoFactorSetup, setTwoFactorSetup] = React.useState({ secret: '', uri: '', qr: '', notice: null })
      const [twoFactorCode, setTwoFactorCode] = React.useState('')
      const alive = React.useRef(true)
      const busyRef = React.useRef(null)

      React.useEffect(() => {
        alive.current = true
        return () => { alive.current = false }
      }, [])

      // Drafts mirror the canonical config load; edits are local until Save.
      React.useEffect(() => {
        const modes = config === null ? [] : config.modes
        const selected = modes.find(mode => mode.id === settingsMode)
        const rows = selected === undefined ? [] : selected.rows
        const next = {}
        for (const row of rows) {
          next[row.id] = { title: row.title, body: row.body, enabled: row.enabled }
        }
        setPromptDrafts(next)
      }, [config, settingsMode])

      React.useEffect(() => {
        if (config === null) return
        const next = {}
        for (const item of config.texts) next[item.key] = item.body
        setTextsDraft(next)
      }, [config])

      React.useEffect(() => {
        if (config === null) return
        setFinalDraft({
          enabled: config.finalResult.enabled,
          title: config.finalResult.title,
          instructions: config.finalResult.instructions,
          criteriaText: config.finalResult.criteria.join('\n'),
          requireFiles: config.finalResult.requireFiles,
          requireChecks: config.finalResult.requireChecks,
        })
      }, [config])

      React.useEffect(() => {
        if (config === null) return
        setLanguageMode(config.language.mode)
        setLanguageLabel(config.language.label ?? '')
        setNotesDraft({ ...config.notes })
      }, [config])

      React.useEffect(() => {
        if (config === null) return
        setMemoryDraft({
          enabled: config.memory.enabled,
          maxChars: config.memory.maxChars > 0 ? String(config.memory.maxChars) : '',
          maxPromptTokens: String(config.memory.maxPromptTokens),
          chunkLimit: String(config.memory.chunkLimit),
        })
      }, [config])

      React.useEffect(() => {
        if (activeTaskId === null) {
          setResultState({ loading: false, error: null, result: null })
          setResultDraft(resultDraftFrom(null))
          return undefined
        }
        let cancelled = false
        setResultState(previous => ({ ...previous, loading: true, error: null }))
        requestApi('task.result.get', { sessionId, taskId: activeTaskId }).then((data) => {
          if (cancelled || !alive.current) return
          const result = normalizeTaskResult(data.result)
          setResultState({ loading: false, error: null, result })
          setResultDraft(resultDraftFrom(result))
        }, (reason) => {
          if (cancelled || !alive.current) return
          setResultState({ loading: false, error: reasonMessage(reason), result: null })
        })
        return () => { cancelled = true }
      }, [activeTaskId, sessionId, resultReload])

      React.useEffect(() => {
        if (activeTaskId === null) {
          setTaskMemoryState({ loading: false, error: null, data: null })
          setTaskMemoryDraft({ plan: '', memory: '' })
          return undefined
        }
        let cancelled = false
        setTaskMemoryState(previous => ({ ...previous, loading: true, error: null }))
        requestApi('task.memory.get', { sessionId, taskId: activeTaskId }).then((data) => {
          if (cancelled || !alive.current) return
          const memoryData = normalizeTaskMemory(data)
          setTaskMemoryState({ loading: false, error: null, data: memoryData })
          setTaskMemoryDraft({ plan: memoryData.plan, memory: memoryData.memory })
        }, (reason) => {
          if (cancelled || !alive.current) return
          setTaskMemoryState({ loading: false, error: reasonMessage(reason), data: null })
        })
        return () => { cancelled = true }
      }, [activeTaskId, sessionId, taskMemoryReload])

      const run = (label, work) => {
        if (busyRef.current !== null) return
        busyRef.current = label
        setBusy(label)
        setError(null)
        setNotice(null)
        Promise.resolve().then(work).then(() => undefined, (reason) => {
          if (!alive.current) return
          setError(reasonMessage(reason))
        }).finally(() => {
          busyRef.current = null
          if (alive.current) setBusy(null)
        })
      }

      const reload = () => reloadConfig()

      const draftFor = (row) => {
        const draft = promptDrafts[row.id]
        return draft === undefined ? { title: row.title, body: row.body, enabled: row.enabled } : draft
      }

      const patchDraft = (row, patch) => {
        setPromptDrafts((previous) => {
          const current = previous[row.id] === undefined
            ? { title: row.title, body: row.body, enabled: row.enabled }
            : previous[row.id]
          return { ...previous, [row.id]: { ...current, ...patch } }
        })
      }

      const savePrompt = (row) => {
        const draft = draftFor(row)
        run('prompt.save', async () => {
          await requestApi('prompts.update', { id: row.id, title: draft.title, body: draft.body, enabled: draft.enabled })
          await reload()
          if (alive.current) setNotice(t('settings.saved'))
        })
      }

      const saveText = (key) => run('texts.save', async () => {
        await requestApi('texts.save', { key, body: textsDraft[key] ?? '' })
        await reload()
        if (alive.current) setNotice(t('settings.saved'))
      })

      const movePrompt = (row, direction) => run('prompt.move', async () => {
        await requestApi('prompts.move', { id: row.id, direction })
        await reload()
      })

      const deletePrompt = (row) => run('prompt.remove', async () => {
        await requestApi('prompts.remove', { id: row.id })
        await reload()
        if (alive.current) setNotice(t('settings.saved'))
      })

      const addPrompt = () => {
        const title = addDraft.title.trim()
        if (title === '') {
          setError(t('settings.addRequired'))
          return
        }
        const body = addDraft.body
        run('prompt.add', async () => {
          await requestApi('prompts.add', { mode: settingsMode, title, body })
          if (alive.current) setAddDraft({ title: '', body: '' })
          await reload()
          if (alive.current) setNotice(t('settings.saved'))
        })
      }

      const addStep = () => {
        const title = stepDraft.title.trim()
        if (title === '') {
          setError(t('settings.addRequired'))
          return
        }
        run('workflow.add', async () => {
          await requestApi('workflow.add', {
            mode: settingsMode,
            kind: stepDraft.kind,
            stage: stepDraft.stage,
            title,
            body: stepDraft.body,
          })
          if (alive.current) setStepDraft({ kind: 'instruction', stage: 'any', title: '', body: '' })
          await reload()
          if (alive.current) setNotice(t('settings.saved'))
        })
      }

      const removeStep = (step) => run('workflow.remove', async () => {
        await requestApi('workflow.remove', { id: step.id })
        await reload()
      })

      const moveStep = (step, direction) => run('workflow.move', async () => {
        await requestApi('workflow.move', { id: step.id, direction })
        await reload()
      })

      const openHistory = (row) => {
        setHistoryState({ id: row.id, loading: true, error: null, rows: [] })
        requestApi('prompts.history', { id: row.id }).then((data) => {
          if (!alive.current) return
          setHistoryState({
            id: row.id,
            loading: false,
            error: null,
            rows: Array.isArray(data.revisions) ? data.revisions : [],
          })
        }, (reason) => {
          if (!alive.current) return
          setHistoryState({ id: row.id, loading: false, error: reasonMessage(reason), rows: [] })
        })
      }

      const restoreHistory = (row, revisionId) => run('prompt.restore', async () => {
        await requestApi('prompts.restore', { id: row.id, revisionId })
        await reload()
        openHistory(row)
        if (alive.current) setNotice(t('settings.saved'))
      })

      const saveFinal = () => {
        if (finalDraft === null) return
        run('final.save', async () => {
          await requestApi('final.save', {
            finalResult: {
              enabled: finalDraft.enabled,
              title: finalDraft.title,
              instructions: finalDraft.instructions,
              criteria: splitLines(finalDraft.criteriaText),
              requireFiles: finalDraft.requireFiles,
              requireChecks: finalDraft.requireChecks,
            },
          })
          await reload()
          if (alive.current) setNotice(t('settings.saved'))
        })
      }

      const saveLanguage = (mode, label = languageLabel) => {
        setLanguageMode(mode)
        setLanguageLabel(label)
        run('language.save', async () => {
          await requestApi('language.save', { mode, label })
          await reload()
          if (alive.current) setNotice(t('settings.saved'))
        })
      }

      const saveNotes = () => {
        if (notesDraft === null) return
        run('notes.save', async () => {
          await requestApi('notes.save', notesDraft)
          await reload()
          if (alive.current) setNotice(t('settings.saved'))
        })
      }

      const setup2fa = () => run('2fa-setup', async () => {        const data = await requestApi('web.twoFactor.setup', {})
        if (!alive.current) return
        setTwoFactorSetup({ secret: data.secret ?? '', uri: data.otpauth ?? '', qr: data.qrSvg ?? '', notice: null })
        setTwoFactorCode('')
        await reloadConfig()
      })
      const enable2fa = () => run('2fa-enable', async () => {
        await requestApi('web.twoFactor.enable', { code: twoFactorCode.trim() })
        if (!alive.current) return
        setTwoFactorSetup({ secret: '', uri: '', qr: '', notice: null })
        setTwoFactorCode('')
        await reloadConfig()
        if (alive.current) setNotice(t('settings.saved'))
      })
      const disable2fa = () => run('2fa-disable', async () => {
        await requestApi('web.twoFactor.disable', {})
        if (!alive.current) return
        setTwoFactorSetup({ secret: '', uri: '', qr: '', notice: null })
        setTwoFactorCode('')
        await reloadConfig()
        if (alive.current) setNotice(t('settings.saved'))
      })

      const saveMemory = () => {
        if (memoryDraft === null) return
        const maxChars = Number.parseInt(memoryDraft.maxChars, 10)
        const maxPromptTokens = Number.parseInt(memoryDraft.maxPromptTokens, 10)
        const chunkLimit = Number.parseInt(memoryDraft.chunkLimit, 10)
        if (!Number.isFinite(maxChars) || maxChars <= 0
          || !Number.isFinite(maxPromptTokens) || maxPromptTokens <= 0
          || !Number.isFinite(chunkLimit) || chunkLimit <= 0) {
          setError(t('settings.memory.invalid'))
          return
        }
        run('memory.save', async () => {
          await requestApi('memory.saveSettings', {
            memory: { enabled: memoryDraft.enabled, maxChars, maxPromptTokens, chunkLimit },
          })
          await reload()
          if (alive.current) setNotice(t('settings.saved'))
        })
      }

      const saveResult = () => {
        if (activeTaskId === null) return
        run('result.save', async () => {
          const data = await requestApi('task.result.save', {
            sessionId,
            taskId: activeTaskId,
            summary: resultDraft.summary,
            files: splitLines(resultDraft.filesText),
            checks: splitLines(resultDraft.checksText),
            criteria: resultDraft.criteria,
            notes: resultDraft.notes,
          })
          if (!alive.current) return
          const result = normalizeTaskResult(data.result)
          setResultState({ loading: false, error: null, result })
          setResultDraft(resultDraftFrom(result))
          setNotice(t('settings.saved'))
        })
      }

      const validateResult = () => {
        if (activeTaskId === null) return
        run('result.validate', async () => {
          const data = await requestApi('task.result.validate', { sessionId, taskId: activeTaskId })
          if (!alive.current) return
          const result = normalizeTaskResult(data.result)
          setResultState(previous => ({ ...previous, result }))
          setResultDraft(resultDraftFrom(result))
          setNotice(t('settings.result.validated'))
        })
      }

      const saveTaskMemory = () => {
        if (activeTaskId === null) return
        run('taskMemory.save', async () => {
          await requestApi('task.memory.save', {
            sessionId,
            taskId: activeTaskId,
            plan: taskMemoryDraft.plan,
            memory: taskMemoryDraft.memory,
          })
          if (!alive.current) return
          setNotice(t('settings.saved'))
          setTaskMemoryReload(value => value + 1)
        })
      }

      const retry = () => {
        reload()
        setResultReload(value => value + 1)
        setTaskMemoryReload(value => value + 1)
      }

      const disabled = busy !== null

      const smallBtn = (key, label, onClick, options) => {
        const opts = options === undefined ? {} : options
        return h('button', {
          key,
          type: 'button',
          className: 'dsh-aipilot-btn',
          'data-kind': opts.kind,
          disabled: disabled || opts.disabled === true,
          title: opts.title,
          'aria-label': opts.ariaLabel,
          onClick,
        }, label)
      }

      const field = (key, label, control) => h('label', { key, className: 'dsh-aipilot-field' },
        h('span', { className: 'dsh-aipilot-label' }, label),
        control)

      const check = (key, label, checked, onChange) => h('label', { key, className: 'dsh-aipilot-check' },
        h('input', {
          type: 'checkbox',
          checked,
          disabled,
          onChange: event => onChange(event.target.checked),
        }),
        h('span', null, label))

      const sectionHead = (title, hint) => h('div', { className: 'dsh-aipilot-section-head' },
        h('h3', { className: 'dsh-aipilot-section-title' }, title),
        hint === '' ? null : h('span', { className: 'dsh-aipilot-section-hint' }, hint))

      const modeLabel = (mode) => t(mode.key)

      const textLabel = (key) => {
        if (key === 'base') return t('settings.texts.base')
        const stage = key.replace(/^stage:/, '')
        const labels = {
          none: 'settings.texts.stageNone',
          planning: 'settings.texts.stagePlanning',
          review: 'settings.texts.stageReview',
          'awaiting-approval': 'settings.texts.stageAwaiting',
          executing: 'settings.texts.stageExecuting',
          done: 'settings.texts.stageDone',
        }
        return t(labels[stage] ?? 'settings.texts.stage')
      }

      const loadingText = h('div', { className: 'dsh-aipilot-loading', role: 'status' }, t('settings.loading'))

      const renderPromptRow = (row, index, count) => {
        const draft = draftFor(row)
        return h('div', { key: row.id, className: 'dsh-aipilot-prompt-row' },
          h('div', { className: 'dsh-aipilot-prompt-head' },
            h('span', { className: 'dsh-aipilot-prompt-order' }, String(index + 1)),
            check('enabled', t('settings.enabled'), draft.enabled, value => patchDraft(row, { enabled: value })),
            h('span', { className: 'dsh-aipilot-row-actions' },
              smallBtn('history', t('settings.history'), () => openHistory(row), { title: t('settings.history'), ariaLabel: t('settings.history') }),
              smallBtn('save', t('settings.save'), () => savePrompt(row)),
              smallBtn('up', '↑', () => movePrompt(row, 'up'), { disabled: index === 0, title: t('settings.up'), ariaLabel: t('settings.up') }),
              smallBtn('down', '↓', () => movePrompt(row, 'down'), { disabled: index === count - 1, title: t('settings.down'), ariaLabel: t('settings.down') }),
              smallBtn('remove', '✕', () => deletePrompt(row), { kind: 'danger', title: t('settings.remove'), ariaLabel: t('settings.remove') }))),
          h('input', {
            className: 'dsh-aipilot-input',
            type: 'text',
            value: draft.title,
            placeholder: t('settings.prompt.title'),
            'aria-label': t('settings.prompt.title'),
            disabled,
            onChange: event => patchDraft(row, { title: event.target.value }),
          }),
          h('textarea', {
            className: 'dsh-aipilot-textarea dsh-aipilot-instruction-editor',
            rows: 16,
            value: draft.body,
            placeholder: t('settings.prompt.body'),
            'aria-label': t('settings.prompt.body'),
            disabled,
            onChange: event => patchDraft(row, { body: event.target.value }),
          }))
      }

      const textsSection = config === null ? null : h('section', { key: 'texts', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.texts'), t('settings.texts.hint')),
        config.texts.length === 0
          ? h('p', { className: 'dsh-aipilot-empty' }, t('settings.texts.empty'))
          : h('div', { className: 'dsh-aipilot-prompt-list' }, config.texts.map(item => h('div', { key: item.key, className: 'dsh-aipilot-prompt-row' },
              h('div', { className: 'dsh-aipilot-prompt-head' },
                h('span', { className: 'dsh-aipilot-prompt-order' }, textLabel(item.key)),
                h('span', { className: 'dsh-aipilot-row-actions' },
                  smallBtn('save-' + item.key, t('settings.save'), () => saveText(item.key)))),
              h('textarea', {
                className: 'dsh-aipilot-textarea dsh-aipilot-texts-editor',
                rows: 12,
                value: textsDraft[item.key] ?? item.body,
                'aria-label': textLabel(item.key),
                disabled,
                onChange: event => setTextsDraft(previous => ({ ...previous, [item.key]: event.target.value })),
              })))))

      const selectedModeConfig = config === null ? undefined : config.modes.find(mode => mode.id === settingsMode)
      const selectedRows = selectedModeConfig === undefined ? [] : selectedModeConfig.rows

      const modeSection = config === null ? null : h('section', { key: 'prompts', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.prompts'), t('settings.prompts.hint')),
        h('div', { className: 'dsh-aipilot-settings-modes', role: 'group', 'aria-label': t('settings.mode') },
          MODES.map(mode => h('button', {
            key: mode.id,
            type: 'button',
            className: 'dsh-aipilot-mode-btn',
            'aria-pressed': settingsMode === mode.id,
            disabled,
            onClick: () => onSettingsModeChange(mode.id),
          }, modeLabel(mode)))),
        selectedRows.length === 0
          ? h('p', { className: 'dsh-aipilot-empty' }, t('settings.emptyPrompts'))
          : h('div', { className: 'dsh-aipilot-prompt-list' }, selectedRows.map((row, index) => renderPromptRow(row, index, selectedRows.length))),
        historyState.id === null ? null : h('div', { className: 'dsh-aipilot-history' },
          h('div', { className: 'dsh-aipilot-row-actions' },
            h('span', { className: 'dsh-aipilot-label' }, t('settings.history') + ' #' + historyState.id),
            smallBtn('closeHistory', '✕', () => setHistoryState({ id: null, loading: false, error: null, rows: [] }))),
          historyState.loading ? loadingText : null,
          historyState.error === null
            ? null
            : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, historyState.error),
          historyState.rows.length === 0 && !historyState.loading
            ? h('p', { className: 'dsh-aipilot-empty' }, t('settings.history.empty'))
            : historyState.rows.map(revision => h('div', { key: revision.id, className: 'dsh-aipilot-history-row' },
              h('span', { className: 'dsh-aipilot-prompt-order' }, 'r' + revision.revision),
              h('span', { className: 'dsh-aipilot-label' }, revision.title + ' · ' + revision.status),
              smallBtn('restore', t('settings.history.restore'), () => restoreHistory(
                selectedRows.find(row => row.id === historyState.id) ?? { id: historyState.id },
                revision.id,
              ))))),
        h('div', { className: 'dsh-aipilot-add-step' },
          h('input', {
            className: 'dsh-aipilot-input',
            type: 'text',
            value: addDraft.title,
            placeholder: t('settings.addTitle'),
            'aria-label': t('settings.addTitle'),
            disabled,
            onChange: event => setAddDraft(previous => ({ ...previous, title: event.target.value })),
          }),
          h('textarea', {
            className: 'dsh-aipilot-textarea',
            rows: 2,
            value: addDraft.body,
            placeholder: t('settings.addBody'),
            'aria-label': t('settings.addBody'),
            disabled,
            onChange: event => setAddDraft(previous => ({ ...previous, body: event.target.value })),
          }),
          h('div', { className: 'dsh-aipilot-row-actions' },
            smallBtn('add', t('settings.add'), addPrompt))))

      const languageSection = config === null ? null : h('section', { key: 'language', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.language'), t('settings.language.hint')),
        field('language', t('language.label'), h('select', {
          className: 'dsh-aipilot-input',
          value: languageMode,
          disabled,
          onChange: event => {
            const nextMode = event.target.value
            if (nextMode === 'custom') setLanguageMode('custom')
            else saveLanguage(nextMode)
          },
        },
        h('option', { value: 'ru' }, t('language.ru')),
        h('option', { value: 'en' }, t('language.en')),
        h('option', { value: 'auto' }, t('language.auto')),
        h('option', { value: 'custom' }, t('language.custom')))),
        languageMode === 'custom' ? field('language-custom', t('settings.language.customLabel'), h('input', {
          className: 'dsh-aipilot-input',
          type: 'text',
          maxLength: 150,
          value: languageLabel,
          placeholder: t('settings.language.customPlaceholder'),
          'aria-label': t('settings.language.customLabel'),
          disabled,
          onChange: event => setLanguageLabel(event.target.value.replace(/[\r\n]+/g, ' ').slice(0, 150)),
          onBlur: () => { if (languageLabel.trim() !== '') saveLanguage('custom', languageLabel) },
          onKeyDown: event => {
            if (event.key === 'Enter') {
              event.preventDefault()
              if (languageLabel.trim() !== '') saveLanguage('custom', languageLabel)
            }
          },
        })) : null,
        languageMode === 'custom' ? h('p', { className: 'dsh-aipilot-empty' }, t('settings.language.customHint')) : null,
        languageMode !== 'ru' && languageMode !== 'auto' && (languageMode === 'en' || languageLabel.trim() !== '') ? h('div', { className: 'dsh-aipilot-row-actions' },
          smallBtn('translate', t('settings.language.translate'), () => {
            const target = languageMode === 'en' ? 'English' : languageLabel.trim()
            run('translation.start', async () => {
              const failure = await runCommand(`/aipilot translate ${target}`)
              if (failure !== '') throw new Error(failure)
              if (alive.current) setNotice(t('settings.saved'))
            })
          }, { disabled }),
          smallBtn('recraft', t('settings.language.recraft'), () => {
            const target = languageMode === 'en' ? 'English' : languageLabel.trim()
            run('translation.recraft', async () => {
              const failure = await runCommand(`/aipilot translate ${target} --recraft`)
              if (failure !== '') throw new Error(failure)
              if (alive.current) setNotice(t('settings.saved'))
            })
          }, { disabled })) : null,
        languageMode !== 'ru' && languageMode !== 'auto' ? h('p', { className: 'dsh-aipilot-empty' }, t('settings.language.translationHint')) : null)

      const notesSection = config === null || notesDraft === null ? null : h('section', { key: 'notes', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.notes'), t('settings.notes.hint')),
        h('div', { className: 'dsh-aipilot-checks' },
          check('notes-enabled', t('settings.notes.enabled'), notesDraft.enabled, value => setNotesDraft(previous => ({ ...previous, enabled: value })))),
        field('notes-server', t('settings.notes.server'), h('input', {
          className: 'dsh-aipilot-input',
          type: 'text',
          maxLength: 64,
          value: notesDraft.server,
          disabled,
          onChange: event => setNotesDraft(previous => ({ ...previous, server: event.target.value.slice(0, 64) })),
        })),
        field('notes-root', t('settings.notes.root'), h('input', {
          className: 'dsh-aipilot-input',
          type: 'text',
          maxLength: 200,
          value: notesDraft.root,
          disabled,
          onChange: event => setNotesDraft(previous => ({ ...previous, root: event.target.value.slice(0, 200) })),
        })),
        h('div', { className: 'dsh-aipilot-row-actions' }, smallBtn('notes-save', t('settings.notes.save'), saveNotes)))

      const finalSection = finalDraft === null ? null : h('section', { key: 'final', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.final'), t('settings.final.hint')),
        h('div', { className: 'dsh-aipilot-checks' },
          check('enabled', t('settings.enabled'), finalDraft.enabled, value => setFinalDraft(previous => ({ ...previous, enabled: value }))),
          check('requireFiles', t('settings.final.requireFiles'), finalDraft.requireFiles, value => setFinalDraft(previous => ({ ...previous, requireFiles: value }))),
          check('requireChecks', t('settings.final.requireChecks'), finalDraft.requireChecks, value => setFinalDraft(previous => ({ ...previous, requireChecks: value })))),
        field('title', t('settings.final.title'), h('input', {
          className: 'dsh-aipilot-input',
          type: 'text',
          value: finalDraft.title,
          disabled,
          onChange: event => setFinalDraft(previous => ({ ...previous, title: event.target.value })),
        })),
        field('instructions', t('settings.final.instructions'), h('textarea', {
          className: 'dsh-aipilot-textarea',
          rows: 3,
          value: finalDraft.instructions,
          disabled,
          onChange: event => setFinalDraft(previous => ({ ...previous, instructions: event.target.value })),
        })),
        field('criteria', t('settings.final.criteria'), h('textarea', {
          className: 'dsh-aipilot-textarea',
          rows: 3,
          value: finalDraft.criteriaText,
          disabled,
          onChange: event => setFinalDraft(previous => ({ ...previous, criteriaText: event.target.value })),
        })),
        h('div', { className: 'dsh-aipilot-row-actions' },
          smallBtn('saveFinal', t('settings.save'), saveFinal)))

      const memorySection = memoryDraft === null ? null : h('section', { key: 'memory', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.memory'), t('settings.memory.hint')),
        h('div', { className: 'dsh-aipilot-checks' },
          check('enabled', t('settings.enabled'), memoryDraft.enabled, value => setMemoryDraft(previous => ({ ...previous, enabled: value })))),
        field('maxChars', t('settings.memory.maxChars'), h('input', {
          className: 'dsh-aipilot-input',
          type: 'number',
          min: 1,
          value: memoryDraft.maxChars,
          disabled,
          onChange: event => setMemoryDraft(previous => ({ ...previous, maxChars: event.target.value })),
        })),
        field('maxPromptTokens', t('settings.memory.maxPromptTokens'), h('input', {
          className: 'dsh-aipilot-input',
          type: 'number',
          min: 1000,
          value: memoryDraft.maxPromptTokens,
          disabled,
          onChange: event => setMemoryDraft(previous => ({ ...previous, maxPromptTokens: event.target.value })),
        })),
        field('chunkLimit', t('settings.memory.chunkLimit'), h('input', {
          className: 'dsh-aipilot-input',
          type: 'number',
          min: 1,
          max: 8,
          value: memoryDraft.chunkLimit,
          disabled,
          onChange: event => setMemoryDraft(previous => ({ ...previous, chunkLimit: event.target.value })),
        })),
        h('div', { className: 'dsh-aipilot-row-actions' },
          smallBtn('saveMemory', t('settings.save'), saveMemory)))

      const resultSection = activeTaskId === null ? null : h('section', { key: 'result', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.result'), t('settings.result.hint')),
        resultState.loading ? loadingText : null,
        resultState.error === null
          ? null
          : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, t('settings.error') + ': ' + resultState.error),
        resultState.result === null
          ? h('p', { className: 'dsh-aipilot-empty' }, t('settings.result.noResult'))
          : h(React.Fragment, null,
            h('div', {
              className: 'dsh-aipilot-result-status',
              'data-status': resultState.result.status,
            }, t('settings.result.status') + ': ' + t(resultState.result.status === 'passed' ? 'settings.result.passed' : 'settings.result.failed')),
            resultState.result.errors.length === 0
              ? null
              : h('div', { className: 'dsh-aipilot-result-errors', role: 'alert' },
                h('span', { className: 'dsh-aipilot-label' }, t('settings.result.errors')),
                h('ul', null, resultState.result.errors.map((message, index) => h('li', { key: String(index) }, message))))),
        field('summary', t('settings.result.summary'), h('textarea', {
          className: 'dsh-aipilot-textarea',
          rows: 2,
          value: resultDraft.summary,
          disabled,
          onChange: event => setResultDraft(previous => ({ ...previous, summary: event.target.value })),
        })),
        field('files', t('settings.result.files'), h('textarea', {
          className: 'dsh-aipilot-textarea',
          rows: 2,
          value: resultDraft.filesText,
          disabled,
          onChange: event => setResultDraft(previous => ({ ...previous, filesText: event.target.value })),
        })),
        field('checks', t('settings.result.checks'), h('textarea', {
          className: 'dsh-aipilot-textarea',
          rows: 2,
          value: resultDraft.checksText,
          disabled,
          onChange: event => setResultDraft(previous => ({ ...previous, checksText: event.target.value })),
        })),
        field('notes', t('settings.result.notes'), h('textarea', {
          className: 'dsh-aipilot-textarea',
          rows: 2,
          value: resultDraft.notes,
          disabled,
          onChange: event => setResultDraft(previous => ({ ...previous, notes: event.target.value })),
        })),
        resultCriteria.length === 0 ? null : field('resultCriteria', t('settings.result.criteria'), h('div', { className: 'dsh-aipilot-checks' },
          resultCriteria.map((criterion, index) => check(
            'criterion-' + String(index),
            criterion,
            resultDraft.criteria.includes(criterion),
            value => setResultDraft(previous => ({
              ...previous,
              criteria: value
                ? [...previous.criteria, criterion]
                : previous.criteria.filter(item => item !== criterion),
            })),
          )))),
        h('div', { className: 'dsh-aipilot-row-actions' },
          smallBtn('saveResult', t('settings.save'), saveResult),
          smallBtn('validateResult', t('settings.result.validate'), validateResult)))

      const taskMemorySection = activeTaskId === null ? null : h('section', { key: 'taskMemory', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.taskMemory'), t('settings.taskMemory.hint')),
        taskMemoryState.loading ? loadingText : null,
        taskMemoryState.error === null
          ? null
          : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, t('settings.error') + ': ' + taskMemoryState.error),
        taskMemoryState.data === null
          ? null
          : h(React.Fragment, null,
            h('div', { className: 'dsh-aipilot-stats' }, t('settings.taskMemory.stats', {
              planChars: String(taskMemoryState.data.stats.planChars),
              memoryChars: String(taskMemoryState.data.stats.memoryChars),
              compressedChars: String(taskMemoryState.data.stats.compressedChars),
            })),
            h('div', { className: 'dsh-aipilot-preview-wrap' },
              h('span', { className: 'dsh-aipilot-label' }, t('settings.taskMemory.compressed')),
              taskMemoryState.data.compressed === ''
                ? h('p', { className: 'dsh-aipilot-empty' }, t('settings.taskMemory.empty'))
                : h('pre', { className: 'dsh-aipilot-preview' }, taskMemoryState.data.compressed))),
        field('plan', t('settings.taskMemory.plan'), h('textarea', {
          className: 'dsh-aipilot-textarea',
          rows: 3,
          value: taskMemoryDraft.plan,
          disabled,
          onChange: event => setTaskMemoryDraft(previous => ({ ...previous, plan: event.target.value })),
        })),
        field('memory', t('settings.taskMemory.memory'), h('textarea', {
          className: 'dsh-aipilot-textarea',
          rows: 3,
          value: taskMemoryDraft.memory,
          disabled,
          onChange: event => setTaskMemoryDraft(previous => ({ ...previous, memory: event.target.value })),
        })),
        h('div', { className: 'dsh-aipilot-row-actions' },
          smallBtn('saveTaskMemory', t('settings.save'), saveTaskMemory)))

      const dbPathLine = config === null || config.dbPath === '' ? null : h('div', { className: 'dsh-aipilot-dbpath' },
        h('span', { className: 'dsh-aipilot-label' }, t('settings.dbPath')),
        h('code', { title: config.dbPath }, config.dbPath))

      const selectedWorkflow = config === null
        ? undefined
        : config.workflow.find(group => group.id === settingsMode)
      const workflowSection = config === null ? null : h('section', { key: 'workflow', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.workflow'), t('settings.workflow.hint')),
        selectedWorkflow === undefined || selectedWorkflow.rows.length === 0
          ? h('p', { className: 'dsh-aipilot-empty' }, t('settings.workflow.empty'))
          : h('div', { className: 'dsh-aipilot-workflow-list' },
            selectedWorkflow.rows.map((step, index) => h('div', { key: step.id, className: 'dsh-aipilot-workflow-row' },
              h('span', { className: 'dsh-aipilot-prompt-order' }, String(step.position + 1)),
              h('span', { className: 'dsh-aipilot-label' }, workflowStepTitle(step.title, t)),
              h('code', null, step.kind + ' / ' + step.stage),
              h('span', { className: 'dsh-aipilot-row-actions' },
                smallBtn('up', '↑', () => moveStep(step, 'up'), { disabled: index === 0, title: t('settings.up'), ariaLabel: t('settings.up') }),
                smallBtn('down', '↓', () => moveStep(step, 'down'), { disabled: index === selectedWorkflow.rows.length - 1, title: t('settings.down'), ariaLabel: t('settings.down') }),
                smallBtn('remove', '✕', () => removeStep(step), { kind: 'danger', title: t('settings.remove'), ariaLabel: t('settings.remove') }))))),
        h('div', { className: 'dsh-aipilot-add-step' },
          h('div', { className: 'dsh-aipilot-step-selects' },
            h('select', {
              className: 'dsh-aipilot-input',
              value: stepDraft.kind,
              'aria-label': t('settings.workflow.kind'),
              disabled,
              onChange: event => setStepDraft(previous => ({ ...previous, kind: event.target.value })),
            }, WORKFLOW_KINDS.map(kind => h('option', { key: kind, value: kind }, kind))),
            h('select', {
              className: 'dsh-aipilot-input',
              value: stepDraft.stage,
              'aria-label': t('settings.workflow.stage'),
              disabled,
              onChange: event => setStepDraft(previous => ({ ...previous, stage: event.target.value })),
            }, WORKFLOW_STAGES.map(stage => h('option', { key: stage, value: stage }, stage)))),
          h('input', {
            className: 'dsh-aipilot-input',
            type: 'text',
            value: stepDraft.title,
            placeholder: t('settings.workflow.title'),
            'aria-label': t('settings.workflow.title'),
            disabled,
            onChange: event => setStepDraft(previous => ({ ...previous, title: event.target.value })),
          }),
          h('textarea', {
            className: 'dsh-aipilot-textarea',
            rows: 2,
            value: stepDraft.body,
            placeholder: t('settings.workflow.body'),
            'aria-label': t('settings.workflow.body'),
            disabled,
            onChange: event => setStepDraft(previous => ({ ...previous, body: event.target.value })),
          }),
          h('div', { className: 'dsh-aipilot-row-actions' },
            smallBtn('addStep', t('settings.workflow.add'), addStep))))

      const projectSection = config === null ? null : h('section', { key: 'project', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.project'), t('settings.project.hint')),
        config.project.exists !== true
          ? h('p', { className: 'dsh-aipilot-empty' }, t('settings.project.none'))
          : h(React.Fragment, null,
            h('div', { className: 'dsh-aipilot-dbpath' },
              h('span', { className: 'dsh-aipilot-label' }, t('settings.project.path')),
              h('code', { title: config.project.path }, config.project.path)),
            h('div', { className: 'dsh-aipilot-stats' }, t('settings.project.chunks', {
              chunks: String(config.project.chunks),
              tokens: String(config.project.tokens),
            }))))

      const webInfo = config?.web ?? null
      const webUrls = Array.isArray(webInfo?.urls) ? webInfo.urls : []
      const webSection = config === null || window.__AIPILOT_WEB__ === true ? null : h('section', { key: 'web', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.web'), t('settings.web.hint')),
        h('div', {
          className: 'dsh-aipilot-web-status',
          'data-running': webInfo?.running === true ? 'true' : 'false',
        },
          h('strong', null, webInfo?.running === true ? t('web.running') : t('web.stopped')),
          webInfo?.hasPassword === false ? h('span', null, t('web.needPassword')) : null,
          webInfo?.error === undefined || webInfo.error === '' ? null : h('span', { className: 'dsh-aipilot-error' }, webInfo.error)),
        h('div', { className: 'dsh-aipilot-web-url' },
          webUrls.length === 0
            ? h('span', { className: 'dsh-aipilot-label' }, t('web.noUrl'))
            : webUrls.map(url => h('a', { key: url, href: url, target: '_blank', rel: 'noreferrer' }, url))),
        h('div', { className: 'dsh-aipilot-row-actions' },
          smallBtn('web-refresh', t('web.refresh'), () => reloadConfig(), { disabled }),
          smallBtn('web-open', t('settings.web.open'), () => window.dispatchEvent(new CustomEvent('aipilot:web-open')))),
        h('div', { className: 'dsh-aipilot-web-url' },
          h('strong', null, t('web.2fa') + ': ' + (webInfo?.twoFactorEnabled === true ? t('web.2fa.enabled') : t('web.2fa.disabled')))),
        h('p', { className: 'dsh-aipilot-empty' }, t('web.2fa.hint')),
        webInfo?.twoFactorEnabled === true
          ? h('div', { className: 'dsh-aipilot-row-actions' }, smallBtn('2fa-disable', t('web.2fa.disable'), disable2fa, { disabled }))
          : h('div', { className: 'dsh-aipilot-row-actions' }, smallBtn('2fa-setup', t('web.2fa.setup'), setup2fa, { disabled })),
        twoFactorSetup.secret === '' ? null : h('div', { className: 'dsh-aipilot-web-2fa' },
          h('p', { className: 'dsh-aipilot-empty' }, t('web.2fa.setupHint')),
          h('label', { className: 'dsh-aipilot-label' }, t('web.2fa.secret')),
          h('code', { className: 'dsh-aipilot-code', tabIndex: 0 }, twoFactorSetup.secret),
          twoFactorSetup.qr === ''
            ? null
            : h('div', { className: 'dsh-aipilot-qr-wrap' },
              h('label', { className: 'dsh-aipilot-label' }, t('web.2fa.qr')),
              h('img', {
                className: 'dsh-aipilot-qr',
                alt: t('web.2fa.qr'),
                src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(twoFactorSetup.qr)}`,
              })),
          field('2fa-code', t('web.2fa.code'), h('input', {
            className: 'dsh-aipilot-input',
            type: 'text',
            inputMode: 'numeric',
            maxLength: 6,
            value: twoFactorCode,
            disabled,
            placeholder: '000000',
            onChange: event => setTwoFactorCode(event.target.value.replace(/\D/g, '').slice(0, 6)),
          })),
          h('div', { className: 'dsh-aipilot-row-actions' },
            smallBtn('2fa-enable', t('web.2fa.enable'), enable2fa, { disabled: disabled || twoFactorCode.length !== 6 }))))

      const tokenSection = config === null ? null : h('section', { key: 'tokens', className: 'dsh-aipilot-section' },        sectionHead(t('settings.tokens'), t('settings.tokens.hint', {
          budget: String(config.memory.maxPromptTokens),
          prompts: String(config.tokenStats.promptCount ?? 0),
          revisions: String(config.tokenStats.revisions ?? 0),
        })))

      const checkForUpdates = () => {
        if (busyRef.current !== null) return
        busyRef.current = 'update-check'
        setBusy('update-check')
        setUpdateState(previous => ({ ...previous, checking: true, error: null, notice: null }))
        requestApi('update.check', {}).then((data) => {
          if (!alive.current) return
          setUpdateState({
            checking: false,
            applying: false,
            info: data,
            error: null,
            notice: data.updateAvailable ? t('settings.updates.available') : t('settings.updates.upToDate'),
          })
        }, (reason) => {
          if (!alive.current) return
          setUpdateState(previous => ({ ...previous, checking: false, error: reasonMessage(reason) }))
        }).finally(() => {
          busyRef.current = null
          if (alive.current) setBusy(null)
        })
      }

      const applyUpdate = () => {
        if (busyRef.current !== null) return
        busyRef.current = 'update-apply'
        setBusy('update-apply')
        setUpdateState(previous => ({ ...previous, applying: true, error: null, notice: null }))
        requestApi('update.apply', {}).then((data) => {
          if (!alive.current) return
          const notice = data.applied
            ? (data.updated
                ? t('settings.updates.applied', { from: data.from, to: data.to })
                : t('settings.updates.noChange'))
            : t('settings.updates.manual')
          setUpdateState({
            checking: false,
            applying: false,
            info: data.applied
              ? { ...data, current: data.to, latest: data.to, updateAvailable: false, git: data.git }
              : data,
            error: null,
            notice,
          })
        }, (reason) => {
          if (!alive.current) return
          setUpdateState(previous => ({ ...previous, applying: false, error: reasonMessage(reason) }))
        }).finally(() => {
          busyRef.current = null
          if (alive.current) setBusy(null)
        })
      }

      const updateSection = config === null ? null : h('section', { key: 'updates', className: 'dsh-aipilot-section' },
        sectionHead(t('settings.updates'), t('settings.updates.hint')),
        h('dl', { className: 'dsh-aipilot-history-facts' },
          h('dt', null, t('settings.updates.current')),
          h('dd', null, config.version === '' ? '—' : config.version),
          h('dt', null, t('settings.updates.latest')),
          h('dd', null, updateState.info?.latest === undefined || updateState.info.latest === '' ? '—' : updateState.info.latest),
          updateState.info?.repo === undefined
            ? null
            : h('dt', null, t('settings.updates.repo')),
          updateState.info?.repo === undefined ? null : h('dd', null, updateState.info.repo),
          updateState.info?.git === undefined
            ? null
            : h('dt', null, t('settings.updates.git')),
          updateState.info?.git === undefined
            ? null
            : h('dd', null, updateState.info.git.available
                ? updateState.info.git.branch + ' · ' + updateState.info.git.root
                : t('settings.updates.noGit'))),
        h('div', { className: 'dsh-aipilot-row-actions' },
          smallBtn('update-check', updateState.checking ? t('settings.updates.checking') : t('settings.updates.check'), checkForUpdates, {
            disabled: updateState.checking || updateState.applying,
          }),
          smallBtn('update-apply', updateState.applying ? t('settings.updates.applying') : t('settings.updates.apply'), applyUpdate, {
            kind: 'primary',
            disabled: updateState.checking || updateState.applying
              || updateState.info?.updateAvailable !== true
              || updateState.info?.git?.available !== true,
          })),
        updateState.info?.git?.available === false
          ? h('p', { className: 'dsh-aipilot-section-hint' }, t('settings.updates.noGit'))
          : null,
        updateState.info?.git?.dirty
          ? h('p', { className: 'dsh-aipilot-section-hint' }, t('settings.updates.dirty'))
          : null,
        updateState.info?.instructions === undefined
          ? null
          : h('pre', { className: 'dsh-aipilot-preview' }, updateState.info.instructions),
        updateState.error === null
          ? null
          : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, t('settings.updates.error') + ': ' + updateState.error),
        updateState.notice === null
          ? null
          : h('div', { className: 'dsh-aipilot-notice', role: 'status' }, updateState.notice))

      const errorLine = error === null ? null : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, t('settings.error') + ': ' + error)
      const noticeLine = notice === null ? null : h('div', { className: 'dsh-aipilot-notice', role: 'status', 'aria-live': 'polite' }, notice)

      let content
      if (config === null) {
        content = configError === null
          ? loadingText
          : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' },
            h('span', null, t('settings.error') + ': ' + configError),
            smallBtn('retry', t('settings.retry'), retry))
      } else {
        content = h(React.Fragment, null,
          configError === null
            ? null
            : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, t('settings.error') + ': ' + configError),
          h('div', { className: 'dsh-aipilot-settings' },
            modeSection,
            textsSection,
            languageSection,
            notesSection,
            workflowSection,
            updateSection,
            finalSection,
            memorySection,
            tokenSection,
            projectSection,
            webSection,
            resultSection,
            taskMemorySection,
            dbPathLine))
      }

      return h('div', {
        className: 'dsh-aipilot-settings',
        'aria-busy': busy !== null || configLoading || undefined,
        'data-settings-mode': settingsMode,
      },
      errorLine,
      noticeLine,
      content)
    }

    /** Left sidebar entry: opens the global AI Pilot history overlay. */
    function AipilotSidebarHistory({ wide, t }) {
      return h('button', {
        type: 'button',
        className: 'dsh-aipilot-sidebar-btn dsh-aipilot-sidebar-icon',
        title: t('history.title'),
        'aria-label': t('history.title'),
        onClick: () => window.dispatchEvent(new CustomEvent('aipilot:history-open')),
      },
      h(AipilotHistoryGlyph))
    }

    /** Shared frame-wide dialog used by history and settings. */
    function AipilotOverlayDialog({ title, icon, closeLabel, onClose, children, className }) {
      const closeRef = React.useRef(null)
      const onCloseRef = React.useRef(onClose)
      onCloseRef.current = onClose
      React.useEffect(() => {
        const frame = requestAnimationFrame(() => closeRef.current?.focus())
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          onCloseRef.current()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => {
          cancelAnimationFrame(frame)
          window.removeEventListener('keydown', onKeyDown)
        }
      }, [])
      return h('div', {
        className: 'dsh-aipilot-history-overlay',
        role: 'presentation',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) onClose()
        },
      },
      h('div', {
        className: 'dsh-aipilot-history-dialog' + (className === undefined ? '' : ' ' + className),
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': title,
      },
      h('div', { className: 'dsh-aipilot-history-dialog-head' },
        h('span', { className: 'dsh-aipilot-history-dialog-title' }, icon, title),
        h('button', {
          ref: closeRef,
          type: 'button',
          className: 'dsh-aipilot-icon-btn',
          title: closeLabel,
          'aria-label': closeLabel,
          onClick: onClose,
        }, '✕')),
      h('div', { className: 'dsh-aipilot-dialog-body' }, children)))
    }

    /** Root overlay: history of all local and shared AI Pilot requests. */
    function AipilotHistoryOverlay({ t }) {
      const [open, setOpen] = React.useState(false)
      const [tasks, setTasks] = React.useState([])
      React.useEffect(() => {
        const onOpen = () => {
          setOpen(true)
          window.dispatchEvent(new CustomEvent('aipilot:task-history-request'))
        }
        const onTasks = (event) => {
          const value = event?.detail?.tasks
          if (Array.isArray(value)) setTasks(value)
        }
        window.addEventListener('aipilot:history-open', onOpen)
        window.addEventListener('aipilot:task-history-data', onTasks)
        return () => {
          window.removeEventListener('aipilot:history-open', onOpen)
          window.removeEventListener('aipilot:task-history-data', onTasks)
        }
      }, [])
      if (!open) return null
      const taskHistory = h('section', { className: 'dsh-aipilot-history-tasks' },
        h('h3', { className: 'dsh-aipilot-history-subhead' }, t('history.tasks')),
        tasks.length === 0
          ? h('p', { className: 'dsh-aipilot-empty' }, t('history.noTasks'))
          : h('ul', { className: 'dsh-aipilot-history-task-list' }, tasks.map(task => {
              const stage = stageOf(task)
              return h('li', { key: task.id, className: 'dsh-aipilot-history-task', 'data-status': task.status },
                h('span', { className: 'dsh-aipilot-history-task-id' }, task.id),
                h('span', { className: 'dsh-aipilot-history-task-title', title: task.title }, task.title),
                h('span', { className: 'dsh-aipilot-history-task-mode' }, t(MODE_KEY[task.mode ?? 'agent'] ?? 'mode.agent')),
                h('span', { className: 'dsh-aipilot-history-task-stage' },
                  stage === null ? t(STATUS_KEY[task.status] ?? 'status.queued') : t(STAGE_KEY[stage] ?? 'stage.planning')),
                h('span', { className: 'dsh-aipilot-history-task-status', 'data-status': task.status },
                  t(STATUS_KEY[task.status] ?? 'status.queued')))
            })))
      return h(AipilotOverlayDialog, {
        title: t('history.title'),
        icon: h(AipilotHistoryGlyph),
        closeLabel: t('close.label'),
        onClose: () => setOpen(false),
      }, h('div', { className: 'dsh-aipilot-history-stack' },
        taskHistory,
        h(AipilotHistory, { t, sessionId: '' })))
    }

    /** Message-attached AI Pilot trace for a finished task at its assistant turn. */
    function AipilotTurnTail({ useProjection, sessionId, t, turn }) {
      const state = useProjection('aipilot')
      const locationTurn = Number(turn?.turn)
      const turnEndMs = Number(turn?.end?.time)
      const doneTasks = state === undefined ? [] : state.tasks.filter(task => task.status === 'done')
      const doneTask = doneTasks.find(task => Number.isFinite(locationTurn)
        && Number(task.lastTurn) === locationTurn)
        ?? doneTasks.find((task) => {
          if (task.lastTurn !== null && task.lastTurn !== undefined) return false
          const finishedMs = Date.parse(task.finishedAt)
          return Number.isFinite(finishedMs) && Number.isFinite(turnEndMs)
            && Math.abs(finishedMs - turnEndMs) <= 120000
        })
      // The running task lives only in the composer dock, so output lines can
      // never push a second card through the transcript or over the composer.
      const task = doneTask
      const [summary, setSummary] = React.useState(null)

      React.useEffect(() => {
        if (task === undefined) {
          setSummary(null)
          return undefined
        }
        if (task.lastTurn !== null && task.lastTurn !== undefined && Number.isFinite(locationTurn)
          && Number(task.lastTurn) !== locationTurn) return undefined
        let alive = true
        requestApi('task.result.get', { sessionId, taskId: task.id }).then((data) => {
          if (alive) setSummary(normalizeTaskResult(data.result))
        }, () => { if (alive) setSummary(null) })
        return () => { alive = false }
      }, [task?.id, task?.lastTurn, locationTurn, sessionId])

      if (task === undefined) return null
      const finishedMs = Date.parse(task.finishedAt)
      const oldTurnFallback = (task.lastTurn === null || task.lastTurn === undefined)
        && Number.isFinite(finishedMs) && Number.isFinite(turnEndMs)
        && Math.abs(finishedMs - turnEndMs) <= 120000
      if (task.lastTurn === null || task.lastTurn === undefined) {
        if (!oldTurnFallback) return null
      } else if (Number.isFinite(locationTurn) && Number(task.lastTurn) !== locationTurn) return null
      return h(AipilotTaskTrace, { task, sessionId, t, summary })
    }

    /** Detailed work report opened by the task trace "Details" button. */
    function AipilotTaskDetailOverlay({ t }) {
      const [openState, setOpenState] = React.useState({ open: false, sessionId: '', taskId: '', task: null })
      const [result, setResult] = React.useState(null)
      const [memory, setMemory] = React.useState(null)
      const [detail, setDetail] = React.useState(null)
      const [error, setError] = React.useState(null)

      React.useEffect(() => {
        const onOpen = (event) => {
          const detailEvent = event?.detail && typeof event.detail === 'object' ? event.detail : {}
          if (typeof detailEvent.taskId !== 'string' || detailEvent.taskId === '') return
          setResult(null)
          setMemory(null)
          setDetail(null)
          setError(null)
          setOpenState({
            open: true,
            sessionId: typeof detailEvent.sessionId === 'string' ? detailEvent.sessionId : '',
            taskId: detailEvent.taskId,
            task: detailEvent.task !== null && typeof detailEvent.task === 'object' ? detailEvent.task : null,
          })
        }
        window.addEventListener('aipilot:detail-open', onOpen)
        return () => window.removeEventListener('aipilot:detail-open', onOpen)
      }, [])

      React.useEffect(() => {
        if (!openState.open || openState.sessionId === '') return undefined
        let alive = true
        Promise.allSettled([
          requestApi('task.result.get', { sessionId: openState.sessionId, taskId: openState.taskId }),
          requestApi('task.memory.get', { sessionId: openState.sessionId, taskId: openState.taskId }),
          requestApi('task.detail.get', { sessionId: openState.sessionId, taskId: openState.taskId }),
        ]).then(([resultResponse, memoryResponse, detailResponse]) => {
          if (!alive) return
          if (resultResponse.status === 'fulfilled') {
            setResult(normalizeTaskResult(resultResponse.value.result))
          } else {
            setResult(null)
            setError(reasonMessage(resultResponse.reason))
          }
          setMemory(memoryResponse.status === 'fulfilled' ? memoryResponse.value : null)
          setDetail(detailResponse.status === 'fulfilled' ? normalizeTaskDetail(detailResponse.value) : null)
        })
        return () => { alive = false }
      }, [openState.open, openState.sessionId, openState.taskId])

      if (!openState.open) return null
      const task = openState.task ?? undefined
      const phase = task === undefined ? null : phaseOf(task)
      const mode = task?.mode
      const tasksPlan = memory?.plan === undefined ? '' : String(memory.plan)
      const summary = result === null ? '' : result.summary
      const files = result?.files ?? []
      const checks = result?.checks ?? []
      const notes = result?.notes ?? ''
      const detailPlanTotal = Math.max(0, Number(task?.planTotal) || 0)
      const detailStep = Math.min(Math.max(1, Number(task?.stepIndex) || 1), Math.max(detailPlanTotal, 1))
      const detailConfirmedStep = Number(task?.confirmedStep) || 0
      const detailPlanConfirmed = task?.planConfirmedAt !== null && task?.planConfirmedAt !== undefined
      const detailGateState = typeof task?.gateState === 'string' ? task.gateState : ''
      const detailGateLabel = detailPlanConfirmed
        ? (detailConfirmedStep >= detailStep
            ? t('gate.confirmed')
            : detailGateState === 'revise' ? t('gate.revise') : t('gate.waiting'))
        : t('gate.waiting')
      const detailPlan = detail === null ? [] : detail.steps.plan
      const detailWorkflow = detail === null ? [] : detail.steps.workflow
      const promptInfo = detail === null ? null : detail.prompts
      const agentInfo = detail === null ? null : detail.agents
      const responseInfo = detail === null ? null : detail.responses
      const orchestratorEvents = detail === null ? [] : detail.events
      return h(AipilotOverlayDialog, {
        title: t('detail.title'),
        icon: h(AipilotGlyph),
        closeLabel: t('close.label'),
        onClose: () => setOpenState(previous => ({ ...previous, open: false })),
      }, h('div', { className: 'dsh-aipilot-history-stack' },
        h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, task === undefined ? openState.taskId : task.title),
          h('p', { className: 'dsh-aipilot-preview-line' },
            t('detail.mode') + ': ' + (mode === null || mode === undefined ? t('mode.off') : t(MODE_KEY[mode] ?? 'mode.agent'))
              + ' · ' + t('detail.status') + ': ' + (task === undefined ? '—' : t(STATUS_KEY[task.status] ?? 'status.queued'))
              + (phase === null ? '' : ' · ' + t('phase.' + phase)))),
        task !== undefined && detailPlanTotal > 0
          ? h('section', { className: 'dsh-aipilot-section' },
              h('h3', null, t('current.gate')),
              h('p', { className: 'dsh-aipilot-preview-line' },
                t('current.planConfirmed') + ': ' + (detailPlanConfirmed ? '✓' : '—')
                  + ' · ' + t('current.step') + ': ' + detailStep + '/' + detailPlanTotal
                  + ' · ' + detailGateLabel))
          : null,
        detail === null ? null : h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, t('detail.steps')),
          h('h4', null, t('detail.planSteps')),
          detailPlan.length === 0
            ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.stepsEmpty'))
            : h('ol', { className: 'dsh-aipilot-detail-steps' }, detailPlan.map(step => h('li', {
                key: 'plan-' + step.index,
                'data-state': step.state,
              },
              h('span', { className: 'dsh-aipilot-detail-step-index' }, String(step.index).padStart(2, '0')),
              h('span', null, step.text),
              step.confirmed ? h('span', { className: 'dsh-aipilot-detail-step-badge', title: t('gate.confirmed') }, '✓') : null))),
          h('h4', null, t('detail.workflowSteps')),
          detailWorkflow.length === 0
            ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.stepsEmpty'))
            : h('div', { className: 'dsh-aipilot-detail-workflow' }, detailWorkflow.map(step => h('details', {
                key: 'wf-' + step.id,
                className: 'dsh-aipilot-detail-wf',
              },
              h('summary', { 'data-state': step.state },
                (step.kind === '' ? 'step' : step.kind) + ' · ' + (step.title === '' ? '—' : workflowStepTitle(step.title, t))
                  + (step.enabled ? '' : ' · off')),
              step.body === '' ? null : h('pre', { className: 'dsh-aipilot-preview' }, step.body))))),
        detail === null ? null : h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, t('detail.project')),
          detail.project.available
            ? h('div', null,
                h('p', { className: 'dsh-aipilot-preview-line' },
                  'v' + detail.project.version + ' · ' + detail.project.totalChars + ' ' + t('detail.chars')),
                h('ul', null, detail.project.files.map(file => h('li', { key: file.name },
                  file.name + ' · ' + file.chars + ' ' + t('detail.chars')))))
            : h('p', { className: 'dsh-aipilot-empty' }, t('detail.projectEmpty'))),
        detail === null ? null : h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, t('detail.runbook')),
          detail.runbook === null
            ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.runbookEmpty'))
            : h('div', null,
                h('p', { className: 'dsh-aipilot-preview-line' },
                  detail.runbook.status + ' · ' + Math.min(detail.runbook.current + 1, detail.runbook.total)
                    + '/' + detail.runbook.total + (detail.runbook.title === '' ? '' : ' · ' + detail.runbook.title)),
                h('ol', { className: 'dsh-aipilot-detail-steps' }, detail.runbook.steps.map(step => h('li', {
                    key: 'run-' + step.index,
                    'data-state': step.status === 'done' ? 'done' : step.status === 'active' ? 'current' : 'pending',
                  },
                  h('span', { className: 'dsh-aipilot-detail-step-index' }, String(step.index).padStart(2, '0')),
                  h('span', null, step.title + ' · ' + step.status),
                  step.evidence === '' ? null : h('pre', { className: 'dsh-aipilot-preview' }, step.evidence)))))),
        detail === null ? null : h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, t('detail.depth')),
          detail.depth === null
            ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.depthEmpty'))
            : h('div', null,
                h('p', { className: 'dsh-aipilot-preview-line' },
                  detail.depth.level + ' · ' + t(detail.depth.source === 'user' ? 'detail.depthUser' : 'detail.depthAuto')
                    + ' · ' + detail.depth.iteration + '/' + detail.depth.maxIterations
                    + ' · ' + detail.depth.stages.length + '/' + detail.depth.maxStages),
                detail.depth.reason === '' ? null : h('p', { className: 'dsh-aipilot-preview-line' }, detail.depth.reason),
                detail.depth.stages.length === 0
                  ? null
                  : detail.depth.stages.map(stage => h('div', { key: 'depth-' + stage.index },
                      h('h4', null, stage.index + '. ' + stage.title),
                      stage.goal === '' ? null : h('p', { className: 'dsh-aipilot-preview-line' }, stage.goal),
                      h('ol', { className: 'dsh-aipilot-detail-steps' }, stage.steps.map(step => h('li', {
                          key: 'depth-step-' + stage.index + '-' + step.index,
                        },
                        h('span', null, step.title),
                        step.checks.length === 0 ? null : h('span', { className: 'dsh-aipilot-preview-line' },
                          ' · ' + step.checks.join('; '))))))))),
        promptInfo === null ? null : h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, t('detail.prompts')),
          h('details', { className: 'dsh-aipilot-detail-fold' },
            h('summary', null, t('detail.promptAssembled')
              + (promptInfo.assembled === '' ? '' : ' · ' + promptInfo.assembled.length + ' ' + t('detail.chars'))),
            promptInfo.assembled === ''
              ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.empty'))
              : h('div', { className: 'dsh-aipilot-prompt-frame' },
                  h('div', { className: 'dsh-aipilot-prompt-frame-head' },
                    h('span', null, t('detail.promptAssembled')),
                    h('span', null, promptInfo.assembled.length + ' ' + t('detail.chars'))),
                  h('pre', { className: 'dsh-aipilot-prompt-text' }, promptInfo.assembled))),
          h('details', { className: 'dsh-aipilot-detail-fold' },
            h('summary', null, t('detail.promptMode') + ' · ' + promptInfo.modeRows.length),
            promptInfo.modeRows.length === 0
              ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.empty'))
              : promptInfo.modeRows.map((row, index) => h('details', {
                  key: 'mode-' + index,
                  className: 'dsh-aipilot-detail-wf',
                },
                h('summary', null, (row.enabled ? '' : 'off · ') + (row.title === '' ? 'Instruction' : row.title)),
                h('div', { className: 'dsh-aipilot-prompt-frame' },
                  h('div', { className: 'dsh-aipilot-prompt-frame-head' },
                    h('span', null, (row.enabled ? '' : 'off · ') + (row.title === '' ? 'Instruction' : row.title)),
                    h('span', null, row.body.length + ' ' + t('detail.chars'))),
                  h('pre', { className: 'dsh-aipilot-prompt-text' }, row.body))))),
          promptInfo.stage.text === '' ? null : h('details', { className: 'dsh-aipilot-detail-fold' },
            h('summary', null, t('detail.promptStage') + ' · ' + promptInfo.stage.name),
            h('div', { className: 'dsh-aipilot-prompt-frame' },
              h('div', { className: 'dsh-aipilot-prompt-frame-head' },
                h('span', null, t('detail.promptStage') + ' · ' + promptInfo.stage.name),
                h('span', null, promptInfo.stage.text.length + ' ' + t('detail.chars'))),
              h('pre', { className: 'dsh-aipilot-prompt-text' }, promptInfo.stage.text))),
          promptInfo.memory === '' ? null : h('details', { className: 'dsh-aipilot-detail-fold' },
            h('summary', null, t('detail.promptMemory') + ' · ' + promptInfo.memory.length + ' ' + t('detail.chars')),
            h('div', { className: 'dsh-aipilot-prompt-frame' },
              h('div', { className: 'dsh-aipilot-prompt-frame-head' },
                h('span', null, t('detail.promptMemory')),
                h('span', null, promptInfo.memory.length + ' ' + t('detail.chars'))),
              h('pre', { className: 'dsh-aipilot-prompt-text' }, promptInfo.memory))),
          promptInfo.recalled === '' ? null : h('details', { className: 'dsh-aipilot-detail-fold' },
            h('summary', null, t('detail.promptRecalled')),
            h('div', { className: 'dsh-aipilot-prompt-frame' },
              h('div', { className: 'dsh-aipilot-prompt-frame-head' }, h('span', null, t('detail.promptRecalled'))),
              h('pre', { className: 'dsh-aipilot-prompt-text' }, promptInfo.recalled))),
          h('p', { className: 'dsh-aipilot-preview-line' },
            t('detail.promptInstruction') + ': cell ' + (promptInfo.instruction.promptId ?? '—')
              + ', revision ' + (promptInfo.instruction.revisionId ?? '—'))),
        agentInfo === null ? null : h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, t('detail.agents')),
          h('h4', null, t('detail.agentRoot')),
          h('dl', { className: 'dsh-aipilot-detail-facts' },
            h('dt', null, t('detail.session')), h('dd', null, agentInfo.root.sessionId || '—'),
            h('dt', null, t('detail.preset')), h('dd', null, agentInfo.root.preset || '—'),
            h('dt', null, t('detail.cwd')), h('dd', null, agentInfo.root.cwd || '—'),
            h('dt', null, t('detail.origin')), h('dd', null, agentInfo.root.origin || '—'),
            h('dt', null, t('detail.provider')), h('dd', null, agentInfo.root.provider || '—'),
            h('dt', null, t('detail.model')), h('dd', null, agentInfo.root.model || '—')),
          h('h4', null, t('detail.agentSubagents')),
          agentInfo.subagents.length === 0
            ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.agentNone'))
            : h('ul', { className: 'dsh-aipilot-detail-events' },
                agentInfo.subagents.map((sub, index) => h('li', { key: 'sub-' + index },
                  (sub.sessionId || '—') + ' · ' + (sub.preset || '—') + ' · ' + (sub.provider || '—') + '/' + (sub.model || '—'))))),
        responseInfo === null ? null : h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, t('detail.responses')),
          responseInfo.entries.length === 0
            ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.responsesEmpty'))
            : h('div', { className: 'dsh-aipilot-detail-responses' },
                responseInfo.entries.map((row, index) => h('div', {
                  key: 'resp-' + index,
                  className: 'dsh-aipilot-detail-response',
                  'data-role': row.role,
                },
                h('div', { className: 'dsh-aipilot-detail-response-meta' },
                  t(row.role === 'assistant' ? 'detail.roleAssistant' : 'detail.roleUser')
                    + (row.turn === null ? '' : ' · ' + t('detail.turn') + ' ' + row.turn)
                    + (row.step === null ? '' : ' · ' + t('detail.turnEmpty') + ' ' + row.step)
                    + (row.model === '' ? '' : ' · ' + row.model)
                    + (formatDetailTime(row.time) === '' ? '' : ' · ' + formatDetailTime(row.time))),
                h('pre', { className: 'dsh-aipilot-detail-response-text' },
                  row.text + (row.clipped ? '\n… ' + t('detail.truncated') : ''))))),
          responseInfo.truncated
            ? h('p', { className: 'dsh-aipilot-preview-line' },
                t('detail.truncated') + (responseInfo.dropped > 0 ? ' · ' + responseInfo.dropped : ''))
            : null),
        detail === null ? null : h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, t('detail.events')),
          orchestratorEvents.length === 0
            ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.eventsEmpty'))
            : h('ul', { className: 'dsh-aipilot-detail-events' },
                orchestratorEvents.map((row, index) => h('li', { key: 'event-' + index },
                  (row.kind || 'event') + ' · ' + (row.status || '—')
                    + (row.summary === '' ? '' : ' · ' + row.summary)
                    + (row.at === '' ? '' : ' · ' + row.at))))),
        h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, t('detail.plan')),
          tasksPlan.trim() === ''
            ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.empty'))
            : h('pre', { className: 'dsh-aipilot-preview' }, tasksPlan)),
        h('section', { className: 'dsh-aipilot-section' },
          h('h3', null, t('detail.result')),
          summary.trim() === ''
            ? h('p', { className: 'dsh-aipilot-empty' }, t('detail.empty'))
            : h('p', { className: 'dsh-aipilot-preview-line' }, summary),
          files.length > 0 ? h('h4', null, t('detail.files')) : null,
          files.length > 0 ? h('ul', null, files.map((file, index) => h('li', { key: String(index) }, String(file)))) : null,
          checks.length > 0 ? h('h4', null, t('detail.checks')) : null,
          checks.length > 0 ? h('ul', null, checks.map((check, index) => h('li', { key: String(index) }, String(check)))) : null,
          notes.trim() === '' ? null : h('h4', null, t('detail.notes')),
          notes.trim() === '' ? null : h('pre', { className: 'dsh-aipilot-preview' }, notes)),
        error === null ? null : h('p', { className: 'dsh-aipilot-error', role: 'alert' }, error),
        task?.lastError ? h('p', { className: 'dsh-aipilot-error', role: 'alert' }, task.lastError) : null))
    }

    /** Compact plan viewer opened by the task card in the chat. */
    function AipilotTaskPlanOverlay({ t }) {
      const [openState, setOpenState] = React.useState({ open: false, sessionId: '', taskId: '', title: '' })
      const [plan, setPlan] = React.useState('')
      const [loading, setLoading] = React.useState(false)
      const [error, setError] = React.useState(null)
      React.useEffect(() => {
        const onOpen = (event) => {
          const detail = event?.detail && typeof event.detail === 'object' ? event.detail : {}
          if (typeof detail.taskId !== 'string' || detail.taskId === '') return
          setOpenState({
            open: true,
            sessionId: typeof detail.sessionId === 'string' ? detail.sessionId : '',
            taskId: detail.taskId,
            title: typeof detail.title === 'string' ? detail.title : '',
          })
          setPlan('')
          setError(null)
          setLoading(detail.sessionId !== '')
          if (detail.sessionId === '') return
          requestApi('task.memory.get', { sessionId: detail.sessionId, taskId: detail.taskId }).then((data) => {
            setPlan(typeof data.plan === 'string' ? data.plan : '')
            setLoading(false)
          }, (reason) => {
            setError(reasonMessage(reason))
            setLoading(false)
          })
        }
        window.addEventListener('aipilot:task-plan-open', onOpen)
        return () => window.removeEventListener('aipilot:task-plan-open', onOpen)
      }, [])
      if (!openState.open) return null
      return h(AipilotOverlayDialog, {
        title: t('planView.title'),
        icon: h(AipilotDocsGlyph),
        closeLabel: t('close.label'),
        className: 'dsh-aipilot-viewer-dialog',
        onClose: () => setOpenState(previous => ({ ...previous, open: false })),
      }, h('div', { className: 'dsh-aipilot-viewer-stack' },
        h('p', { className: 'dsh-aipilot-preview-line' }, (openState.title === '' ? openState.taskId : openState.title)),
        loading
          ? h('div', { className: 'dsh-aipilot-loading', role: 'status' }, t('settings.loading'))
          : error !== null
            ? h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, error)
            : plan.trim() === ''
              ? h('p', { className: 'dsh-aipilot-empty' }, t('planView.empty'))
              : h('div', { className: 'dsh-aipilot-doc-scroll' },
                  h(AipilotMarkdown, { text: plan }))))
    }

    /** Compact report viewer opened by the task card in the chat. */
    function AipilotTaskReportOverlay({ t }) {
      const [openState, setOpenState] = React.useState({ open: false, sessionId: '', taskId: '', title: '' })
      const [report, setReport] = React.useState('')
      const [loading, setLoading] = React.useState(false)
      const [error, setError] = React.useState(null)
      React.useEffect(() => {
        const onOpen = (event) => {
          const detail = event?.detail && typeof event.detail === 'object' ? event.detail : {}
          if (typeof detail.taskId !== 'string' || detail.taskId === '') return
          setOpenState({
            open: true,
            sessionId: typeof detail.sessionId === 'string' ? detail.sessionId : '',
            taskId: detail.taskId,
            title: typeof detail.title === 'string' ? detail.title : '',
          })
          setReport('')
          setError(null)
          setLoading(detail.sessionId !== '')
          if (detail.sessionId === '') return
          const sessionId = detail.sessionId
          const taskId = detail.taskId
          requestApi('task.report.get', { sessionId, taskId }).then((data) => {
            const saved = data.report?.fullReport
            if (typeof saved === 'string' && saved.trim() !== '') {
              setReport(saved)
              setLoading(false)
              return null
            }
            return requestApi('task.result.get', { sessionId, taskId }).then((resultData) => {
              const result = normalizeTaskResult(resultData.result)
              setReport(result === null ? '' : reportMarkdown(detail.title || taskId, result, t))
              setLoading(false)
            })
          }).catch((reason) => {
            setError(reasonMessage(reason))
            setLoading(false)
          })
        }
        window.addEventListener('aipilot:task-report-open', onOpen)
        return () => window.removeEventListener('aipilot:task-report-open', onOpen)
      }, [])
      if (!openState.open) return null
      return h(AipilotOverlayDialog, {
        title: t('reportView.title'),
        icon: h(AipilotDocsGlyph),
        closeLabel: t('close.label'),
        className: 'dsh-aipilot-viewer-dialog',
        onClose: () => setOpenState(previous => ({ ...previous, open: false })),
      }, h('div', { className: 'dsh-aipilot-viewer-stack' },
        h('p', { className: 'dsh-aipilot-preview-line' }, (openState.title === '' ? openState.taskId : openState.title)),
        loading
          ? h('div', { className: 'dsh-aipilot-loading', role: 'status' }, t('settings.loading'))
          : error !== null
            ? h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, error)
            : report.trim() === ''
              ? h('p', { className: 'dsh-aipilot-empty' }, t('reportView.empty'))
              : h('div', { className: 'dsh-aipilot-doc-scroll' },
                  h(AipilotMarkdown, { text: report }))))
    }

    function reportMarkdown(title, result, t) {
      const lines = [`# ${title}`, '', '## ' + t('detail.result'), result.summary, '']
      if (result.files.length > 0) lines.push('## ' + t('detail.files'), ...result.files.map(file => `- ${file}`), '')
      if (result.checks.length > 0) lines.push('## ' + t('detail.checks'), ...result.checks.map(check => `- ${check}`), '')
      if (result.criteria.length > 0) lines.push('## ' + t('settings.result.criteria'), ...result.criteria.map(item => `- ${item}`), '')
      if (result.notes.trim() !== '') lines.push('## ' + t('detail.notes'), result.notes, '')
      return lines.join('\n')
    }

    /** Sidebar entry for the compact reports/plans summary window. */
    function AipilotDigestButton({ wide, t }) {
      return h('button', {
        type: 'button',
        className: 'dsh-aipilot-sidebar-btn dsh-aipilot-sidebar-icon',
        title: t('digest.open'),
        'aria-label': t('digest.open'),
        onClick: () => window.dispatchEvent(new CustomEvent('aipilot:digest-open')),
      },
      h(AipilotDigestGlyph))
    }

    /** Small window listing every AI Pilot plan/report/question markdown file. */
    function AipilotDigestOverlay({ t }) {
      const [open, setOpen] = React.useState(false)
      const [entries, setEntries] = React.useState([])
      const [selected, setSelected] = React.useState(null)
      const [doc, setDoc] = React.useState(null)
      const [query, setQuery] = React.useState('')
      const [loading, setLoading] = React.useState(false)
      const [docLoading, setDocLoading] = React.useState(false)
      const [truncated, setTruncated] = React.useState(false)
      const [error, setError] = React.useState(null)
      const listSeq = React.useRef(0)
      const readSeq = React.useRef(0)
      const alive = React.useRef(true)
      React.useEffect(() => {
        alive.current = true
        return () => { alive.current = false }
      }, [])
      const loadDoc = React.useCallback((entry) => {
        if (entry === null || entry === undefined) {
          setDoc(null)
          setSelected(null)
          return
        }
        const seq = ++readSeq.current
        setSelected(entry)
        setDoc(null)
        setDocLoading(true)
        setError(null)
        requestApi('summary.read', { root: entry.root, path: entry.path }).then((data) => {
          if (!alive.current || seq !== readSeq.current) return
          setDoc({ path: data.path, text: data.text })
          setDocLoading(false)
        }, (reason) => {
          if (!alive.current || seq !== readSeq.current) return
          setDocLoading(false)
          setError(reasonMessage(reason))
        })
      }, [])
      const loadList = React.useCallback(() => {
        const seq = ++listSeq.current
        setLoading(true)
        setError(null)
        requestApi('summary.list', {}).then((data) => {
          if (!alive.current || seq !== listSeq.current) return
          const list = Array.isArray(data.entries) ? data.entries : []
          setEntries(list)
          setTruncated(data.truncated === true)
          setLoading(false)
          const next = list.find(item => item.path.toLowerCase().includes('/reports/')) ?? list[0] ?? null
          if (next !== null) loadDoc(next)
          else loadDoc(null)
        }, (reason) => {
          if (!alive.current || seq !== listSeq.current) return
          setEntries([])
          setLoading(false)
          setError(reasonMessage(reason))
        })
      }, [loadDoc])
      React.useEffect(() => {
        const onOpen = () => {
          setOpen(true)
          loadList()
        }
        window.addEventListener('aipilot:digest-open', onOpen)
        return () => window.removeEventListener('aipilot:digest-open', onOpen)
      }, [loadList])
      if (!open) return null
      const visible = entries.filter((entry) => {
        if (query === '') return true
        const needle = query.toLowerCase()
        return entry.name.toLowerCase().includes(needle) || entry.path.toLowerCase().includes(needle)
      })
      const groups = [
        { kind: 'plans', label: t('digest.plans') },
        { kind: 'reports', label: t('digest.reports') },
        { kind: 'questions', label: t('digest.questions') },
      ].map(group => ({ ...group, rows: visible.filter(entry => entry.kind === group.kind) }))
      return h(AipilotOverlayDialog, {
        title: t('digest.title'),
        icon: h(AipilotDigestGlyph),
        closeLabel: t('close.label'),
        className: 'dsh-aipilot-summary-dialog',
        onClose: () => setOpen(false),
      }, h('div', { className: 'dsh-aipilot-docs' },
        h('div', { className: 'dsh-aipilot-docs-toolbar' },
          h('input', {
            className: 'dsh-aipilot-input',
            type: 'search',
            value: query,
            placeholder: t('digest.search'),
            'aria-label': t('digest.search'),
            onChange: event => setQuery(event.target.value),
          }),
          h('button', {
            type: 'button',
            className: 'dsh-aipilot-btn',
            disabled: loading,
            onClick: loadList,
          }, t('digest.refresh'))),
        error === null ? null : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, t('digest.error') + ': ' + error),
        truncated ? h('div', { className: 'dsh-aipilot-docs-notice' }, t('digest.truncated')) : null,
        h('div', { className: 'dsh-aipilot-summary-grid' },
          h('div', { className: 'dsh-aipilot-summary-side' },
            h('div', { className: 'dsh-aipilot-docs-count' }, t('docs.files') + ': ' + entries.length),
            loading
              ? h('div', { className: 'dsh-aipilot-loading', role: 'status' }, t('digest.loading'))
              : h('div', { className: 'dsh-aipilot-summary-list' },
                  groups.map(group => h('div', { key: group.kind, className: 'dsh-aipilot-summary-group' },
                    h('div', { className: 'dsh-aipilot-summary-group-title' }, group.label + ' · ' + group.rows.length),
                    group.rows.length === 0
                      ? h('p', { className: 'dsh-aipilot-empty' }, t('digest.empty'))
                      : group.rows.map(entry => h('button', {
                          key: entry.root + entry.path,
                          type: 'button',
                          className: 'dsh-aipilot-summary-file',
                          'data-active': String(selected !== null && selected.root === entry.root && selected.path === entry.path),
                          title: entry.root + '/' + entry.path,
                          onClick: () => loadDoc(entry),
                        },
                        h('span', { className: 'dsh-aipilot-summary-file-name' }, entry.name),
                        h('span', { className: 'dsh-aipilot-summary-file-meta' }, Math.max(1, Math.round(entry.size / 1024)) + ' KB'))))))),
          h('div', { className: 'dsh-aipilot-summary-preview dsh-aipilot-doc-scroll' },
            docLoading
              ? h('div', { className: 'dsh-aipilot-loading', role: 'status' }, t('digest.loading'))
              : doc === null
                ? h('p', { className: 'dsh-aipilot-empty' }, t('digest.empty'))
                : h(React.Fragment, null,
                    h('code', { className: 'dsh-aipilot-summary-path', title: doc.path }, doc.path),
                    h(AipilotMarkdown, { text: doc.text }))))))
    }

    /** Left sidebar entry: opens the Markdown viewer overlay. */
    function AipilotDocsButton({ wide, t }) {
      return h('button', {
        type: 'button',
        className: 'dsh-aipilot-sidebar-btn dsh-aipilot-sidebar-icon',
        title: t('docs.open'),
        'aria-label': t('docs.open'),
        onClick: () => window.dispatchEvent(new CustomEvent('aipilot:docs-open')),
      },
      h(AipilotDocsGlyph))
    }

    /** Sidebar entry: opens the editable project memory. */
    function AipilotMemoryButton({ sessionId, t }) {
      return h('button', {
        type: 'button',
        className: 'dsh-aipilot-sidebar-btn dsh-aipilot-sidebar-icon',
        title: t('memory.open'),
        'aria-label': t('memory.open'),
        onClick: () => window.dispatchEvent(new CustomEvent('aipilot:memory-open', { detail: { sessionId } })),
      },
      h(AipilotMemoryGlyph))
    }

    /** Sidebar entry: opens the shared web-server settings window. */
    function AipilotWebButton({ t }) {
      return h('button', {
        type: 'button',
        className: 'dsh-aipilot-sidebar-btn dsh-aipilot-sidebar-icon dsh-aipilot-web-entry',
        title: t('web.open'),
        'aria-label': t('web.open'),
        onClick: () => window.dispatchEvent(new CustomEvent('aipilot:web-open')),
      },
      h(AipilotWebGlyph))
    }

    function AipilotMemoryOverlay({ t }) {
      const readOnly = window.__AIPILOT_WEB__ === true
      const [openState, setOpenState] = React.useState({ open: false, sessionId: '' })
      const [project, setProject] = React.useState(null)
      const [selected, setSelected] = React.useState('')
      const [draft, setDraft] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [error, setError] = React.useState('')
      const [notice, setNotice] = React.useState('')

      const load = React.useCallback(async (sessionId) => {
        setBusy(true)
        setError('')
        setNotice('')
        try {
          const data = await requestApi('project.get', { sessionId, maxChars: 40000 })
          const next = data?.project ?? null
          setProject(next)
          const first = next?.files?.[0]?.name ?? ''
          setSelected(first)
          setDraft(next?.files?.find(file => file.name === first)?.text ?? '')
        } catch (loadError) {
          setProject(null)
          setError(reasonMessage(loadError))
        } finally {
          setBusy(false)
        }
      }, [])

      React.useEffect(() => {
        const onOpen = (event) => {
          const sessionId = typeof event?.detail?.sessionId === 'string' ? event.detail.sessionId : ''
          setOpenState({ open: true, sessionId })
          load(sessionId)
        }
        window.addEventListener('aipilot:memory-open', onOpen)
        return () => window.removeEventListener('aipilot:memory-open', onOpen)
      }, [load])

      if (!openState.open) return null
      const files = project?.files ?? []
      const selectFile = (name, text) => {
        setSelected(name)
        setDraft(text)
        setNotice('')
      }
      const save = async () => {
        if (selected === '') return
        setBusy(true)
        setError('')
        setNotice('')
        try {
          const data = await requestApi('project.save', {
            sessionId: openState.sessionId,
            file: selected,
            text: draft,
            expectedVersion: project?.version,
          })
          setNotice(t('memory.saved') + ' · v' + (data?.version ?? '?'))
          await load(openState.sessionId)
        } catch (saveError) {
          setError(reasonMessage(saveError))
        } finally {
          setBusy(false)
        }
      }
      const initialize = async () => {
        setBusy(true)
        setError('')
        try {
          await requestApi('project.init', { sessionId: openState.sessionId })
          await load(openState.sessionId)
        } catch (initError) {
          setError(reasonMessage(initError))
        } finally {
          setBusy(false)
        }
      }

      return h(AipilotOverlayDialog, {
        title: t('memory.title'),
        icon: h(AipilotMemoryGlyph),
        closeLabel: t('close.label'),
        onClose: () => setOpenState({ open: false, sessionId: '' }),
      }, h('div', { className: 'dsh-aipilot-history-stack' },
        h('p', { className: 'dsh-aipilot-preview-line' },
          'v' + (project?.version ?? 0) + ' · ' + (project?.totalChars ?? 0) + ' ' + t('detail.chars')),
        busy ? h('p', { className: 'dsh-aipilot-empty' }, t('memory.loading')) : null,
        error === '' ? null : h('p', { className: 'dsh-aipilot-error', role: 'alert' }, error),
        notice === '' ? null : h('p', { className: 'dsh-aipilot-preview-line' }, notice),
        project?.available === true
          ? h('div', null,
              readOnly ? h('p', { className: 'dsh-aipilot-preview-line' }, t('memory.readOnly')) : null,
              h('div', { className: 'dsh-aipilot-memory-tabs' }, files.map(file => h('button', {
                key: file.name,
                type: 'button',
                className: 'dsh-aipilot-btn',
                'data-kind': selected === file.name ? 'primary' : undefined,
                onClick: () => selectFile(file.name, file.text),
              }, file.name))),
              h('textarea', {
                className: 'dsh-aipilot-input dsh-aipilot-memory-editor',
                value: draft,
                readOnly,
                spellCheck: false,
                onChange: event => setDraft(event.target.value),
              }),
              readOnly ? null : h('div', { className: 'dsh-aipilot-memory-actions' },
                h('button', {
                  type: 'button',
                  className: 'dsh-aipilot-btn',
                  'data-kind': 'primary',
                  disabled: busy || selected === '',
                  onClick: save,
                }, t('memory.save'))))
          : h('div', null,
              h('p', { className: 'dsh-aipilot-empty' }, t('memory.empty')),
              readOnly ? null : h('button', {
                type: 'button',
                className: 'dsh-aipilot-btn',
                disabled: busy || openState.sessionId === '',
                onClick: initialize,
              }, t('memory.init')))))
    }

    function AipilotWebOverlay({ t }) {
      const empty = {
        username: 'admin',
        password: '',
        port: 3331,
        access: 'local',
        publicUrl: '',
        trustProxy: false,
        sessionHours: 12,
      }
      const [open, setOpen] = React.useState(false)
      const [info, setInfo] = React.useState(null)
      const [draft, setDraft] = React.useState(empty)
      const [busy, setBusy] = React.useState('')
      const [error, setError] = React.useState('')
      const [notice, setNotice] = React.useState('')

      const apply = (web) => {
        if (web === null || typeof web !== 'object') return
        setInfo(web)
        setDraft({
          username: String(web.username ?? 'admin'),
          password: '',
          port: Number(web.port) || 3331,
          access: String(web.access ?? 'local'),
          publicUrl: String(web.publicUrl ?? ''),
          trustProxy: web.trustProxy === true,
          sessionHours: Number(web.sessionHours) || 12,
        })
      }

      const load = React.useCallback(async () => {
        setBusy('load')
        setError('')
        try {
          const data = await requestApi('web.get', {})
          apply(data?.web ?? null)
        } catch (loadError) {
          setError(reasonMessage(loadError))
        } finally {
          setBusy('')
        }
      }, [])

      React.useEffect(() => {
        const onOpen = () => {
          if (window.__AIPILOT_WEB__ === true) return
          setOpen(true)
          setNotice('')
          load()
        }
        window.addEventListener('aipilot:web-open', onOpen)
        return () => window.removeEventListener('aipilot:web-open', onOpen)
      }, [load])

      if (!open) return null
      const urls = Array.isArray(info?.urls) ? info.urls : []
      const primaryUrl = urls[0] ?? ''
      const loading = busy === 'load'
      const disabled = busy === 'save' || busy === 'toggle'

      const savePayload = () => {
        const payload = {
          username: draft.username,
          port: Number(draft.port) || 3331,
          access: draft.access,
          publicUrl: draft.publicUrl,
          trustProxy: draft.trustProxy === true,
          sessionHours: Number(draft.sessionHours) || 12,
        }
        if (draft.password !== '') payload.password = draft.password
        return payload
      }

      const save = async () => {
        setBusy('save')
        setError('')
        setNotice('')
        try {
          const data = await requestApi('web.save', savePayload())
          apply(data?.web ?? null)
          setNotice(t('web.saved'))
        } catch (saveError) {
          setError(reasonMessage(saveError))
        } finally {
          setBusy('')
        }
      }

      const toggle = async () => {
        const enable = info?.running !== true
        if (enable && info?.hasPassword !== true && draft.password === '') {
          setError(t('web.needPassword'))
          return
        }
        setBusy('toggle')
        setError('')
        setNotice('')
        try {
          if (enable) {
            const saved = await requestApi('web.save', savePayload())
            apply(saved?.web ?? null)
          }
          const data = await requestApi('web.setEnabled', { enabled: enable })
          apply(data?.web ?? null)
        } catch (toggleError) {
          setError(reasonMessage(toggleError))
        } finally {
          setBusy('')
        }
      }

      const copy = async () => {
        if (primaryUrl === '') return
        try {
          await navigator.clipboard.writeText(primaryUrl)
          setNotice(t('web.copied'))
        } catch {
          setError(primaryUrl)
        }
      }

      const field = (label, control) => h('label', {
        className: 'dsh-aipilot-web-field',
        style: { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, flex: '1 1 180px' },
      },
        h('span', { style: { fontWeight: 600 } }, label), control)

      const inputStyle = { width: '100%', boxSizing: 'border-box' }

      return h(AipilotOverlayDialog, {
        title: t('web.title'),
        icon: h(AipilotWebGlyph),
        closeLabel: t('close.label'),
        onClose: () => setOpen(false),
      }, h('div', { className: 'dsh-aipilot-web' },
        h('p', { className: 'dsh-aipilot-preview-line' }, t('web.hint')),
        h('div', {
          className: 'dsh-aipilot-web-status',
          'data-running': info?.running === true ? 'true' : 'false',
        },
          h('strong', null, info?.running === true ? t('web.running') : t('web.stopped')),
          info?.running === true && primaryUrl !== ''
            ? h('a', { href: primaryUrl, target: '_blank', rel: 'noreferrer' }, t('web.openLink'))
            : null,
          info?.error === undefined || info.error === '' ? null : h('span', { className: 'dsh-aipilot-error' }, info.error)),
        h('div', { className: 'dsh-aipilot-web-url' },
          urls.length === 0
            ? h('span', { className: 'dsh-aipilot-label' }, t('web.noUrl'))
            : urls.map(url => h('a', { key: url, href: url, target: '_blank', rel: 'noreferrer' }, url)),
          primaryUrl === '' ? null : h('button', { type: 'button', className: 'dsh-aipilot-btn', onClick: copy }, t('web.copy'))),
        loading ? h('p', { className: 'dsh-aipilot-empty' }, t('web.loading')) : null,        error === '' ? null : h('p', { className: 'dsh-aipilot-error', role: 'alert' }, t('web.error') + ': ' + error),
        notice === '' ? null : h('p', { className: 'dsh-aipilot-preview-line', role: 'status' }, notice),
        h('div', { className: 'dsh-aipilot-web-grid', style: { display: 'flex', flexWrap: 'wrap', gap: '8px' } },
          field(t('web.username'), h('input', {
            className: 'dsh-aipilot-input',
            style: inputStyle,
            value: draft.username,
            autoComplete: 'username',
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, username: event.target.value })),
          })),
          field(t('web.password'), h('input', {
            className: 'dsh-aipilot-input',
            style: inputStyle,
            type: 'password',
            value: draft.password,
            placeholder: info?.hasPassword === true ? '••••••••' : t('web.passwordHint'),
            autoComplete: 'new-password',
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, password: event.target.value })),
          })),
          field(t('web.port'), h('input', {
            className: 'dsh-aipilot-input',
            style: inputStyle,
            type: 'number',
            min: 1024,
            max: 65535,
            value: draft.port,
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, port: event.target.value })),
          })),
          field(t('web.access'), h('select', {
            className: 'dsh-aipilot-input',
            style: inputStyle,
            value: draft.access,
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, access: event.target.value })),
          },
            h('option', { value: 'local' }, t('web.access.local')),
            h('option', { value: 'lan' }, t('web.access.lan')),
            h('option', { value: 'internet' }, t('web.access.internet')))),
          field(t('web.publicUrl'), h('input', {
            className: 'dsh-aipilot-input',
            style: inputStyle,
            type: 'url',
            value: draft.publicUrl,
            placeholder: 'https://pilot.example.com',
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, publicUrl: event.target.value })),
          })),
          field(t('web.trustProxy'), h('input', {
            type: 'checkbox',
            checked: draft.trustProxy === true,
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, trustProxy: event.target.checked })),
          }))),
        h('p', { className: 'dsh-aipilot-section-hint' }, t('web.passwordHint')),
        draft.access === 'internet' ? h('p', { className: 'dsh-aipilot-web-warn' }, t('web.internetWarn')) : null,
        h('div', { className: 'dsh-aipilot-row-actions' },
          h('button', { type: 'button', className: 'dsh-aipilot-btn', disabled: busy !== '', onClick: load }, t('web.refresh')),
          h('button', { type: 'button', className: 'dsh-aipilot-btn', 'data-kind': 'primary', disabled: busy !== '', onClick: save }, t('web.save')),
          h('button', {
            type: 'button',
            className: 'dsh-aipilot-btn',
            'data-kind': info?.running === true ? 'danger' : 'primary',
            disabled: busy !== '',
            onClick: toggle,
          }, info?.running === true ? t('web.disable') : t('web.enable')))))
    }

    function AipilotDocsOverlay({ t }) {
      const [open, setOpen] = React.useState(false)
      const [workspaces, setWorkspaces] = React.useState([])
      const [root, setRoot] = React.useState('')
      const [files, setFiles] = React.useState([])
      const [selected, setSelected] = React.useState('')
      const [doc, setDoc] = React.useState(null)
      const [query, setQuery] = React.useState('')
      const [raw, setRaw] = React.useState(false)
      const [truncated, setTruncated] = React.useState(false)
      const [listLoading, setListLoading] = React.useState(false)
      const [docLoading, setDocLoading] = React.useState(false)
      const [error, setError] = React.useState(null)
      const [notice, setNotice] = React.useState(null)
      const listSeq = React.useRef(0)
      const readSeq = React.useRef(0)
      const pendingHash = React.useRef('')
      const alive = React.useRef(true)
      React.useEffect(() => {
        alive.current = true
        return () => { alive.current = false }
      }, [])
      const chooseFile = (list, preferred) => {
        if (preferred !== '' && list.some(item => item.path === preferred)) return preferred
        const rootReadme = list.find(item => item.path.toLowerCase() === 'readme.md')
        if (rootReadme !== undefined) return rootReadme.path
        const docsReadme = list.find(item => item.path.toLowerCase() === 'docs/readme.md')
        if (docsReadme !== undefined) return docsReadme.path
        const anyReadme = list.find(item => /(^|\/)readme\.md$/i.test(item.path))
        if (anyReadme !== undefined) return anyReadme.path
        return list[0]?.path ?? ''
      }
      const loadDoc = React.useCallback((nextRoot, path) => {
        if (nextRoot === '' || path === '') {
          setDoc(null)
          setSelected(path)
          return
        }
        const seq = ++readSeq.current
        setSelected(path)
        setDocLoading(true)
        setError(null)
        requestApi('markdown.read', { root: nextRoot, path }).then((data) => {
          if (!alive.current || seq !== readSeq.current) return
          setDoc({ path: data.path, text: data.text, size: data.size, mtime: data.mtime })
          setDocLoading(false)
        }, (reason) => {
          if (!alive.current || seq !== readSeq.current) return
          setDoc(null)
          setDocLoading(false)
          setError(reasonMessage(reason))
        })
      }, [])
      const loadList = React.useCallback((nextRoot, preferred = '') => {
        const seq = ++listSeq.current
        setListLoading(true)
        setError(null)
        setNotice(null)
        setDoc(null)
        requestApi('markdown.list', { root: nextRoot }).then((data) => {
          if (!alive.current || seq !== listSeq.current) return
          const list = Array.isArray(data.files) ? data.files : []
          setFiles(list)
          setTruncated(data.truncated === true)
          setListLoading(false)
          const nextSelected = chooseFile(list, preferred)
          loadDoc(nextRoot, nextSelected)
        }, (reason) => {
          if (!alive.current || seq !== listSeq.current) return
          setFiles([])
          setDoc(null)
          setListLoading(false)
          setError(reasonMessage(reason))
        })
      }, [loadDoc])
      const loadWorkspaces = React.useCallback(() => {
        setListLoading(true)
        setError(null)
        requestApi('markdown.workspaces', {}).then((data) => {
          if (!alive.current) return
          const list = Array.isArray(data.workspaces) ? data.workspaces : []
          setWorkspaces(list)
          const nextRoot = list[0]?.path ?? ''
          setRoot(nextRoot)
          if (nextRoot === '') {
            setFiles([])
            setDoc(null)
            setListLoading(false)
            return
          }
          loadList(nextRoot)
        }, (reason) => {
          if (!alive.current) return
          setListLoading(false)
          setError(reasonMessage(reason))
        })
      }, [loadList])
      React.useEffect(() => {
        if (doc === null || pendingHash.current === '') return
        const id = pendingHash.current.slice(1)
        pendingHash.current = ''
        const frame = requestAnimationFrame(() => {
          document.getElementById(id)?.scrollIntoView({ block: 'start' })
        })
        return () => cancelAnimationFrame(frame)
      }, [doc])
      React.useEffect(() => {
        const onOpen = () => {
          setOpen(true)
          if (workspaces.length === 0) loadWorkspaces()
        }
        window.addEventListener('aipilot:docs-open', onOpen)
        return () => window.removeEventListener('aipilot:docs-open', onOpen)
      }, [loadWorkspaces, workspaces.length])
      if (!open) return null
      const visible = files.filter(file => query === '' || file.path.toLowerCase().includes(query.toLowerCase()))
      const groups = []
      for (const file of visible) {
        const group = groups[groups.length - 1]
        if (group === undefined || group.dir !== file.dir) groups.push({ dir: file.dir, files: [file] })
        else group.files.push(file)
      }
      const openLinkedFile = (path, hash = '') => {
        if (files.some(file => file.path === path)) {
          pendingHash.current = hash
          loadDoc(root, path)
          return
        }
        setNotice(t('docs.linkMissing') + ': ' + path)
      }
      const workspaceSelect = workspaces.length > 1
        ? h('label', { className: 'dsh-aipilot-docs-workspace' },
            h('span', null, t('docs.workspace')),
            h('select', {
              value: root,
              onChange: (event) => {
                const next = event.target.value
                setRoot(next)
                loadList(next)
              },
            }, workspaces.map(item => h('option', { key: item.path, value: item.path }, item.label + ' — ' + item.path))))
        : null
      const fileList = listLoading
        ? h('div', { className: 'dsh-aipilot-loading', role: 'status' }, t('docs.loading'))
        : visible.length === 0
          ? h('p', { className: 'dsh-aipilot-empty' }, t('docs.empty'))
          : h('div', { className: 'dsh-aipilot-docs-files' },
              groups.map(group => h('div', { key: group.dir || '.', className: 'dsh-aipilot-docs-group' },
                h('div', { className: 'dsh-aipilot-docs-dir' }, group.dir === '' ? '.' : group.dir),
                group.files.map(file => h('button', {
                  key: file.path,
                  type: 'button',
                  className: 'dsh-aipilot-docs-file',
                  'data-active': String(file.path === selected),
                  title: file.path,
                  onClick: () => {
                    setNotice(null)
                    loadDoc(root, file.path)
                  },
                }, h('span', { className: 'dsh-aipilot-docs-file-name' }, file.name),
                  h('span', { className: 'dsh-aipilot-docs-file-meta' }, Math.max(1, Math.round(file.size / 1024)) + ' KB'))))))
      const previewBody = h('div', { className: 'dsh-aipilot-docs-preview' },
        doc === null && !docLoading
          ? h('p', { className: 'dsh-aipilot-empty' }, t('docs.empty'))
          : h(React.Fragment, null,
              h('div', { className: 'dsh-aipilot-docs-preview-head' },
                h('code', { className: 'dsh-aipilot-docs-path', title: doc?.path ?? selected }, doc?.path ?? selected),
                h('button', {
                  type: 'button',
                  className: 'dsh-aipilot-btn',
                  disabled: doc === null,
                  onClick: () => setRaw(previous => !previous),
                }, raw ? t('docs.preview') : t('docs.raw'))),
              docLoading
                ? h('div', { className: 'dsh-aipilot-loading', role: 'status' }, t('docs.loading'))
                : doc === null
                  ? null
                  : raw
                    ? h('pre', { className: 'dsh-aipilot-docs-raw' }, doc.text)
                    : h(AipilotMarkdown, {
                        text: doc.text,
                        root,
                        filePath: doc.path,
                        onOpenFile: openLinkedFile,
                      })))
      const docsBody = h('div', { className: 'dsh-aipilot-docs' },
        h('div', { className: 'dsh-aipilot-docs-toolbar' },
          workspaceSelect,
          h('button', {
            type: 'button',
            className: 'dsh-aipilot-btn',
            disabled: listLoading || root === '',
            onClick: () => loadList(root, selected),
          }, t('docs.refresh'))),
        error === null ? null : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, t('docs.error') + ': ' + error),
        notice === null ? null : h('div', { className: 'dsh-aipilot-notice', role: 'status' }, notice),
        truncated ? h('div', { className: 'dsh-aipilot-docs-notice' }, t('docs.truncated')) : null,
        h('div', { className: 'dsh-aipilot-docs-layout' },
          h('div', { className: 'dsh-aipilot-docs-sidebar' },
            h('input', {
              className: 'dsh-aipilot-input',
              type: 'search',
              value: query,
              placeholder: t('docs.search'),
              'aria-label': t('docs.search'),
              onChange: event => setQuery(event.target.value),
            }),
            h('div', { className: 'dsh-aipilot-docs-count' }, t('docs.files') + ': ' + files.length),
            fileList),
          previewBody))
      return h(AipilotOverlayDialog, {
        title: t('docs.title'),
        icon: h(AipilotDocsGlyph),
        closeLabel: t('close.label'),
        className: 'dsh-aipilot-docs-dialog',
        onClose: () => setOpen(false),
      }, docsBody)
    }

    /** Root overlay: full AI Pilot settings, opened from the right-side gear. */
    function AipilotSettingsOverlay({ t }) {
      const [openState, setOpenState] = React.useState({
        open: false,
        sessionId: '',
        activeTask: undefined,
        mode: null,
      })
      const [settingsMode, setSettingsMode] = React.useState(null)
      const [config, setConfig] = React.useState(null)
      const [configLoading, setConfigLoading] = React.useState(false)
      const [configError, setConfigError] = React.useState(null)
      const alive = React.useRef(true)
      React.useEffect(() => {
        alive.current = true
        return () => { alive.current = false }
      }, [])
      const reloadConfig = React.useCallback(() => {
        setConfigLoading(true)
        setConfigError(null)
        return requestApi('config.get', { sessionId: openState.sessionId }).then((data) => {
          if (!alive.current) return
          setConfig(normalizeConfig(data))
          setConfigLoading(false)
        }, (reason) => {
          if (!alive.current) return
          setConfigError(reasonMessage(reason))
          setConfigLoading(false)
        })
      }, [openState.sessionId])
      const runCommand = React.useCallback(async (line) => {
        const result = await ctx.remote.commands.execute(openState.sessionId, line, [])
        if (!result.ok) return `${result.error.message} (${result.error.code})`
        if (result.value === undefined) return `Unknown command: ${line}`
        return ''
      }, [openState.sessionId])
      React.useEffect(() => {
        const onOpen = (event) => {
          const detail = event?.detail && typeof event.detail === 'object' ? event.detail : {}
          setOpenState({
            open: true,
            sessionId: typeof detail.sessionId === 'string' ? detail.sessionId : '',
            activeTask: detail.activeTask,
            mode: typeof detail.mode === 'string' ? detail.mode : null,
          })
          setSettingsMode(typeof detail.mode === 'string' ? detail.mode : null)
        }
        window.addEventListener('aipilot:settings-open', onOpen)
        return () => window.removeEventListener('aipilot:settings-open', onOpen)
      }, [])
      React.useEffect(() => {
        if (openState.open) reloadConfig()
      }, [openState.open, reloadConfig])
      if (!openState.open) return null
      const settingsModeValue = settingsMode === null || !MODES.some(mode => mode.id === settingsMode)
        ? (openState.mode === null ? 'agent' : openState.mode)
        : settingsMode
      return h(AipilotOverlayDialog, {
        title: t('settings.title'),
        icon: h(AipilotSettingsGlyph),
        closeLabel: t('close.label'),
        className: 'dsh-aipilot-settings-dialog',
        onClose: () => setOpenState(previous => ({ ...previous, open: false })),
      }, h(AipilotSettings, {
        t,
        sessionId: openState.sessionId,
        activeTask: openState.activeTask,
        runCommand,
        settingsMode: settingsModeValue,
        onSettingsModeChange: setSettingsMode,
        config,
        configLoading,
        configError,
        reloadConfig,
      }))
    }

    /**
     * Plugin-manager settings tab: shared server access and language.
     */
    function AipilotPluginSettings({ t }) {
      const [config, setConfig] = React.useState(null)
      const [draft, setDraft] = React.useState(null)
      const [busy, setBusy] = React.useState(null)
      const [error, setError] = React.useState(null)
      const [notice, setNotice] = React.useState(null)
      const alive = React.useRef(true)
      React.useEffect(() => {
        alive.current = true
        return () => { alive.current = false }
      }, [])
      const load = React.useCallback(() => {
        requestApi('config.get', {}).then((data) => {
          if (!alive.current) return
          const next = normalizeConfig(data)
          setConfig(next)
          setDraft({
            language: next.language.mode,
            languageLabel: next.language.label ?? '',
            ...next.server,
            port: String(next.server.port),
            git: { ...next.gitSync },
          })
        }, (reason) => {
          if (alive.current) setError(reasonMessage(reason))
        })
      }, [])
      React.useEffect(() => { load() }, [load])
      const save = () => {
        if (draft === null) return
        setBusy('save')
        setError(null)
        requestApi('language.save', { mode: draft.language, label: draft.languageLabel })
          .then(() => requestApi('server.save', {
            server: {
              enabled: draft.enabled,
              host: draft.host,
              port: Number(draft.port),
              token: draft.token,
              deviceName: draft.deviceName,
            },
          }))
          .then(() => requestApi('git.save', {
            gitSync: {
              enabled: draft.git.enabled,
              remote: draft.git.remote,
              branch: draft.git.branch,
              autoCommit: draft.git.autoCommit,
              autoPush: draft.git.autoPush,
            },
          }))
          .then(() => {
            if (!alive.current) return
            setNotice(t('plugin.saved'))
            setBusy(null)
            load()
          }, (reason) => {
            if (!alive.current) return
            setError(reasonMessage(reason))
            setBusy(null)
          })
      }
      const action = (label, work) => {
        setBusy(label)
        setError(null)
        work().then(() => {
          if (!alive.current) return
          setNotice(t('plugin.saved'))
          setBusy(null)
          load()
        }, (reason) => {
          if (!alive.current) return
          setError(reasonMessage(reason))
          setBusy(null)
        })
      }
      const field = (key, label, control) => h('label', { key, className: 'dsh-aipilot-field' },
        h('span', { className: 'dsh-aipilot-label' }, label), control)
      if (draft === null) {
        return h('div', { className: 'dsh-aipilot-settings' },
          error === null ? h('div', { className: 'dsh-aipilot-loading', role: 'status' }, t('settings.loading'))
            : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, error))
      }
      const disabled = busy !== null
      return h('div', { className: 'dsh-aipilot-settings' },
        h('section', { className: 'dsh-aipilot-section' },
          h('h3', { className: 'dsh-aipilot-section-title' }, t('plugin.title')),
          h('p', { className: 'dsh-aipilot-section-hint' }, t('plugin.hint')),
          field('language', t('language.label'), h('select', {
            className: 'dsh-aipilot-input',
            value: draft.language,
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, language: event.target.value })),
          },
          h('option', { value: 'ru' }, t('language.ru')),
          h('option', { value: 'en' }, t('language.en')),
          h('option', { value: 'auto' }, t('language.auto')),
          h('option', { value: 'custom' }, t('language.custom')))),
          draft.language === 'custom' ? field('language-custom', t('settings.language.customLabel'), h('input', {
            className: 'dsh-aipilot-input',
            type: 'text',
            maxLength: 150,
            value: draft.languageLabel ?? '',
            placeholder: t('settings.language.customPlaceholder'),
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, languageLabel: event.target.value.replace(/[\r\n]+/g, ' ').slice(0, 150) })),
          })) : null,
          h('div', { className: 'dsh-aipilot-checks' },
            h('label', { className: 'dsh-aipilot-check' },
              h('input', {
                type: 'checkbox',
                checked: draft.enabled,
                disabled,
                onChange: event => setDraft(previous => ({ ...previous, enabled: event.target.checked })),
              }),
              h('span', null, t('plugin.server')))),
          field('host', t('plugin.host'), h('input', {
            className: 'dsh-aipilot-input',
            type: 'text',
            value: draft.host,
            placeholder: '192.168.1.10',
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, host: event.target.value })),
          })),
          field('port', t('plugin.port'), h('input', {
            className: 'dsh-aipilot-input',
            type: 'number',
            min: 1,
            max: 65535,
            value: draft.port,
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, port: event.target.value })),
          })),
          field('token', t('plugin.token'), h('input', {
            className: 'dsh-aipilot-input',
            type: 'password',
            value: draft.token,
            autoComplete: 'off',
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, token: event.target.value })),
          })),
          field('deviceName', t('plugin.device'), h('input', {
            className: 'dsh-aipilot-input',
            type: 'text',
            value: draft.deviceName,
            placeholder: 'home-pc',
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, deviceName: event.target.value })),
          })),
          h('div', { className: 'dsh-aipilot-stats' }, t('plugin.deviceId') + ': ' + (config?.server.deviceId ?? '')),
          config?.server.lastSyncAt ? h('div', { className: 'dsh-aipilot-stats' },
            t('plugin.lastSync') + ': ' + new Date(config.server.lastSyncAt).toLocaleString()) : null,
          config?.server.lastError ? h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' },
            t('plugin.lastError') + ': ' + config.server.lastError) : null,
          h('div', { className: 'dsh-aipilot-row-actions' },
            h('button', { className: 'dsh-aipilot-btn', type: 'button', disabled, onClick: save }, t('settings.save')),
            h('button', {
              className: 'dsh-aipilot-btn',
              type: 'button',
              disabled,
              onClick: () => action('test', () => requestApi('server.test', {})),
            }, t('plugin.test')),
            h('button', {
              className: 'dsh-aipilot-btn',
              type: 'button',
              disabled,
              onClick: () => action('sync', () => requestApi('server.sync', {})),
            }, t('plugin.sync')))),
        h('section', { className: 'dsh-aipilot-section' },
          h('h3', { className: 'dsh-aipilot-section-title' }, t('plugin.git')),
          h('p', { className: 'dsh-aipilot-section-hint' }, t('plugin.git.hint')),
          h('div', { className: 'dsh-aipilot-checks' },
            h('label', { className: 'dsh-aipilot-check' },
              h('input', {
                type: 'checkbox',
                checked: draft.git.enabled,
                disabled,
                onChange: event => setDraft(previous => ({ ...previous, git: { ...previous.git, enabled: event.target.checked } })),
              }),
              h('span', null, t('plugin.git'))),
            h('label', { className: 'dsh-aipilot-check' },
              h('input', {
                type: 'checkbox',
                checked: draft.git.autoCommit,
                disabled,
                onChange: event => setDraft(previous => ({ ...previous, git: { ...previous.git, autoCommit: event.target.checked } })),
              }),
              h('span', null, t('plugin.gitAutoCommit'))),
            h('label', { className: 'dsh-aipilot-check' },
              h('input', {
                type: 'checkbox',
                checked: draft.git.autoPush,
                disabled,
                onChange: event => setDraft(previous => ({ ...previous, git: { ...previous.git, autoPush: event.target.checked } })),
              }),
              h('span', null, t('plugin.gitAutoPush')))),
          field('gitRemote', t('plugin.gitRemote'), h('input', {
            className: 'dsh-aipilot-input',
            type: 'text',
            value: draft.git.remote,
            placeholder: 'https://example.com/aipilot-sync.git',
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, git: { ...previous.git, remote: event.target.value } })),
          })),
          field('gitBranch', t('plugin.gitBranch'), h('input', {
            className: 'dsh-aipilot-input',
            type: 'text',
            value: draft.git.branch,
            disabled,
            onChange: event => setDraft(previous => ({ ...previous, git: { ...previous.git, branch: event.target.value } })),
          })),
          config?.gitSync.lastSyncAt ? h('div', { className: 'dsh-aipilot-stats' },
            t('plugin.gitLast') + ': ' + new Date(config.gitSync.lastSyncAt).toLocaleString()) : null,
          config?.gitSync.lastError ? h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' },
            t('plugin.lastError') + ': ' + config.gitSync.lastError) : null,
          h('div', { className: 'dsh-aipilot-row-actions' },
            h('button', {
              className: 'dsh-aipilot-btn',
              type: 'button',
              disabled,
              onClick: () => action('git-sync', () => requestApi('git.sync', {})),
            }, t('plugin.gitSync')))),
        error === null ? null : h('div', { className: 'dsh-aipilot-inline-error', role: 'alert' }, error),
        notice === null ? null : h('div', { className: 'dsh-aipilot-notice', role: 'status' }, notice))
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.commands'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, ru }), 'AI Pilot: dictionaries')
        ctx.slots.inject('conversation.chat.commandview', () => ctx.slots.register({
          name: 'conversation.chat.commandview',
          key: 'aipilot',
          locale: NS,
        }, AipilotCommandRow))

        const stores = new Map()
        const storeFor = (sessionId) => {
          let store = stores.get(sessionId)
          if (store === undefined) {
            store = createOpenStore()
            stores.set(sessionId, store)
          }
          return store
        }
        const injectFor = (sessionId) => ({
          store: storeFor(sessionId),
          runCommand: async (line) => {
            const result = await ctx.remote.commands.execute(sessionId, line, [])
            if (!result.ok) return `${result.error.message} (${result.error.code})`
            if (result.value === undefined) return `Unknown command: ${line}`
            if (result.value.result.kind === 'error') return result.value.result.text || 'AI Pilot command failed'
            return null
          },
        })

        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right',
          id: 'aipilot',
          order: 10,
          locale: NS,
          inject: injectFor,
        }, AipilotButton))
        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right',
          id: 'aipilot-settings',
          order: 11,
          locale: NS,
          inject: injectFor,
        }, AipilotSettingsButton))
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'aipilot-history',
          order: 20,
          locale: NS,
        }, AipilotSidebarHistory))
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'aipilot-markdown',
          order: 21,
          locale: NS,
        }, AipilotDocsButton))
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'aipilot-digest',
          order: 22,
          locale: NS,
        }, AipilotDigestButton))
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'aipilot-memory',
          order: 23,
          locale: NS,
        }, AipilotMemoryButton))
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'aipilot-web',
          order: 24,
          locale: NS,
        }, AipilotWebButton))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'aipilot-history-overlay',
          order: 80,
          locale: NS,
        }, AipilotHistoryOverlay))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'aipilot-settings-overlay',
          order: 81,
          locale: NS,
        }, AipilotSettingsOverlay))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'aipilot-markdown-overlay',
          order: 82,
          locale: NS,
        }, AipilotDocsOverlay))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'aipilot-memory-overlay',
          order: 83,
          locale: NS,
        }, AipilotMemoryOverlay))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'aipilot-web-overlay',
          order: 87,
          locale: NS,
        }, AipilotWebOverlay))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'aipilot-task-detail-overlay',
          order: 83,
          locale: NS,
        }, AipilotTaskDetailOverlay))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'aipilot-task-plan-overlay',
          order: 84,
          locale: NS,
        }, AipilotTaskPlanOverlay))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'aipilot-task-report-overlay',
          order: 85,
          locale: NS,
        }, AipilotTaskReportOverlay))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'aipilot-digest-overlay',
          order: 86,
          locale: NS,
        }, AipilotDigestOverlay))
        ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
          name: 'conversation.chat.turnTail',
          id: 'aipilot-summary',
          order: 30,
          locale: NS,
          inject: injectFor,
        }, AipilotTurnTail))
        ctx.slots.inject('settings.plugins.tab', () => ctx.slots.register({          name: 'settings.plugins.tab',
          id: 'aipilot',
          order: 40,
          label: 'AI Pilot',
          locale: NS,
        }, AipilotPluginSettings))
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'aipilot-current',
          order: 14,
          locale: NS,
          inject: injectFor,
        }, AipilotCurrentTask))
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'aipilot-panel',
          order: 15,
          locale: NS,
          inject: injectFor,
        }, AipilotPanel))
      },
    }
  },
})
