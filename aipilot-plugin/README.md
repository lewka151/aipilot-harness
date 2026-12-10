# @local/aipilot

AI Pilot for the DeepSeek Harness chat.

## Requirements

- **DeepSeek Harness** `>=0.2.2-rc.5 <0.3.0` —
  [repository](https://github.com/deepseek-ai/deepseek-harness) ·
  [docs](https://deepseek-harness.github.io/deepseek-harness/).
- **Git** — to clone the repository and receive updates:
  [git-scm.com/downloads](https://git-scm.com/downloads).
- **Node.js 24+ (optional)** — only for tests and the shared history server:
  [nodejs.org/en/download](https://nodejs.org/en/download).

The plugin itself has no `npm install`, build step, or npm runtime
dependencies; DSH Desktop supplies the runtime. Full per-OS installation for
Windows, Linux, and macOS: [INSTALL.md](INSTALL.md) ·
[INSTALL.en.md](INSTALL.en.md).

- Six modes: **Агент** (first, default), **Проект**, **Архитектура**, **План**,
  **Ревью**, **Вёрстка**.
- **AIP mark:** square two-tone icon (`icon.svg`) and inline `AipilotLogo` in the
  trigger, task card and settings.
- **Chat corrections:** typing while a task runs records the correction in the
  task memory and continues the task without resetting confirmed steps.
- **Continue:** the card button appears only after `error`/`stopped` and calls
  `task.resume` to continue from the last confirmed step.
- **Task card:** the visible card is the `AI Pilot · mode` kicker, the task title
  and one **Details** row; plan, steps, stages, reviews and counts live inside
  that disclosure.
- **Harness whale:** a permanent 128 px whale (96 px on mobile) maps 14 MIT
  animations (thinking, two work tiers, attention, review, done/error, random
  idle flourishes) to the task state. `anchor` (default) keeps it at the
  composer's left edge; `roam` moves it across the harness, fleeing the pointer
  within 220 px. It is hidden in the web build and can be switched off or moved
  to another mode in AI Pilot settings (on by default).
- **Project mode** keeps a versioned project library at `.aipilot/project/`
  (`PROJECT_DEFINITION`, `ARCHITECTURE`, `STAGE_PLAN`, `OPERATION_MEMORY`) and
  injects it only in this mode with a 3 000-character cap.
- **Deterministic runbook** for long tasks: `run.plan` → `run.next` →
  `run.complete` (evidence required) → `run.block`; a final result requires a
  completed runbook. Artifacts live at `.aipilot/plans/<task>.runbook.json`.
- **Adaptive depth:** `assess` records quick/standard/deep/epic with stage,
  step, and iteration limits; `depth` and `/aipilot depth` override it.
- **Editable memory window:** four project files with optimistic versions; the
  left sidebar entries are icon-only with hover tooltips.
- **Web access:** an optional login-protected reverse proxy on port `3331`
  exposes the native DSH Web UI (projects, chats, questions, AI Pilot modes) to
  phones and other browsers. Off by default; the globe icon in the left sidebar
  and the **Open web server** button in AI Pilot settings open the same detailed
  window (the settings section itself has only that button).
- **2FA:** TOTP in the detailed web-server window. Setup keeps a separate
  pending secret, restores the same QR when the window reopens, never disables an
  active credential until the new code is confirmed, and exposes only
  `twoFactorPending` in the public config.
- **Materials card:** the closing turn lists the task's plan, report, result,
  checks, files, memory and design spec next to the changed-files block; every
  row opens a readable viewer.
- **Progress and process:** the task card shows a visible summary row and one
  **Details** row; stage/step chips and the gate line sit behind the disclosure.
  The percentage progress bar is removed; the harness whale reflects the task
  state.
- **Markdown reader:** plans, reports and the `.md` browser use a roomy
  NoteDiscovery-style read-only layout with a 860 px column, scrollable code
  blocks and bordered tables; no edit controls.
- **Stable scroll:** growing AI Pilot chrome keeps a reader who was at the
  bottom pinned there and never pulls a reader who scrolled up.
- Tasks are created automatically from user chat messages.
- Plan → review → execute pipeline: layout auto-executes after approval, plan
  mode asks the user first.
- Agent mode is interactive: the orchestrator decomposes a large or stepwise
  task into numbered steps, prints every step in the chat as Markdown (heading,
  actions, files, criteria, questions), and requires a confirmation before
  project files change. The plan/step card has one confirm option and an answer
  field: typed text is the user's revision and is applied without a separate
  "request changes" button. A guard blocks premature edits.
- **Авто** auto-approves tool requests and question-free step cards, but the
  plan start still asks the user. On a mismatch, an important clarification, an
  error, or a blocker the orchestrator stops and asks the user.
- The red **!** button next to «Авто» enables force mode: absolutely everything
  is confirmed automatically (plan, steps, questions, tools). It can be toggled
  with `/aipilot force on|off`.
- Git-based self-update: AI Pilot settings → **Updates** compares the installed
  version with `main` on GitHub and, when the plugin is a clean clone of
  `lewka151/aipilot-harness`, runs `git pull --ff-only`. The host half reloads
  after a DSH restart; non-Git installations get manual instructions.
- Editable per-mode prompt sequences stored in a local SQLite database.
- Instruction history with revisions; prompt/result records reference cell and revision ids instead of copying bodies.
- Executable workflow steps: recall, clarify, research, plan, review, execute, verify, summarize, chunk, handoff.
- Project-local semantic memory at `<project>/.aipilot/memory.db`: completed tasks are compressed, chunked, and recalled by relevance.
- Token economy: compressed memory, top-N chunk recall, prompt token budget, and stable instruction refs.
- Failed result/prompt retries replace the existing error record instead of creating duplicates.
- Hard request contract with `ru` / `en` / `auto` reply language.
- One task trace card for running and completed tasks: title, mode, plan/step/
  stage progress, error or final summary, all 11 stages and the mode workflow
  steps; "Details" opens the full report.
- The history, `.md` viewer and settings windows are wider and taller, their
  inner font is larger, and the title/close header stays pinned while the body
  scrolls. The sidebar button is labelled `.md`.
- The mode instruction editor is 5–6× taller, and the base prompt plus every
  stage prompt are editable under "Orchestrator texts"; the texts live in the
  `prompt_texts` table and are used from the next turn. See
  [the orchestrator review](docs/REVIEW_ORCHESTRATOR.md).
- The "Details" window now shows every major plan step and workflow step with
  its status, the assembled orchestrator prompt and its mode/stage/memory cells,
  the root agent with provider/model and subagents, the request's user and
  assistant answers, and the orchestrator event log. Text blocks render in full
  without their own scrollbars; prompt blocks have a visible frame.
- Task cards in the chat carry icon-only **План**, **Отчёт**, **Сводка** and
  **Подробно** buttons in a narrow vertical column; their labels appear as
  hover tooltips. The **Сводка** window lists every plan/report/question markdown
  file from `<project>/.aipilot/{plans,reports,questions}` with a rendered
  preview. The plan and report viewers scroll their markdown inside the dialog,
  so long files stay fully readable. Dialog bodies keep a bottom inset. The
  running task card lives only in the composer dock; the transcript shows it for
  a finished task, so new output lines never push a second card over the
  composer.
- Standard English workflow-step titles are localized in the AI Pilot trace
  block for the Russian UI (`Recall project memory` → «Вспомнить память
  проекта»); custom titles are shown as configured.
- Plans, generated reports and interactive-card questions are persisted as
  markdown under `<project>/.aipilot/` and can be read through `summary.list` /
  `summary.read`.
- The running task card sits above the composer; the same card is attached to
  the assistant turn when the task is done.
- Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- Architecture comparison with the external Command Center project:
  [analysis](docs/COMPARISON_COMMAND_CENTER.md) and
  [scorecard](docs/COMPARISON_SCORECARD.md).
- AI Pilot UI no longer shows task time/tokens; the harness's own token footer is
  unchanged.
- AI Pilot works in one chat: automatic prompts do not launch subagents, and
  `subagent`/`subagent_fork`/`workflow` are denied while a task is active.
- A passing final `result` auto-completes the task; `status done` remains for
  manual/legacy closure.
- Phase review/execute transitions steer the current turn instead of creating
  separate chat requests; the trace card shows the stop/error reason when the
  agent is no longer working.
- History rows expand into full logs: summary, detail, request/session/task ids,
  prompt refs, and timestamps.
- Optional Git sync: a dedicated `.aipilot/sync` repository stores completed
  task snapshots and reports; source files are never committed.
- Reproducible orchestrator tests: `node scripts/test-orchestrator.mjs`.
- Click AI Pilot for the composer mode row; the panel contains only the mode
  buttons (Agent first).
- Final answers end with a work summary; `.md` files meant for the user are shown
  as paths and rendered preview when available.
- History button in the left Harness sidebar for local and shared requests.
- Markdown viewer in the left sidebar: all project `.md` files with rendered headings, lists, tables, code, links, and images.
- Optional shared server (`server.js`) for history from several computers, with device/request ids and run leases.
- Separate final-result settings and validation, independent of modes.
- Durable task board in the AI Pilot history window.
- Auto mode and force mode through `/aipilot auto on|off` and
  `/aipilot force on|off` with an explicit warning.
- Layout mode implements a Figma frame, screenshot, or text brief: saves a design
  spec, requires source/tokens/responsive/visual verification, and can export a
  Figma frame through `FIGMA_TOKEN`.
- `/aipilot` command and an `aipilot` tool for the model.
- State is folded from the session log, so it survives resume, fork, and reload.

Full usage, commands, prompt files, and shared server:
[docs/DETAIL.md](docs/DETAIL.md).

Review findings and layout mechanics: [docs/REVIEW_AI_PILOT.md](docs/REVIEW_AI_PILOT.md).

Full installation (Windows, Linux, macOS): [INSTALL.md](INSTALL.md) ·
[INSTALL.en.md](INSTALL.en.md).

## Shared history server

Run one AI Pilot server on a LAN/VPS machine:

```bash
node server.js --host 0.0.0.0 --port 8787 --token <secret>
```

Then open **Settings → Plugins → AI Pilot** on every Harness installation and
set host, port, token, and device name. Each installation gets its own device id;
the server stores idempotent request history and hands out short run leases.


## Web access

Open the globe icon in the left sidebar, or **AI Pilot settings → Web server**.
The window is shared; the settings button opens it instead of toggling the
server. The first save requires a login and a password of at least 8 characters.
The server is off by default and starts automatically with Harness once enabled.

- **This computer:** `127.0.0.1:3331`.
- **Local network:** `0.0.0.0:3331`; open `http://<LAN-IP>:3331` on the phone.
- **Internet:** binds `0.0.0.0` and accepts plain HTTP, so `http://<public-ip>:3331`
  works after the router forwards TCP 3331 and Windows Firewall allows it.
  Traffic is unencrypted; use a strong password and HTTPS when available.
  The tunnel, NAT and firewall are external to AI Pilot.

The proxy bootstraps the DSH browser cookie through
`connection.authenticatedUrl`, forwards it upstream, and keeps the AI Pilot
session separate. The native UI provides project selection, chat, questions,
and AI Pilot modes; the AI Pilot settings gear is hidden on this origin. In the
web version, web-server settings cannot be opened or queried, and project memory
is read-only (`project.save`/`project.init` are rejected). The web delivery is
local to the running Windows Harness, so Ubuntu Docker is not used: it cannot
see the local projects and would require a tunnel anyway.

## Notes base (NoteDiscovery)

AI Pilot can keep a durable notes base in a self-hosted
[NoteDiscovery](https://github.com/gamosoft/NoteDiscovery) vault. While AI Pilot
is active, the system prompt carries a **Notes base** section that names the
folder, the MCP server, and the write rules, so the agent stores decisions,
instructions, and references where they survive the session.

| Setting | Default | Meaning |
|---|---|---|
| `notes.enabled` | `true` | Include the section; `false` silences it |
| `notes.server` | `notediscovery` | MCP server name; tools are `mcp__<server>__*` |
| `notes.root` | `ai pilot` | Vault folder that is the agent's root |

The values live in the plugin's SQLite `settings` table under the `notes` key, so
a deployment can override them without touching code:

```json
{ "enabled": true, "server": "notediscovery", "root": "ai pilot" }
```

The vault root itself is never changed: `ai pilot/` is the agent's root, while
the rest of the vault stays readable and visible in NoteDiscovery. The section
tells the agent to:

- read anywhere in the vault, but create and edit only inside the configured folder;
- start at `00_Оглавление.md`, register new topics in `База знаний/Индекс`, and
  record significant actions in `Журнал`;
- link notes as `[[Note name]]` — NoteDiscovery resolves links by name, so
  `[[Folder/Note]]` does not create a graph edge;
- never write passwords, tokens, or API keys into notes, and report an MCP
  failure instead of inventing note content.

Connect the server first: `MCP_ENABLED=true` and an API key on NoteDiscovery, then
an MCP entry named after `notes.server` (`dsh-mcp-client` or `mcp-manager`).

## Development

No build step. The package has a Host half (`index.js`), a browser module
(`client.js`), markdown prompt files under `prompts/`, a bundle patch, and
Plugin Manager locale resources. Install the directory through
**Plugins → Add plugin** or the `plugin_manager` tool.
