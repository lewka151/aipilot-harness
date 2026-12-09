# AI Pilot review — 2026-12-06

## Scope and method

Reviewed the Host projection/pipeline (`index.js`), client panel and overlays
(`client.js`), prompt pack, SQLite schema, docs, and the layout mode path.
Focus: orchestration mechanics, state durability, review/result gates, and the
ability of **Вёрстка** to work from Figma, screenshots, and text briefs.

## Scorecard

| Area | Before | After | Notes |
|---|---:|---:|---|
| Task/state durability | 8 | 8 | session-log fold; no schema change for board |
| Plan → review → execute pipeline | 6 | 8 | mode-aware review/execute prompts and layout gates |
| Layout intake | 3 | 8 | design action + Figma resolver + design spec |
| Visual verification | 2 | 7 | result gate; browser screenshot still tool-dependent |
| Final-result validation | 5 | 8 | mode-specific layout checks |
| Prompt/context economy | 7 | 7 | design spec included in compressed task memory |
| Error/fallback contract | 5 | 8 | explicit Figma/no-token/visual-unavailable paths |
| UI/UX integration | 7 | 7 | no visual changes needed for layout mechanics |

## Findings (prioritized)

### P0 — layout had no durable design intake

The mode prompt asked for a Figma/image/brief, but nothing persisted the source
or forced a design spec. Review and execution could only see a generic plan.

**Fix:** `memories.design` column; `aipilot` action `design`; design spec included
in task memory; layout `plan` rejected without it.

### P0 — Figma URL was not resolved

The docs said "use MCP/REST/public export" but the orchestrator did not parse or
fetch a frame.

**Fix:** `parseFigmaUrl` + Figma resolver. With `FIGMA_TOKEN` it fetches node
metadata and a PNG render to `.aipilot/design/<task>/`; without it, the error is
actionable and the model must request an export/token.

### P0 — layout could close without visual evidence

Global result validation checked summary/files/checks, but a build command was
enough for a layout task.

**Fix:** layout validation requires at least one UI file and a visual check
(screenshot/preview/viewport/browser/Playwright/Puppeteer) or an explicit
`visual verification unavailable: <reason>` check.

### P1 — generic review and execute prompts

Review/execute follow-ups were identical for all modes.

**Fix:** layout-specific follow-ups: source coverage, tokens/components,
responsive, accessibility, real files, screenshot comparison, iterations.

### P1 — plan was shape-free

Any non-empty text was accepted as a plan.

**Fix:** layout plan gate requires source, spec/tokens/components, responsive
viewports, and visual verification sections; minimum actionable length.

### P1 — missing visual/review fallback contract

No explicit path for missing Figma access, unreadable screenshot, or absent
preview server.

**Fix:** layout prompt and docs now require a precise blocker/limitation instead
of invented fidelity.

### P2 — design spec not exposed in the client task detail

The design spec is stored and included in model context, but the UI task detail
does not render it separately.

**Remaining:** add a read-only "Design spec" section to the task detail; not
required for orchestration correctness.

### P2 — no automatic screenshot diff score

The orchestrator can require a visual check but does not compute pixel diff or
run a browser itself.

**Remaining:** integrate a Playwright screenshot/diff step and store artifacts
under `.aipilot/design/<task>/`; requires a browser dependency and a project
preview contract.

### P2 — layout workflow steps are still generic in existing databases

The mode prompt and phase/follow-up prompts are layout-aware, but old
`workflow_steps` bodies are not rewritten. A new design-intake step would make
the UI clearer.

**Remaining:** add a `design` workflow kind and migrate the default layout step
sequence; this changes the editable workflow model and was left out of this
focused pass.

## Implemented layout mechanics

```text
source inventory
  → design intake (Figma / image / text)
  → persisted design spec (design action)
  → layout plan gate (source, spec, responsive, verification)
  → layout review follow-up
  → execute with real files
  → build/check + preview/screenshot
  → result gate (UI file + visual check or explicit limitation)
```

## Verification

- `node --check index.js`, `node --check client.js`.
- DB migrated: `memories.design` exists; layout prompt upgraded to the latest
  generated revision.
- Figma URL parser: valid `/design|/file` with `node-id`, missing node rejected,
  non-Figma host rejected.
- Design tool args: valid source accepted; missing description text and invalid
  source rejected.
- Layout plan gate: missing design spec rejected; thin plan rejected; complete
  plan accepted.
- Layout result gate: build-only checks rejected; screenshot check accepted;
  agent-mode result unchanged.
- Figma network path not executed without `FIGMA_TOKEN`; marked unverified.

## Rollback

The migration is additive. If Figma access or the stricter layout gates cause
trouble, the code can ignore `memories.design` and relax `layoutResultErrors`
without deleting data. No existing board schema or other mode was changed.

## Second pass — 2026-12-06: orchestration/UI audit

Bugs found and fixed in this pass:

- **Completed task counters reset:** `status done` used to leave
  `planDone=0`/`stepIndex` at the old value and force `phaseIndex=5`. Now it
  sets `planDone=planTotal`, `stepIndex=stepTotal`, and preserves phase total.
- **Current bar ignored stored plan total when it was 0:** the fallback now
  reads the plan text only when no positive progress exists.
- **Task panel computed progress only from stage:** it now prefers stored
  `phaseIndex/stepIndex/planDone/planTotal`, with legacy fallbacks.
- **Immediate phase follow-up queue:** tool-path follow-ups wait for
  `agent/status=idle`; a fake-event unit test verifies no followup is emitted
  before idle and exactly one after idle. Direct command paths stay immediate.
- **Raw phase marker in chat:** phase messages now use source
  `aipilot-phase` and readable `AI Pilot task phase` text.
- **Animation duplication:** animation is in the current/last task bar;
  turn-tail and action-pill use a static glyph. Completed task fallback and
  elapsed time are shown in the bar.
- **11-phase skeleton:** task projection now carries `phase`, `phaseIndex`,
  `phaseTotal=11`, `startedAt/finishedAt`, `stepIndex/stepTotal`,
  `planDone/planTotal`. Start/plan/review/execute/report transitions map to
  intake/plan-review/execute/report. Full subagent/artifact gates are still
  open.
- **Progress display bug:** a completed task could render `Шаги 11/10`; the
  client now clamps the step index to the workflow total.

Verification for this pass:

- `node --check index.js`, `node --check client.js`.
- Locale parity 213/213.
- Deferred follow-up unit test: 0 before idle, 1 after; direct path 1.
- Reducer test: done task gets `phaseIndex=11`, `stepIndex=10`, `planDone=4`.
- `aipilot progress` action accepted for the active task.
- History detail UI headless: expandable facts/timestamps verified.
- Headless phase test: current bar `Приём`, `Стадия 1/11`, `Шаги 1/10`,
  baton animation running; after done fallback `Последняя задача`,
  `Отчёт 11/11`.
- Test session/DB rows and temporary profile cleaned.
- Git snapshot test via `scripts/test-orchestrator.mjs`: dedicated `.git`,
  `tasks/t-git.json`, and `reports/t-git.md` created; temp repo removed.
- Reproducible tests: `node scripts/test-orchestrator.mjs` (4 tests pass).
- Git bare-remote test: snapshot, report, local `.git`, and `refs/heads/main`
  on a bare remote verified.
- Git remote setup bug fixed: `origin` is added/updated before push; first push
  to an empty remote is supported.
- Legacy phase-order bug fixed: tasks without `task.phase` now derive phase from
  `stage` instead of trusting a stale `phaseIndex`; phase total is shown as 11.
- **Manual done fixed:** `status done` from the AI Pilot UI/command now creates a
  manual result (`manual: true`) when no agent result exists, so the
  "Final result is missing" error no longer blocks completion. The tool-side
  `status done` still requires a real agent result.
- **Trigger render bug fixed:** `AipilotButton` referenced an undefined
  `current` variable when choosing the conductor; with an active task this could
  break the AI Pilot trigger. It now uses `hasCurrent`.
- Headless trigger regression: active task shows conductor in the trigger,
  click opens the panel.
- **Auto-completion:** successful `aipilot result` now reduces the task to
  `done`, clears `activeTaskId`, sets report phase/totals/finishedAt. Test
  `passing result auto-completes task` added; failed results are not marked.
- **Metrics projection:** `viewOf` now exports timestamps, phase/step/plan
  counters, and token fields. Auto-created tasks get `startedAt`; legacy active
  tasks backfill on the first event.
- **Token usage:** `assistant/message.usage` accumulates into the active task;
  current bar/panel/history show total plus input/output/cache/reasoning title.
  Scope is the main session; subagent session tokens are a known limitation.
- **Projection/tool consistency:** state version aligned to 6 (accepts 5/6);
  `AI_PILOT_TOOL_ACTIONS` drives both schema and parser; dead `phase` removed.
- **Orchestrator visual:** new inline maestro SVG, working-only baton/bob/halo/
  notes animation, reduced-motion fallback; task action and primary buttons use
  the new SVG icon set.
- **Task mode fixed:** `task.mode` is persisted at start and exposed in the view;
  current bar, chat pill, history, and detail use it instead of the current
  session mode. Completed tasks with no step index show `stepTotal` rather than
  `0/total`. Headless: after done and switching mode back to layout, bar showed
  `Агент` and `Шаги: 10/10`.
- **Message-attached task block:** task info moved from the composer current bar
  and action pill into `conversation.chat.turnTail`; the block shows task mode,
  phase, plan, steps, error/summary. Headless trace showed `AI PILOT · АГЕНТ`,
  `Шаги: 0/10` while stopped and `Шаги: 10/10` after done fallback.
- **Message block persistence:** `task.lastTurn` records the turn; turnTail
  compares owner `turn.turn` with it and no longer uses a sessionStorage hide
  flag. Headless: after stop block count=1; after page reload count=1 with the
  same content, so tab switching keeps it.
- **Real task metrics:** done tasks keep `phaseReached`/`phaseReachedName` from
  before the final report phase; step totals are not invented from the current
  workflow. Headless done task showed `Шаги: —`, `Стадия: 1/11` and the manual
  result summary, no empty report placeholder.
- **Block and session names:** auto-task `lastTurn` is now also written on
  `assistant/message`, so the message block appears in the main chat where the
  request was sent. Untitled AI Pilot sessions receive `AI Pilot: <task>` via
  `sessionTitle.rename`; meaningful titles are kept. Tests: 17 pure tests.
- **Planning guard:** read-only shell commands are allowed in planning/review;
  only actual mutations (write/edit/apply_patch and shell mutation patterns) are
  blocked. Pure test `planning guard allows read-only shell and blocks mutations`.
- **Tests:** 18 pure tests pass; headless mode matrix (`architecture/plan/review/
  layout/agent`) passed; current bar showed `Время: 00:02` and `Токены: 14k`;
  panel showed time/tokens and no inline error.
- **Phase requests:** review/execute transitions now use `agent/turn-stopping` +
  `agent.steer()` in the open turn; `schedulePipeline` follow-ups were removed.
  Explicit start/execute still uses one user-triggered turn with a short prompt.
- **Error state:** `runState`/`lastError` are projection fields; `turn/start`
  clears them, `turn/end` maps error/aborted/max-tokens/interrupted. Headless
  stop test: `data-working=false`, `data-run-state=stopped`, baton
  `animation-play-state=paused`, bar text `Остановлено: …`.
- **Icon:** redrawn robot/conductor with antenna, visor, orbit, baton and notes;
  animation only while working; reduced-motion disables it.
- **Panel duplicate removed:** the panel now renders one task card only; the
  lower active-task list row and its duplicate controls were removed and the
  start/done/remove controls moved into the task detail header.
- **Task metrics UI removed:** AI Pilot no longer shows task time/tokens in the
  current bar, panel, or history; the standard DSH footer is untouched. Backend
  `startedAt`/`tokens*` remain for compatibility.
- **No new chats:** removed the multi-agent/subagent protocol from base and
  phase prompts; `promptText` now requires single-chat work and progress updates.
  Guard denies `subagent`, `subagent_fork`, and `workflow` while AI Pilot is
  active. Headless UI shows no time/tokens and no extra session appears.

Still open (not claimed complete):

- Full 11-phase host state machine and automatic planner/manager subagent
  artifacts/gates.
- Full/compressed report files and Git-backed task sync.
- End-to-end live multi-agent pipeline test.
- The current task remains active until those are implemented and accepted.

