# AI Pilot

AI Pilot is a task and working-mode layer for the DeepSeek Harness chat. User
messages become tasks automatically, while mode, stage, and final-result prompts
live in a local SQLite database.

Installation on another computer: [INSTALL.en.md](../INSTALL.en.md).

## Modes

- **Agent** — the first and primary mode: execute the active task step by step.
  The plan and every step are confirmed interactively: a "Confirm plan" card and
  a "Confirm step" card with actions, criteria, and questions. Auto skips only
  question-free steps and keeps the plan confirmation; force «!» confirms all.
- **Project** — long-running work: project library, Stage/Step/Gate, and a
  deterministic runbook. Plan and step gates behave like Agent.
- **Architecture** — design the solution without changing files.
- **Plan** — prepare a plan; AI Pilot then asks whether to execute it.
- **Review** — review the architecture or plan.
- **Layout** — implement a UI from an image/Figma/brief and save files into the
  project.

## Project mode: library and runbook

The project library lives in `.aipilot/project/` and has four Markdown owners:

- `PROJECT_DEFINITION.md` — purpose, audience, requirements, boundaries;
- `ARCHITECTURE.md` — accepted architecture, interfaces, constraints, risks;
- `STAGE_PLAN.md` — current stage, stages, decision gates, next;
- `OPERATION_MEMORY.md` — current focus, facts, open questions, next step.

`project.json` stores the monotonic version and file hashes. Writes are atomic
and check `expectedVersion`; on a conflict, call `project.get`, read the current
version, and retry. Use the `aipilot` tool:

- `project.init` — create missing files;
- `project.get` — read one file or the whole library (3 000-character cap);
- `project.save` — save a file with the current version.

The library is injected into the prompt **only in Project mode**, capped at
3 000 characters; other modes pay no extra tokens.

### Deterministic runbook

After the plan is confirmed, create a runbook:

1. `run.plan` — ordered steps with checks; at most 48.
2. `run.next` — return only the current step; the host rejects skipping.
3. Do the work and run the checks.
4. `run.complete` — close the current step; non-empty `evidence` is required.
5. On a blocker, call `run.block` with the exact reason.

`run.status` is read-only. A final `result` does not pass until the runbook is
`done`. A copy is stored at `.aipilot/plans/<task>.runbook.json`, and progress is
visible in the task card and Details window.

### Depth and dynamic stages

AI Pilot chooses depth:

- `quick` — up to 1 stage, 3 steps, 1 iteration;
- `standard` — up to 4 stages, 8 steps, 2 iterations;
- `deep` — up to 8 stages, 16 steps, 3 iterations;
- `epic` — up to 12 stages, 32 steps, 5 iterations.

The model records it with `assess` and may supply a dynamic `blueprint`
(stages → steps). If `assess` was not called, `plan` infers depth from the
number of plan items. Users override it with
`/aipilot depth quick|standard|deep|epic|auto`. Only a compact depth block
(1 800 chars max) enters the prompt, so small tasks do not pay for a large
plan. `run.plan` with `fromBlueprint:true` flattens stages into the runbook.

### Memory window

The database icon in the left sidebar opens **Project memory**: the four
`.aipilot/project/` files are editable in a textarea with optimistic version
checks. History, digest, `.md`, and memory sidebar entries are icon-only; labels
are available as tooltips.

### Web access

The globe icon in the left sidebar and the **Open web server** button in AI Pilot
settings open the same detailed window. The settings section now contains only
its heading and that button: status, URLs, refresh, credentials and 2FA moved
into the web-server window. The server is off by default. Set a login and a
password of at least 8 characters, then press **Enable**.

2FA lives in the same window under "Two-factor authentication". **Enable 2FA**
creates a pending secret and shows its QR and manual secret; closing and
reopening the window restores the same pending QR. A six-digit code atomically
promotes it. Reconfiguring never disables an active credential until the new
code is confirmed; **Disable 2FA** clears both the active and pending secrets.
The public web config exposes only `twoFactorPending`, never the secrets.

- **This computer** — `127.0.0.1:3331`.
- **Local network** — `0.0.0.0:3331`; a phone opens `http://<LAN-IP>:3331`.
- **Internet** — also `0.0.0.0`, and plain HTTP is allowed; traffic is not
  encrypted. Add a reverse proxy and enable "trust X-Forwarded-Proto" for
  HTTPS. The tunnel, DNS, router and firewall are configured separately.

Port 3331 serves the native DSH Web UI: project selection, chats, questions and
AI Pilot modes. In the web version, web-server settings cannot be opened or
queried (`web.*` → 403, `config.get` omits `web`). Project memory is read-only:
`project.save`/`project.init` → 403 and the textarea is read-only. The proxy
obtains the DSH browser cookie through `connection.authenticatedUrl`, so the
custom login does not produce "Sign-in failed". Passwords are scrypt hashes,
sessions are HMAC cookies, and repeated failures are rate-limited. Stopping the
server closes the port; the next Harness start reopens it when it was enabled.

## Tasks and pipeline

- With AI Pilot enabled, a new user message creates a task when none is active.
  A message during an active task is a follow-up.
- A task starts in the **planning** stage. Before the plan AI Pilot has a
  preparation window: it decides what it needs (inspect screenshots, links, and
  data, run preparation commands, save input files) and then saves the plan.
  After the plan (phase `plan-review` and later) project mutations (`write`,
  `edit`, `apply_patch`, `pwsh`, `bash`, `terminal`, `run_code`) are blocked
  until the interactive confirmation.
- The model saves the plan with the `aipilot` tool action `plan`.
- In **agent** mode the plan enters `review`; `review approved:true` opens the
  interactive plan card with a confirmation button. After the user confirms,
  the task moves to `executing`.
- In **layout** mode the plan enters `review`; after `review approved:true`,
  AI Pilot automatically sends the task to execution.
- In **plan** mode the plan enters `awaiting-approval`; execution starts only
  when the user sends `/aipilot execute`, and `/aipilot revise` sends it back.
- The preparation window is limited to phases `intake`/`planner`. After the
  plan, mutations stay blocked in review/awaiting-approval and in planning with
  phase `plan-review` for plan/review/architecture/layout.
- After execution the model saves a final result; a task can be marked `done`
  only when that result passes.

## Interactive plan and step confirmation

- **Plan.** After `aipilot plan` the model calls `aipilot review approved:true`.
  In **Agent** mode the plugin opens a card through `ctx.userQuestions.ask()`:
  task title, full plan, criteria, open questions, one confirm option, and an
  **answer field**. Text typed there is the user's answer: it returns as
  `feedback`, the plan is revised and confirmed again without a separate
  "request changes" button. Closing the card without text waits for a message.
- **Steps.** Before each plan step the model prints the full step plan in the
  **chat** as Markdown (`## Step N/M`, actions, files, criteria, questions) and
  then calls `aipilot step` with `stepIndex`, `title`, `detail`, `criteria`, and
  `questions`. The host checks the last assistant replies: without the step
  Markdown the confirmation does not open. The card is only the control; the
  side panel is not needed for steps. Typed text is again the user's revision.
- **Decomposition.** A large build (application, service, refactor) gets a full
  plan with stages, files, interfaces, verification, and risks. A stepwise
  knowledge task (research, overview, story) first clarifies scope, depth,
  format, and audience, then plans sections/facts. A small task gets a
  one-step plan whose approval counts as the step confirmation.
- **Auto-approve.** The **Auto** button in the AI Pilot mode row toggles
  `/aipilot auto on|off` live: tool approvals and step cards without questions
  are skipped and the confirmation is recorded automatically. The plan card
  stays interactive; on a mismatch, an important clarification, an error or a
  blocker the orchestrator asks the user. The step is still printed in the chat
  as Markdown before its tool call.
- **Force «!».** The red **!** button next to Auto (command
  `/aipilot force on|off`) confirms absolutely everything: the plan, steps with
  questions, and tool approvals. The model records assumptions instead of
  asking.
- **Hard guard.** `planningGuardReason` blocks project changes in `review`
  before the plan confirmation and in `executing` while
  `confirmedStep < stepIndex`; the message names the exact action (`review` or
  `step`).
- **Storage.** `planConfirmedAt`, `confirmedStep`, `gateIndex`, `gateTitle`,
  `gateState`, and `gateAt` are part of projection v8 and the task card.

## Mode settings and prompt database

The AI Pilot panel above the composer contains only the mode switcher. Tasks
and history live in the separate **AI Pilot history** window; settings open from
the gear button.

For each mode you can add, edit, enable/disable, and reorder prompt instructions.
They are concatenated in order into the mode prompt.

Database: `%USERPROFILE%\.dsh\aipilot\aipilot.db` (or
`DSH_HOME/aipilot/aipilot.db`).

Tables:

- `prompts` — instruction cells per mode;
- `prompt_revisions` — instruction revision history;
- `workflow_steps` — executable steps and stages;
- `settings` — final result and memory compression settings;
- `memories` — full task plans and durable memory;
- `results` — saved final results and validation state;
- `request_log` — requests referencing instruction revisions;
- `session_projects` — project path for memory.

Project memory: `<project>/.aipilot/memory.db`.

On first run each mode is seeded from `prompts/modes/*.md`. Stage instructions live
in `prompts/stages/*.md`:

```text
prompts/base.md
prompts/modes/{architecture,plan,review,layout,agent}.md
prompts/stages/{none,planning,review,awaiting-approval,executing,done}.md
```

Every request gets base, the selected mode's SQLite prompt rows, the current stage
instruction, compressed task memory, and the final-result settings.

### Instruction history

Each instruction is a `prompts` cell with a current revision. Editing creates a
new `prompt_revisions` row; restoring an older revision creates another revision
instead of overwriting history. Deletion is soft: the cell is archived and its
revisions remain. Settings exposes a **History** view with restore.

Request records (`request_log`), results, and memory chunks reference
`prompt_id` + `prompt_revision_id` instead of copying the instruction body. This
saves space and keeps provenance verifiable.

### Workflow steps

Steps live in `workflow_steps` and run by stage:

- `recall` — inject relevant project-memory chunks;
- `clarify` — resolve only ambiguities that change implementation;
- `research` — verify the code and assumptions;
- `plan` — build an executable plan;
- `review` — review the plan before execution;
- `execute` — implement the plan;
- `verify` — verification checklist;
- `summarize` — short post-task summary;
- `chunk` — split and archive into project memory;
- `handoff` — short result handoff.

Initial presets live in `prompts/steps/*.md` and `prompts/stages/*.md`; they are
seeded on first run. Settings shows their order and enabled state.

### Project memory and token economy

After a task completes, the host writes a short summary and semantic chunks to
`<project>/.aipilot/memory.db`. Chunks are keyword-indexed; only the top N
(default 3) and a bounded length enter the request.

The prompt budget is `maxPromptTokens` (default 6000) and is hard-truncated. In
addition:

- the board in the prompt is capped at 10 tasks;
- final-result requirements appear only in the execution stage;
- full plans/history stay in the database; only compressed text enters context;
- revision and chunk ids replace copied text.

### Retry after error

`request_log` has a stable request key; an error updates the row, and a retry
updates that same row to success. Results with the same `attempt_key` are
updated rather than duplicated. For instructions, `prompts.markError` marks a
revision as errored, and the next edit with the same `retryKey` replaces it with
a successful revision.

## Final result

Final result is a separate setting independent of modes:

- enabled;
- title and instructions;
- criteria (one per line);
- whether files and checks are required.

For the active task, Settings contains a result form: summary, files, checks,
criteria, notes; Save and Validate. Results are stored in SQLite. The model saves
a result with the `aipilot` action `result`. Marking a task done is rejected until
the result passes.

## Memory compression

Full plans and task memory are stored in SQLite. The model sees a compressed
version (headings, bullets, start/end) limited by `maxChars`; the full text stays
in the database and is editable in Settings. The model can add durable memory via
`aipilot` action `memory`.

### Language and hard contract

Settings offer **Russian**, **English**, or **Auto**. The value is stored in
SQLite and applied to every AI Pilot request as a `HARD REQUEST CONTRACT`:

- replies, explanations, and user-facing task output use the selected language;
- plans, `## Шаг N/M` headings, actions, criteria, questions and summaries use
  the selected language even when the mode/stage template is English;
- code, paths, commands, logs, and quotes are not translated;
- auto mode detects the task text language and falls back to Russian when
  ambiguous;
- mode or task text cannot override the contract.

### Request UI

While AI Pilot is active, the task is shown with a `dsh-aipilot-message-trace`
card: the `AI Pilot · mode` kicker, the task title and one **Details** row. All
current steps, stages, plan items and reviews live inside that disclosure; the
error line and **Continue** button appear beside it when needed. Deep details
(prompts, events, responses) open in a separate window from the icon button.
Stages and steps render in every mode, including **Project**, **Architecture**,
**Plan**, **Review** and **Layout**. While the task runs, the card is docked above
the composer; when the task is done, the same card stays at the end of the
assistant turn.

- **AI Pilot history** — a clock button in the left Harness sidebar opens a
  separate window with all local and server requests: device, mode, status,
  summary, and request id.
- **AI Pilot settings** — a gear button on the right side of the composer opens
  a separate settings window styled like history.
- The AI Pilot panel keeps only the mode switcher; tasks, history and settings
  are separate windows.

### Current task and completion summary

The card above the composer and the card at the end of the turn are the same
`dsh-aipilot-message-trace` block. There is no progress bar or percentage; a
permanent whale left of the chat reflects the task state. The visible card holds
only the kicker, title and a **Details** row; for a completed task all chips read
`done` and the final summary sits inside **Details**. Other tasks are available
in **AI Pilot history** under “Tasks”; the **History** button in the left Harness
sidebar opens the full task list and request history. Time and tokens are not
shown, and the card is not
duplicated for the same task within a browser session.

Next to the changed-files block, the closing turn shows an **AI Pilot materials**
card (`dsh-aipilot-artifacts`): Plan, Report, Result, Checks, Files, Task memory
and Design spec. Only artifacts that exist produce a row; `task.documents.get`
supplies sizes and previews, and the row opens the existing viewer with the full
text. Four rows show at once, the rest behind **All materials**.

The final AI Pilot answer also ends with a compact work summary. If `.md` files
are meant for the user, the instruction requires showing them (path/link and
rendered preview), not merely mentioning them.

### Markdown files

The **Markdown files** button in the left Harness sidebar opens a viewer for all
`.md`/`.markdown` files in the workspace. When several live workspaces exist, the
window offers a workspace selector.

- recursive file list with search, directory grouping, and internal `.md` link
  navigation;
- **Preview** renders headings, lists, tables, code fences, quotes, links, and
  images; **Raw** shows the source;
- relative images are served through authenticated
  `GET /aipilot/markdown/asset`; SVG and non-image files are rejected;
- limits: 3000 files, depth 16, 1 MB per Markdown file, 5 MB per image; service
  directories (`node_modules`, `.git`, `.aipilot`, build directories) are
  excluded;
- raw HTML is escaped; `javascript:`/`data:` links are blocked.

### Queue and completion

AI Pilot does not submit phase follow-ups into the inbox while the agent is
still running. Tool-path follow-ups (`plan`, `review`, `execute`) wait for
`agent/status = idle`, then re-check the stage and start the next phase. This
removes internal phase messages from the chat queue. User commands
`execute`/`revise` submit immediately because the agent is already idle.
If the agent does not become idle within 30 seconds, the follow-up is skipped
and logged instead of filling the queue. Phase messages use source
`aipilot-phase` and start with `AI Pilot task phase`, not a raw HTML marker.

### History and logs

Every history item expands on click: full summary/error, detail JSON for
plan/result, request/session/task ids, prompt ref, and timestamps.
`request_log.detail` is an additive column; plan, review, result, and blocked
events store their details for later inspection.

### Current/previous task card

The `dsh-aipilot-message-trace` card above the composer and at the end of the
turn:
- active task — kicker, title and one **Details** row;
- completed task — `Completed`, all chips `done` inside **Details**;
- steps, stages, plan items and reviews only inside **Details**, no duplicates;
- `Steps X/Y` from the mode workflow; when a mode returns no rows, numbered
  chips are built from the stored `stepTotal`, so new modes still show steps;
- `Plan item A/B`;
- `Stage N/11`;
- `Gate: N/M · waiting | confirmed | revise` in **Agent** and **Project** modes,
  driven by `planConfirmedAt`/`confirmedStep`.

Exact per-item plan progress is not stored yet: A is 0 while active and B when
completed. This limitation is shown in the UI and plan.

### Shared history server

Run one instance on a separate machine:

```bash
node server.js --host 0.0.0.0 --port 8787 --token <secret>
```

In **Settings → Plugins → AI Pilot** set host, port, token, and device name. Test
and manual sync are available there.

The server stores SQLite history from all devices. Entries are idempotent by
`request_id`; each installation has its own `device_id`. Runs use a lease: the
same `dedupe_key` cannot run on two devices at once, and `plan` claims a lease
before saving. Expired leases are released automatically. The plugin syncs in
the background and shows remote rows in History.

If the server is unavailable, local work continues and the error is shown in
settings. Use a token and keep the server off the public internet without
TLS/reverse proxy.

## Layout

**Layout** uses an intake → spec → plan → review → execute pipeline:

1. **Source:** a Figma frame (`node-id`), screenshot/image, or text brief. It
   never invents a design without a source.
2. **Design intake:** images are inspected with the image tool; Figma calls the
   `aipilot` action `design` with `source: "figma"`.
   - with `FIGMA_TOKEN`, the plugin fetches node metadata and a PNG render into
     `<project>/.aipilot/design/<task>/`;
   - without a token/network, it returns a precise export/token error.
3. **Design spec:** saved with action `design`: source, tokens, typography,
   spacing, components, states, assets, viewports, acceptance, deviations.
   A layout `plan` is rejected without it.
4. **Plan:** source → spec → real file map → components → responsive → assets →
   visual verification → risks.
5. **Review:** checks source coverage, tokens/components, responsive behavior,
   accessibility, real files, and screenshot/frame comparison.
6. **Execute:** writes real UI files, reuses the project stack, runs
   build/check/preview, captures/inspects 1440/768/390, and fixes visible gaps.
7. **Result:** requires a UI file and a visual check (`screenshot`/`preview`/
   `viewport`) or an explicit `visual verification unavailable: <reason>` check.

### Time and tokens per task

AI Pilot no longer renders task time or tokens in the task card, task detail,
or history; the standard DSH token footer is unchanged. `startedAt` and
`tokens*` remain in the internal projection for compatibility.

## One chat, no subagents

AI Pilot works only in the current chat. Prompts no longer require
planner/manager subagents; while a task is active, the `subagent`,
`subagent_fork`, and `workflow` tools are denied by a guard, so no new
"Untitled" sessions are created. Update `aipilot progress` after each workflow
step or plan item.

## Task mode and steps

Each task stores its own `mode`, fixed at start; changing the AI Pilot mode does
not rewrite a completed task. The task card, chat message, history, and detail
show `task.mode`, not the current session mode. A completed task with
`stepIndex=0` shows `stepTotal` (for example `10/10`), not `0/10`; fallback uses
the workflow steps of its mode.

## Planning guard

Before the plan (stage `planning`, phase `intake`/`planner`) preparation is
allowed: reading screenshots/links/data, preparation commands, and saving input
files such as `.aipilot/design/<task>/`.

- In **agent** mode, after the plan is saved (stage `review`) mutations are
  blocked until the plan confirmation; in `executing` they are blocked until the
  current step is confirmed (`confirmedStep >= stepIndex`). The message names
  the exact action (`review` or `step`).
- In plan-first modes, after the plan `isPlanningMutation(exec)` blocks
  `write`/`edit`/`apply_patch` and real shell mutations until
  `review approved`/execute.
- Read-only commands stay allowed after the plan: `Select-String`,
  `Get-Content`, `Get-ChildItem`, `Test-Path`,
  `git status/diff/log/show`, `rg`, `grep`, `ls`, `node --check`.
- `autoApprove` removes the step gate: confirmation is recorded automatically.

### Orchestrator texts and the instruction editor

- The mode instruction editor ("Mode prompts") is `rows: 16` with
  `min-height: 360px`: 5–6× taller than before and vertically resizable.
- Settings include an "Orchestrator texts" section: the base prompt and the
  `none`, `planning`, `review`, `awaiting-approval`, `executing`, `done` stage
  prompts. Each is a large textarea (rows 12, min-height 220px) with a Save
  button.
- Texts live in the `prompt_texts` table (`key`, `body`, `updated_at`), are
  returned by `config.get` as `texts`, and are saved through `texts.save`.
- `ensurePromptTexts` seeds missing keys from `prompts/*.md` but never
  overwrites existing rows, so user edits survive plugin upgrades.
- Prompt assembly and the Details window read `base`/`stage:*` from the database
  with a file fallback, so edits apply on the next turn after the host reload.
- Review findings and improvements: [REVIEW_ORCHESTRATOR.md](REVIEW_ORCHESTRATOR.md).

### History, `.md` and settings windows

- Sizes: history up to `min(980px, 100vw-32px)` and `min(90vh, 920px)`;
  settings up to `min(1180px, 100vw-32px)` and `min(92vh, 980px)`; the `.md`
  viewer up to `min(1400px, 100vw-32px)` and `min(92vh, 980px)`. On narrow
  screens the width is `100vw-16px` and the height up to `94vh`.
- The title/close header (`dsh-aipilot-history-dialog-head`) sits outside the
  scrolling body (`dsh-aipilot-dialog-body`), so it stays pinned while the body
  scrolls.
- Inner font is larger: history and settings 12–14px, inputs 13px, Markdown
  14px (headings 24/20/17), code and tables 12px.
- The left sidebar button is labelled `.md`; the window title remains
  "Markdown files".

### Details window

The **Details** button opens the full task window. The host API `task.detail.get`
serves it in one request from the live Session plus SQLite.

- **Major steps**: top-level plan items (nested sub-bullets are step details, not
  separate gates) with done/current/pending state and the confirmation mark;
  workflow steps with kind/stage/title and instruction body in collapsible rows.
- **Orchestrator prompts**: the last assembled prompt (base + mode + stage +
  workflow + gate + memory + final), the mode prompt cells with bodies, the stage
  prompt, compressed task memory, recalled project memory, and the instruction
  cell/revision ref. Every block renders in full, without its own scrollbar, and
  with a visible frame.
- **No inner scrolling**: responses, memory, workflow, history, markdown code,
  and tables do not scroll on their own; only the window body and file lists
  scroll. Text inputs and editors keep their scrolling.
- **Agents**: the root agent (session id, preset, cwd, origin, provider/model,
  depth) and direct subagents by `parentSession`; AI Pilot runs subagent-free, so
  it usually shows "None — one chat".
- **Request responses**: user messages and assistant answers in the task's turn
  window (`turn/start` after `startedAt` through the last `lastTurn` `turn/end`),
  with turn/step, time, and model. Service `aipilot-phase` messages and question
  card replies are excluded. Limits: 80 messages, 20 000 characters per message,
  with a truncation note.
- **Orchestrator events**: `request_log` rows for the task (plan/review/step/
  result/status) with summary and time.

For a non-live Session the API fails; the window keeps the already loaded result
and memory. The client half needs a GUI page refresh after a plugin update.

## Completed task

A `done` task shows `Done` in the task card instead of the last active phase
(`Executing 8/11`). `phaseReached` remains history; stage/step chips are
marked complete for done tasks. This prevents the task from looking active.

## Task block at the message

The **Details** button opens a separate window with the plan, stages, final
result, files, checks, and notes. It does not open the AI Pilot panel. The chat
task card has four icon-only buttons — **Plan**, **Report**, **Summary**,
**Details** — in a narrow vertical column; their labels appear as hover
tooltips (`title`/`aria-label`). Plan and report open compact windows with their
own markdown scroll (`dsh-aipilot-doc-scroll`), while Summary lists all
plan/report/question markdown files with a preview. Dialog bodies keep a bottom
inset. Standard English workflow-step titles are shown in Russian for the
Russian UI; custom configured titles are not replaced.

The running task renders only in the composer dock (`aipilot-current` /
`dsh-aipilot-trace-dock`). The transcript card (`aipilot-summary`,
`conversation.chat.turnTail`) is attached to a finished task only, so new output
lines never create a second card over the composer. The dock has an opaque
`bg-base` surface, `position:relative`, and `z-index:2`. The materials card is
rendered above the trace and both load their data in one `Promise.allSettled`,
so the turn tail appears once instead of growing after the first paint.

The `useTailStick` hook keeps the transcript at the floor while AI Pilot chrome
changes height: it finds the closest `[data-conversation-scroll]`, remembers
whether the reader was within 32 px of the floor, and restores `scrollTop` after
a ResizeObserver fires. If the reader scrolled up, it does nothing and never
steals manual scrolling.

### No-mode chat

Mode buttons can be deselected: clicking the active mode again turns AI Pilot
off, and the **No mode** chip disables it explicitly. The next prompt then goes
to ordinary chat and does not create an AI Pilot task. While a task is active,
turning the mode off is blocked so the task state is not lost.

AI Pilot info renders in `conversation.chat.turnTail`, bound to a completed turn:
the owner prop `turn.turn` is compared with `task.lastTurn`. The `sessionStorage`
flag that hid the block on remount is gone, so switching chat tabs keeps it. One
block belongs to the latest turn of the task: `lastTurn` is written on
`turn/start` and on `assistant/message` (important for auto tasks where the turn
starts before the task). If an AI Pilot session has no title, it gets
`AI Pilot: <task.title>` via `sessionTitle.rename`; an existing title is never
overwritten.

## Phase steering and errors

Automatic `plan → review → execute` transitions use
`agent/turn-stopping` + `agent.steer()`: the instruction enters the next step of
the open turn instead of creating a separate "requested execution" user turn.
One steer per stage/turn; listener errors do not break the turn.

Task `runState`: `idle|working|error|stopped`, with `lastError`. `turn/start`
sets `working`; `turn/end` sets `idle/error/stopped`. The task card shows a red
error line; a new turn resumes `working`. The task stays
active for retry.

## Projection and tool actions

Projection: `version/stateVersion = 10`; `parseState` accepts 5, 6, 7, 8, 9, and 10 for
soft migration; a missing `autoAll` migrates to `false`. `AI_PILOT_TOOL_ACTIONS` is the single schema/parser list; the
dead `phase` action is removed (`progress.phase` still sets the phase). The
`step` action opens the interactive step confirmation; `review` in agent mode
opens the plan card. The gate decision arrives in the `tool/result` JSON `gate`
field and is applied by the projection, not trusted from model arguments.

## Final result and auto-completion

A passing `aipilot` action `result` automatically moves the active task to
`done`: clears `activeTaskId`, sets `finishedAt`, `phase=report` 11/11,
`planDone=planTotal`, `stepIndex=stepTotal`. A separate `status done` is only for
manual/legacy closure. A failed result does not close the task: the mutation is
applied only after a successful tool result.

## Updating

AI Pilot settings include an **Updates** section. `update.check` reads
`aipilot-plugin/package.json` from GitHub `main` and compares semver with the
installed version; `update.apply` runs `git fetch --tags` and
`git pull --ff-only origin main` only when the plugin directory is in a Git work
tree whose origin is `lewka151/aipilot-harness`, the branch is `main`, and the
worktree is clean. Non-Git installations receive manual instructions and are
never overwritten. Restart DSH after a pull to reload the host half. Versions are
tagged `vMAJOR.MINOR.PATCH`.

## Auto-approve and force

Auto-approve is enabled by `/aipilot auto on` and disabled by
`/aipilot auto off`; it allows tool approval requests for the active task in
**Agent** and **Layout** modes, and in **Agent** it also skips step cards
without questions. The plan card stays interactive: starting a large plan still
requires the user's confirmation, and mismatches, important clarifications,
errors or blockers open an interaction. Force mode «!» (`/aipilot force on|off`)
confirms everything automatically, including the plan and steps with questions.
Only the user can enable it. It resets on task end/block/remove, task or mode
change, board reset, or AI Pilot off; a fork drops it, resume keeps it. Sandbox
policy and audit are unchanged.

## Commands

```text
/aipilot mode architecture|plan|review|layout|agent|project|off
/aipilot add <title>
/aipilot start [id]
/aipilot execute
/aipilot revise
/aipilot status <id> queued|blocked|done
/aipilot remove <id>
/aipilot auto on|off
/aipilot force on|off
/aipilot depth quick|standard|deep|epic|auto
/aipilot translate <lang> [--recraft]
/aipilot clear
/aipilot reset
/aipilot off
/aipilot list
```

Extra arguments and `active` in `status` are rejected; `active` is set only by
`/aipilot start`. `translation` is the internal mode of `translate`, so
`mode translation` is not accepted.

## Model tool

`aipilot` actions:

- `design` — save Figma/screenshot/text intake and the design spec; can export
  a Figma frame when `FIGMA_TOKEN` is available;
- `plan` — save the full plan and move to review/awaiting-approval;
- `review` — approve or reject the plan; in **Agent** it opens the interactive
  plan card (`detail`/`criteria`/`questions` appear on the card);
- `step` — open the interactive step card (`stepIndex`, `title`, `detail`,
  `criteria`, `questions`) and wait for the user confirmation;
- `memory` — save durable task memory;
- `result` — save and validate the final result;
- `add`, `status`, `remove`, `off`, `list` — board control.

Modes, starting tasks, auto-approve, execute, and revise are user-only.

## Web version

The Docker web delivery is temporarily disabled and removed from `main`; the
files and documentation are preserved in the `web-interface` Git branch. The
desktop profile is unaffected.

## Orchestrator, corrections and the whale

- **Chat corrections.** A message sent while a task runs is not a new task:
  `agent/inbox/inserted` records it in the task memory and appends "continue
  without resetting confirmed steps". DSH still chooses queue or steer delivery.
- **Continue.** The card button appears only after `error` or `stopped`;
  `task.resume` sends a follow-up from that point. A normal `idle` between steps
  does not show the button.
- **One row.** The visible card has no header/logo, metadata, current steps,
  stages or plan items — only the kicker, title and **Details**.
- **Whale.** The progress bar and percentage are removed. A permanent whale left
  of the chat uses 14 animations (`attention`, `thinking`, `working`,
  `working-terminal`, `idle-chart`, `done`, `error`, `idle`, `idle-read`,
  `idle-coffee`, `yawning`, `spouting`, `sleeping`, `carrying`). The SVGs are
  vendored from `Win-Hao/seek-on-dsh` (MIT, `whale/LICENSE`) and embedded by
  `npm run sync:whale`. The overlay is 128 px (96 px on mobile), floats with a
  CSS animation, restarts the SVG on every state change, picks idle flourishes
  randomly every 6–16 s and switches work tiers every 4–8 s. Modes: `anchor`
  (default) keeps it at the composer's left edge via a `conversation.input.left`
  marker; `roam` moves it across the harness, fleeing the pointer inside a
  220 px radius and ignoring it farther away. AI Pilot settings include a “Show
  the whale” toggle and a mode selector; the web version exposes neither the
  whale nor the setting.
- **History.** 50-row pages with `total`/`hasMore` and "Load more".

## Limitations

- The board and memory are per session; instruction history is profile-wide.
- Semantic memory chunks live in the project (`.aipilot/memory.db`); instructions
  live in the profile (`DSH_HOME/aipilot/aipilot.db`).
- Only one task can be active.
- Stages are policy plus a mutating-tool guard; complex side effects still need
  verification.
- Auto-approve weakens the safety net.
- Figma without access requires an export or token.
- Large plans are compressed in context; the full text remains in Settings.

