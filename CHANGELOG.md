# Changelog

All notable changes are recorded here. Versions follow semantic versioning and
are tagged `vMAJOR.MINOR.PATCH`.

## 1.13.2

- **MCP Markdown storage:** Settings now expose the MCP notes base: enable,
  MCP server name (`notediscovery`) and root folder (`ai pilot`); `notes.save`
  persists the choice and `config.get` returns it. Documentation is stored as
  Markdown under `<root>/Документация/`.
- The NoteDiscovery MCP connection already uses
  `Bearer ${credential:NOTEDISCOVERY_API_KEY}`; the API key stays in the DSH
  credentials file and is not written to the AI Pilot database or repository.
- Tests: 54 orchestrator and 51 web-server.

## 1.13.1

- **2FA QR:** the setup response now renders the `otpauth://` URI as a scannable
  QR code (vendored MIT `qrcode-generator`); the manual secret remains as a
  fallback. No external QR service is called.
- **Live server status:** `webConfigView` always probes the configured local
  health endpoint, so an already running listener wins over a stale stopped
  manager state; the settings section gets a Refresh action.
- Tests: 54 orchestrator and 51 web-server.

## 1.13.0

- **Russian agent/planning prompts:** the shipped base, agent, planning,
  executing and review instructions are now Russian, so `ru` mode no longer
  receives English plan scaffolding. The selected language still wins.
- **Project mode:** long-horizon projects use the project library, iterative
  clarification, plan re-read before every step, extra per-step tests and hard
  acceptance/runbook checks.
- **Architecture mode:** works with project-grade research depth but never
  implements; it returns a large plan and evidence for a later plan run.
- **Two-factor authentication:** TOTP (RFC 6238) for the web login with
  `otpauth://` setup, manual secret, ±1 time window and rate limits; settings
  expose setup/enable/disable. The secret is never returned by public web config.
- **Tests/README:** 54 orchestrator and 51 web-server tests; README rebuilt.

## 1.12.0

- **Configurable response language:** the language is selected in AI Pilot
  settings (`ru`, `en`, `auto`, or a custom label up to 150 characters). The
  selected language is injected at the top, before every mode/stage/workflow
  block, and at the end of the system prompt; task kickoff and phase follow-ups
  are localized. The default final-result text is Russian in `ru` mode.
- **Locale source:** all 369 UI strings are extracted to
  `locale/ui.ru.json` and `locale/ui.en.json`; `npm run sync:locales` rebuilds
  the generated dictionaries, and `npm run check:locales` rejects drift.
- **Translation workflow:** internal `translation` mode with
  `prompts/modes/translation.md`; `/aipilot translate <language> [--recraft]`
  creates a task that translates only from `locale/ui.ru.json`, preserves keys
  and placeholders, backs up an existing target to `.bak`, validates JSON, and
  runs `sync:locales`. Russian recraft is rejected.
- **Settings UI:** custom language input (150 characters, single line) and
  Execute/Recraft translation buttons wired to `/aipilot translate`.
- **Tests:** 53 orchestrator, 41 web-server, and the Markdown/locale checks.

## 1.11.1

- **Web status display:** settings now probe `127.0.0.1:<port>/__aipilot/health`
  when the manager reports stopped, show `Запущен`, list every access URL, and
  mark an orphan listener with a restart hint. Stopped servers still show their
  configured URL.
- **Always-Russian contract:** every prompt carries an unconditional Russian
  output block covering answers, plans, step headings, criteria, questions,
  summaries and user-facing Markdown artifacts; it overrides language settings
  and English templates. Code, paths and commands stay unchanged.
- **Markdown audit:** added `scripts/check-markdown.mjs` and fixed all repository
  Markdown counters/links; 51 orchestrator and 41 web-server tests.

## 1.11.0

- **Notes base:** AI Pilot can use a NoteDiscovery vault folder as its durable
  notes root through the `notediscovery` MCP server (`notes.server` /
  `notes.root`, default `ai pilot`). The prompt names the folder and write rules;
  the vault root is never changed.
- 51 orchestrator and 41 web-server tests.

## 1.10.3

- **Web-only lockdown:** the web origin is marked with
  `window.__AIPILOT_WEB__` and `x-aipilot-web:1`. It cannot query or change
  web-server settings (`web.*` → 403, `config.get` omits `web`), and cannot
  write project memory (`project.save`/`project.init` → 403). The memory window
  remains readable but read-only; the web entry/section/overlay are hidden.
- **Russian prompt contract:** every prompt now explicitly requires Russian
  replies, plans, `## Шаг N/M`, actions, criteria, questions and summaries even
  when mode/stage/workflow templates are English.
- **External HTTP:** internet mode binds `0.0.0.0` and accepts plain HTTP; the
  firewall/router remain external and must allow inbound TCP 3331.
- 50 orchestrator and 39 web-server tests.

## 1.10.2

- **Settings focus fix:** `AipilotOverlayDialog` no longer re-runs its focus
  effect on every render. The close button is focused once on mount, so typing
  in the web-server login/password fields keeps focus instead of jumping away.
- 50 orchestrator and 39 web-server tests.

## 1.10.1

- **Web proxy stability:** client aborts, upstream resets and WebSocket socket
  errors no longer escape as uncaught host exceptions. Regression tests cover
  abort, reset and upgrade paths.
- **Authority rewrite:** proxied `Origin` and `Referer` now match the live DSH
  origin, so `/aipilot/api` from port 3331 returns 200 instead of 403.
- **Web settings fields:** inputs use an explicit column layout and full-width
  style, remain editable while settings load, and Enable validates the password,
  saves the draft credentials/settings and then starts the server.
- 50 orchestrator and 39 web-server tests.

## 1.10.0

- **Login-protected web access:** AI Pilot can serve the native DSH Web UI on
  port 3331 with a scrypt password, HMAC session cookie, login rate limit, and
  HTTP/WebSocket reverse proxy. Off by default and auto-started with Harness.
- **DSH browser auth:** the proxy mints the DSH browser cookie through
  `connection.authenticatedUrl`, so the native UI, API and `/api/remote.mux`
  WebSocket work after the AI Pilot login.
- **Mobile and shared settings:** an internet icon in the left sidebar opens a
  common web-server window; AI Pilot settings has a Web section that opens the
  same window (it does not toggle the server). Local/LAN/internet modes,
  public URL, trusted reverse proxy and mobile CSS are supported.
- **Web UI scope:** native projects, chats, questions and AI Pilot modes remain;
  the AI Pilot settings gear is hidden in the web UI.
- 50 orchestrator and 35 web-server tests.

## 1.9.2

- Update checks append a cache-busting query to the GitHub raw package URL, so
  a CDN-cached `package.json` cannot hide a newer published version.

## 1.9.1

- The Memory window resolves the live session automatically when the sidebar
  action does not provide a session id; `project.get/save/init` also work without
  an explicit session id while a workspace is live.

## 1.9.0

- **Adaptive depth:** AI Pilot records `quick`, `standard`, `deep`, or `epic`
  depth with stage/step/iteration limits; the plan-size fallback sets depth when
  the model did not call `assess`. `/aipilot depth <level|auto>` overrides it.
- **Dynamic blueprint:** `assess` stores task-specific stages and steps, shown
  in the task card and Details. Fixed lifecycle gates remain; `run.plan` can
  build a deterministic runbook from the blueprint.
- **Memory UI:** a new editable **Memory** window for the four project files,
  backed by `project.init/get/save` HTTP actions with optimistic versions.
- **Icon-only sidebar:** history, digest, Markdown, and memory entries use icons
  with hover tooltips; labels are no longer shown.
- State schema v10 with migration from v5–v9; 49 tests.

## 1.8.0

- New **Project** mode for long-running projects: project library with
  `PROJECT_DEFINITION.md`, `ARCHITECTURE.md`, `STAGE_PLAN.md` and
  `OPERATION_MEMORY.md` under `.aipilot/project/`, optimistic version checks and
  compact prompt injection in project mode only.
- `project.init`, `project.get` and `project.save` tool actions; project
  context is capped at 3 000 characters so short tasks do not pay the tokens.
- Deterministic runbook for long tasks: ordered steps, one current step,
  evidence required before completion, and `run.plan`/`run.next`/`run.complete`/
  `run.block`/`run.status` actions. A final result requires a completed runbook.
- Runbook artifacts are stored at `.aipilot/plans/<task>.runbook.json`; the
  task card and Details window show runbook progress.
- State schema v9 with backward-compatible migration from v5–v8.
- Project-mode prompt distilled from Command Center ideas: Stage/Step/Gate,
  L0–L3 context routing, finding dispositions, and token economy. The text is
  original, not copied verbatim.
- Root README and installation docs refreshed for Windows, Linux and macOS.

## 1.7.0

- Unified Markdown rendering across the details, plan, report, digest and `.md`
  windows: one 14px typography scale (headings 24/20/17/15, code and tables 12).
- Icon-only vertical task-card actions for plan, report, summary and details,
  with hover tooltips.
- Russian titles for standard workflow steps in `dsh-aipilot-trace-steps`;
  custom titles are preserved.
- Security hardening of the optional history server: constant-time bearer-token
  comparison, field/URL limits, HTTP timeouts and `nosniff`.
- Git-based update check/apply from AI Pilot settings, with semver comparison and
  `git pull --ff-only` guarded by repository and clean-worktree checks.
- Public repository files: root README with per-user installation, MIT license,
  security policy, contributing guide, CI workflow and editor/git attributes.

## 1.6.2

- Bottom inset in all AI Pilot dialogs.
- Scrolling Markdown in plan/report viewers and the digest preview.
- Red force-mode “!” button; auto mode keeps the plan confirmation interactive.
- Summary of plans, reports and interactive questions stored as Markdown.

## 1.6.0

- Details window refactor: full-height text blocks, prompt frames.
- `autoApprove`/`autoAll` state (`stateVersion` 8), `force on|off` command.
- `summary.list`/`summary.read` API for `.aipilot` Markdown files.
