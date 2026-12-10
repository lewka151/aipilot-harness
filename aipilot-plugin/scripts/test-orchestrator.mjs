import assert from 'node:assert/strict'
import { mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { gunzipSync } from 'node:zlib'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  aipilotProjection,
  AI_PILOT_TOOL_ACTIONS,
  aipilotSteerPrompt,
  wrapCorrectionMessage,
  aipilotResumePrompt,
  GATE_LABELS,
  aipilotGateDetail,
  askAipilotGate,
  assistantPrintedStep,
  majorPlanItems,
  taskResponseEntries,
  taskAgentFacts,
  buildTaskDetail,
  isPlanningMutation,
  parseCommand,
  parseToolArgs,
  planningGuardBlocked,
  planningGuardReason,
  phaseSteerKind,
  promptText,
  reduce,
  autoApproves,
  planAutoApproves,
  qrSvg,
  scheduleStageFollowup,  titleTaskSession,
  syncTaskToGit,
  saveTaskArtifact,
  saveTaskReport,
  getTaskReport,
  taskDocuments,
  ensureWorkflowSteps,
  decorateWebView,
  taskReportMarkdown,
  taskQuestionMarkdown,
  writeTaskPlanFile,
  writeTaskReportFile,
  writeTaskQuestionFile,
  listSummaryFiles,
  readSummaryFile,
  upgradeShippedPrompts,
  defaultPromptTexts,
  ensurePromptTexts,
  listPromptTexts,
  promptTextValue,
  savePromptText,
  compareSemver,
  parseSemver,
  packageVersion,
  paginateHistory,
  DEFAULT_NOTES,
  notesPromptText,
} from '../index.js'
import {
  initProjectLibrary,
  PROJECT_FILES,
  projectPromptText,
  readProjectLibrary,
  saveProjectFile,
} from '../project-library.js'
import {
  blockRunbook,
  completeRunbookStep,
  createRunbook,
  nextRunbookStep,
  runbookPromptText,
  runbookView,
} from '../runbook.js'
import {
  createDepth,
  depthPromptText,
  flattenBlueprint,
  inferDepthFromPlan,
  normalizeBlueprint,
} from '../depth.js'

const tmpRoot = join(process.cwd(), '.aipilot-test-tmp')
rmSync(tmpRoot, { recursive: true, force: true })
mkdirSync(tmpRoot, { recursive: true })
let passed = 0
const test = async (name, work) => {
  await work()
  passed += 1
  console.log(`ok ${passed} - ${name}`)
}

try {
  await test('auto keeps the plan gate, force confirms everything', () => {
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    state = reduce(state, { kind: 'add', title: 'gate semantics' })
    state = reduce(state, { kind: 'start', id: 't1' })
    assert.equal(autoApproves(state), false)
    assert.equal(planAutoApproves(state), false)

    state = reduce(state, { kind: 'auto', enabled: true })
    assert.equal(state.autoApprove, true)
    assert.equal(state.autoAll, false)
    assert.equal(autoApproves(state), true)
    assert.equal(planAutoApproves(state), false, 'auto mode still confirms the plan')

    state = reduce(state, { kind: 'force', enabled: true })
    assert.equal(state.autoApprove, true)
    assert.equal(state.autoAll, true)
    assert.equal(planAutoApproves(state), true, 'force mode skips the plan card')

    state = reduce(state, { kind: 'force', enabled: false })
    assert.equal(state.autoAll, false)
    assert.equal(planAutoApproves(state), false)
    assert.equal(autoApproves(state), true, 'auto survives leaving force mode')

    state = reduce(state, { kind: 'auto', enabled: false })
    assert.equal(state.autoApprove, false)
    assert.equal(autoApproves(state), false)

    state = reduce(state, { kind: 'force', enabled: true })
    state = reduce(state, { kind: 'mode', mode: 'layout' })
    assert.equal(state.autoAll, false, 'mode change clears force')
    assert.equal(state.autoApprove, false, 'mode change clears auto')

    assert.equal(parseCommand('force on').action.kind, 'force')
    assert.equal(parseCommand('force on').action.enabled, true)
    assert.equal(parseCommand('force off').action.enabled, false)
    assert.equal(parseCommand('auto-all on').action.enabled, true)

    const migrated = aipilotProjection.stateSchema.parse({ ...state, version: 7, autoAll: undefined })
    assert.equal(migrated.version, 10)
    assert.equal(migrated.autoAll, false)
    assert.equal(aipilotProjection.stateVersion, 10)
  })

  await test('phase start/plan/review/progress/done', () => {
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    state = reduce(state, { kind: 'add', title: 'test' })
    state = reduce(state, { kind: 'start', id: 't1' })
    assert.equal(state.tasks[0].phase, 'intake')
    assert.equal(state.tasks[0].phaseIndex, 1)
    assert.equal(state.tasks[0].phaseTotal, 11)
    state = reduce(state, { kind: 'plan' })
    assert.equal(state.tasks[0].phase, 'plan-review')
    state = reduce(state, { kind: 'review', approved: true })
    assert.equal(state.tasks[0].phase, 'execute')
    state = reduce(state, { kind: 'progress', phase: 'verify', stepIndex: 2, stepTotal: 10, planDone: 1, planTotal: 4 })
    assert.equal(state.tasks[0].phaseIndex, 9)
    state = reduce(state, { kind: 'status', id: 't1', status: 'done' })
    assert.equal(state.tasks[0].phaseIndex, 11)
    assert.equal(state.tasks[0].stepIndex, 10)
    assert.equal(state.tasks[0].planDone, 4)
  })

  await test('progress tool args', () => {
    const parsed = parseToolArgs({ action: 'progress', phase: 'acceptance', planDone: 2, planTotal: 5 })
    assert.equal(parsed.ok, true)
    assert.equal(parsed.action.phase, 'acceptance')
  })

  await test('passing result auto-completes task', () => {
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    state = reduce(state, { kind: 'add', title: 'auto done' })
    state = reduce(state, { kind: 'start', id: 't1' })
    state = reduce(state, { kind: 'progress', planTotal: 3, stepTotal: 4 })
    state = reduce(state, { kind: 'result' })
    assert.equal(state.tasks[0].status, 'done')
    assert.equal(state.activeTaskId, null)
    assert.equal(state.tasks[0].phase, 'report')
    assert.equal(state.tasks[0].phaseReached, 1)
    assert.equal(state.tasks[0].planDone, 3)
    assert.equal(state.tasks[0].stepIndex, 4)
    assert.equal(aipilotProjection.wire.view(state).tasks[0].phaseReached, 1)
    assert.ok(state.tasks[0].finishedAt)
  })

  await test('done task keeps reached phase and does not fake steps', () => {
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    state = reduce(state, { kind: 'add', title: 'phase test' })
    state = reduce(state, { kind: 'start', id: 't1' })
    state = reduce(state, { kind: 'progress', phase: 'execute', stepIndex: 0, stepTotal: 0 })
    state = reduce(state, { kind: 'result' })
    assert.equal(state.tasks[0].phase, 'report')
    assert.equal(state.tasks[0].phaseReached, 8)
    assert.equal(state.tasks[0].phaseReachedName, 'execute')
    assert.equal(state.tasks[0].stepIndex, 0)
    assert.equal(aipilotProjection.wire.view(state).tasks[0].phaseReached, 8)
  })

  await test('state v5/v6/v7 migration and view metrics', () => {
    const state = aipilotProjection.init()
    state.active = true
    state.mode = 'agent'
    state.tasks = [{
      id: 't1', title: 'metrics', status: 'active', stage: 'executing',
      phase: 'execute', phaseIndex: 8, phaseTotal: 11,
      stepIndex: 2, stepTotal: 4, planDone: 1, planTotal: 3,
      startedAt: '2026-12-06T00:00:00.000Z', finishedAt: null,
      tokensInput: 10, tokensOutput: 5, tokensTotal: 15,
    }]
    state.activeTaskId = 't1'
    const parsed = aipilotProjection.stateSchema.parse({ ...state, version: 5 })
    assert.equal(parsed.version, 10)
    assert.equal(parsed.autoAll, false)
    assert.equal(parsed.tasks[0].runbook ?? null, null)
    const migrated = aipilotProjection.apply(parsed, { type: 'noop', time: 1 })
    assert.equal(migrated.tasks[0].confirmedStep, 0)
    assert.equal(migrated.tasks[0].planConfirmedAt, null)
    const view = aipilotProjection.wire.view(migrated)
    assert.equal(view.tasks[0].phase, 'execute')
    assert.equal(view.tasks[0].startedAt, '2026-12-06T00:00:00.000Z')
    assert.equal(view.tasks[0].tokensTotal, 15)
    assert.equal(view.tasks[0].confirmedStep, 0)
    assert.equal(view.tasks[0].gateState, '')
  })

  await test('assistant usage accumulates per active task', () => {
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    state = reduce(state, { kind: 'add', title: 'tokens' })
    state = reduce(state, { kind: 'start', id: 't1' })
    state = aipilotProjection.apply(state, {
      type: 'assistant/message',
      time: 1765000000000,
      data: { usage: { inputTokens: 120, outputTokens: 30, totalTokens: 150, cacheReadTokens: 20, reasoningTokens: 9 } },
    })
    state = aipilotProjection.apply(state, {
      type: 'assistant/message',
      time: 1765000001000,
      data: { usage: { inputTokens: 20, outputTokens: 10 } },
    })
    assert.equal(state.tasks[0].tokensInput, 140)
    assert.equal(state.tasks[0].tokensOutput, 40)
    assert.equal(state.tasks[0].tokensTotal, 180)
    assert.equal(state.tasks[0].tokensCacheRead, 20)
    assert.equal(state.tasks[0].tokensReasoning, 9)
    assert.ok(state.tasks[0].startedAt)
  })

  await test('all tool actions are covered by parser', () => {
    assert.equal(AI_PILOT_TOOL_ACTIONS.includes('phase'), false)
    const argsByAction = {
      add: { title: 'x' },
      status: { taskId: 't1', status: 'queued' },
      remove: { taskId: 't1' },
      off: {},
      list: {},
      design: { source: 'description', text: 'spec' },
      artifact: { kind: 'acceptance', text: 'ok' },
      progress: { phase: 'verify' },
      plan: { text: 'plan' },
      review: { approved: true },
      step: { stepIndex: 1, title: 'step', detail: 'step detail' },
      memory: { text: 'memory' },
      report: { text: 'report' },
      result: { summary: 'done' },
      'project.init': {},
      'project.get': { projectFile: 'STAGE_PLAN.md' },
      'project.save': { projectFile: 'ARCHITECTURE.md', text: '# Architecture', expectedVersion: 1 },
      'run.plan': { steps: [{ title: 'one' }] },
      'run.next': {},
      'run.complete': { runStep: 1, evidence: 'test passed' },
      'run.block': { reason: 'blocked' },
      'run.status': {},
      assess: { scale: 'standard', blueprint: [{ title: 'Discovery' }] },
      depth: { scale: 'deep' },
    }
    for (const action of AI_PILOT_TOOL_ACTIONS) {
      assert.ok(argsByAction[action] !== undefined, `missing args for ${action}`)
      const parsed = parseToolArgs({ action, ...argsByAction[action] })
      assert.equal(parsed.ok, true, `${action}: ${parsed.error ?? ''}`)
    }
  })

  await test('planning guard allows read-only shell and blocks mutations', () => {
    assert.equal(isPlanningMutation({ name: 'write', args: {} }), true)
    assert.equal(isPlanningMutation({ name: 'pwsh', args: { command: 'Select-String -Path a.js -Pattern x' } }), false)
    assert.equal(isPlanningMutation({ name: 'pwsh', args: { command: 'Get-Content a.js' } }), false)
    assert.equal(isPlanningMutation({ name: 'pwsh', args: { command: 'git status --short' } }), false)
    assert.equal(isPlanningMutation({ name: 'pwsh', args: { command: 'node --check index.js' } }), false)
    assert.equal(isPlanningMutation({ name: 'pwsh', args: { command: 'Set-Content a.js x' } }), true)
    assert.equal(isPlanningMutation({ name: 'pwsh', args: { command: 'Remove-Item a.js' } }), true)
    assert.equal(isPlanningMutation({ name: 'pwsh', args: { command: 'weird-command' } }), true)
    assert.equal(isPlanningMutation({ name: 'run_code', args: { code: 'console.log(1)' } }), true)
    // Real tool executions carry the frozen arguments in `arguments`.
    assert.equal(isPlanningMutation({ name: 'pwsh', arguments: { command: 'git status --short' } }), false)
    assert.equal(isPlanningMutation({ name: 'pwsh', arguments: { command: 'node --check index.js' } }), false)
    assert.equal(isPlanningMutation({ name: 'pwsh', arguments: { command: 'Set-Content a.js x' } }), true)
    assert.equal(isPlanningMutation({ name: 'write', arguments: { file_path: 'a.js' } }), true)
  })

  await test('planning guard allows preparation before the plan and blocks after it', () => {
    const stateAt = (mode, stage, phase, extra = {}) => ({
      active: true, mode, activeTaskId: 't1', tasks: [{ id: 't1', stage, phase, ...extra }],
    })
    const edit = { name: 'edit', args: {} }
    const command = (value) => ({ name: 'pwsh', args: { command: value } })
    for (const mode of ['plan', 'layout', 'architecture', 'review']) {
      assert.equal(planningGuardBlocked(stateAt(mode, 'planning', 'intake'), edit), false, `${mode}: intake is preparation`)
      assert.equal(planningGuardBlocked(stateAt(mode, 'planning', 'planner'), edit), false, `${mode}: planner is preparation`)
      assert.equal(planningGuardBlocked(stateAt(mode, 'planning', 'plan-review'), edit), true, `${mode}: plan saved`)
      for (const phase of ['team-design', 'clarify', 'acceptance', 'approval']) {
        assert.equal(planningGuardBlocked(stateAt(mode, 'planning', phase), edit), true, `${mode}/${phase}`)
      }
      assert.equal(planningGuardBlocked(stateAt(mode, 'review', 'plan-review'), edit), true, `${mode}: review`)
      assert.equal(planningGuardBlocked(stateAt(mode, 'awaiting-approval', 'plan-review'), edit), true, `${mode}: awaiting-approval`)
      assert.equal(planningGuardBlocked(stateAt(mode, 'executing', 'execute'), edit), false, `${mode}: executing`)
    }

    // Agent mode: preparation is free; the plan and each step are gated.
    assert.equal(planningGuardBlocked(stateAt('agent', 'planning', 'intake'), edit), false)
    assert.equal(planningGuardBlocked(stateAt('agent', 'planning', 'planner'), edit), false)
    assert.equal(planningGuardBlocked(stateAt('agent', 'planning', 'plan-review'), edit), true)
    assert.equal(planningGuardBlocked(stateAt('agent', 'review', 'plan-review'), edit), true)
    const planReason = planningGuardReason(stateAt('agent', 'review', 'plan-review'), edit)
    assert.match(planReason, /action "review"/)
    assert.equal(planningGuardBlocked(stateAt('agent', 'executing', 'execute', { planTotal: 0, stepIndex: 1 }), edit), false)
    const stepAt = (confirmedStep, stepIndex = 2) =>
      stateAt('agent', 'executing', 'execute', { planTotal: 3, stepIndex, confirmedStep })
    assert.equal(planningGuardBlocked(stepAt(1), edit), true)
    const stepReason = planningGuardReason(stepAt(1), edit)
    assert.match(stepReason, /action "step" with stepIndex:2/)
    assert.equal(planningGuardBlocked(stepAt(2), edit), false)
    assert.equal(planningGuardBlocked({ ...stateAt('agent', 'executing', 'execute', { planTotal: 3, stepIndex: 2, confirmedStep: 1 }), autoApprove: true }, edit), false)
    assert.equal(planningGuardBlocked(stepAt(1), { name: 'read', args: {} }), false, 'read-only tools are never blocked')

    assert.equal(planningGuardBlocked(stateAt('layout', 'planning', 'intake'), command('python -c "print(1)"')), false)
    assert.equal(planningGuardBlocked(stateAt('layout', 'planning', 'intake'), command('node scripts/export.mjs')), false)
    assert.equal(planningGuardBlocked(stateAt('layout', 'planning', 'intake'), { name: 'write', args: {} }), false)
    assert.equal(planningGuardBlocked(stateAt('layout', 'planning', 'plan-review'), command('python -c "print(1)"')), true)
    assert.equal(planningGuardBlocked(stateAt('layout', 'planning', 'plan-review'), { name: 'write', args: {} }), true)
    assert.equal(planningGuardBlocked(stateAt('plan', 'planning', 'intake'), command('git status --short')), false)
    assert.equal(planningGuardBlocked(stateAt('plan', 'review', 'plan-review'), command('Get-Content a.js')), false)
    assert.equal(planningGuardBlocked(stateAt('plan', 'review', 'plan-review'), command('python -c "print(1)"')), true)
  })

  await test('agent review and step gates drive the projection', () => {
    const withTool = (state, args, gate) => {
      const callId = 'call-' + String(Math.random()).slice(2)
      const called = aipilotProjection.apply(state, {
        type: 'tool/call',
        time: 1765000000000,
        data: { name: 'aipilot', callId, arguments: JSON.stringify(args) },
      })
      return aipilotProjection.apply(called, {
        type: 'tool/result',
        time: 1765000000001,
        data: {
          message: {
            toolCallId: callId,
            isError: false,
            content: [{ type: 'text', text: JSON.stringify({ summary: 'gate', gate }) }],
          },
        },
      })
    }
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    state = reduce(state, { kind: 'add', title: 'gate test' })
    state = reduce(state, { kind: 'start', id: 't1' })
    state = withTool(state, { action: 'plan', text: '1. Do a\n2. Do b\n3. Do c' }, undefined)
    assert.equal(state.tasks[0].stage, 'review')
    assert.equal(state.tasks[0].planTotal, 3)
    state = withTool(state, { action: 'review', approved: true }, 'approved')
    assert.equal(state.tasks[0].stage, 'executing')
    assert.ok(state.tasks[0].planConfirmedAt)
    assert.equal(state.tasks[0].confirmedStep, 0)

    state = withTool(state, { action: 'step', stepIndex: 1, title: 'Do a', detail: 'edit a.js' }, 'confirmed')
    assert.equal(state.tasks[0].confirmedStep, 1)
    assert.equal(state.tasks[0].stepIndex, 1)
    assert.equal(state.tasks[0].gateState, 'confirmed')
    assert.equal(state.tasks[0].gateTitle, 'Do a')

    state = reduce(state, { kind: 'progress', stepIndex: 2, planDone: 1 })
    assert.equal(state.tasks[0].gateState, '')
    assert.equal(state.tasks[0].gateIndex, 2)

    state = withTool(state, { action: 'step', stepIndex: 2, title: 'Do b', detail: 'edit b.js' }, 'revise')
    assert.equal(state.tasks[0].confirmedStep, 1)
    assert.equal(state.tasks[0].gateState, 'revise')

    let declined = aipilotProjection.init()
    declined = reduce(declined, { kind: 'mode', mode: 'agent' })
    declined = reduce(declined, { kind: 'add', title: 'declined' })
    declined = reduce(declined, { kind: 'start', id: 't1' })
    declined = withTool(declined, { action: 'plan', text: '1. a\n2. b' }, undefined)
    declined = withTool(declined, { action: 'review', approved: true }, 'declined')
    assert.equal(declined.tasks[0].stage, 'planning')
    assert.equal(declined.tasks[0].planConfirmedAt, null)
  })

  await test('one-step plan approval confirms its only step', () => {
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    state = reduce(state, { kind: 'add', title: 'one step' })
    state = reduce(state, { kind: 'start', id: 't1' })
    state = reduce(state, { kind: 'plan', text: '1. Answer the question' })
    assert.equal(state.tasks[0].planTotal, 1)
    state = reduce(state, { kind: 'review', approved: true })
    assert.equal(state.tasks[0].stage, 'executing')
    assert.equal(state.tasks[0].confirmedStep, 1)
  })

  await test('interactive gate helper builds the card and reads the answer', async () => {
    const labels = GATE_LABELS.ru
    const detail = aipilotGateDetail(labels, {
      kind: 'step',
      index: 2,
      total: 4,
      title: 'API',
      detail: 'Add the endpoint and its tests.',
      criteria: ['contract tests pass'],
      questions: ['Which auth scheme?'],
    })
    assert.match(detail, /Шаг 2 из 4: API/)
    assert.match(detail, /Add the endpoint and its tests/)
    assert.match(detail, /contract tests pass/)
    assert.match(detail, /Which auth scheme/)

    let captured = null
    const approveCtx = {
      get: (name) => name === 'userQuestions' ? {
        ask: async (request) => {
          captured = request
          return { answers: [{ id: request.questions[0].id, selected: [request.questions[0].options[0].label] }] }
        },
      } : undefined,
    }
    const approved = await askAipilotGate(approveCtx, {
      kind: 'step', index: 2, total: 4, labels, detail, agent: { id: 's1' },
    })
    assert.equal(approved.gate, 'confirmed')
    assert.equal(captured.questions.length, 1)
    assert.equal(captured.questions[0].intent, undefined)
    assert.equal(captured.questions[0].options.length, 1)
    assert.equal(captured.questions[0].options[0].label, labels.stepApprove)
    assert.equal(captured.questions[0].id, 'aipilot-step-2')
    assert.match(captured.questions[0].detail, /## Ответ/)
    assert.match(captured.questions[0].detail, /поле ответа/)

    const customCtx = {
      get: () => ({
        ask: async (request) => ({
          answers: [{ id: request.questions[0].id, selected: [], custom: 'Сделай иначе' }],
        }),
      }),
    }
    const revisedStep = await askAipilotGate(customCtx, {
      kind: 'step', index: 2, total: 4, labels, detail, agent: { id: 's1' },
    })
    assert.equal(revisedStep.gate, 'revise')
    assert.equal(revisedStep.feedback, 'Сделай иначе')
    const revisedPlan = await askAipilotGate(customCtx, {
      kind: 'plan', labels, detail: '# Plan', agent: { id: 's1' },
    })
    assert.equal(revisedPlan.gate, 'declined')
    assert.equal(revisedPlan.feedback, 'Сделай иначе')

    const cancelCtx = {
      get: () => ({
        ask: async () => { const error = new Error('cancelled'); error.code = 'ASK_CANCELLED'; throw error },
      }),
    }
    const declined = await askAipilotGate(cancelCtx, {
      kind: 'plan', labels, detail: '# Plan', agent: { id: 's1' },
    })
    assert.equal(declined.gate, 'declined')
    await assert.rejects(
      () => askAipilotGate({ get: () => undefined }, { kind: 'plan', labels, detail: '# Plan', agent: { id: 's1' } }),
      /канал вопросов недоступен/,
    )
  })

  await test('assistantPrintedStep requires the step Markdown in chat', () => {
    const printed = { deriveMessages: () => [
      { role: 'assistant', content: [{ type: 'text', text: '## Шаг 2 из 4: API\nДействия и критерии' }] },
    ] }
    assert.equal(assistantPrintedStep(printed, { title: 'API', detail: 'Add the endpoint' }, '', 2), true)
    const missing = { deriveMessages: () => [
      { role: 'assistant', content: [{ type: 'text', text: 'Приступаю к шагу' }] },
    ] }
    assert.equal(assistantPrintedStep(missing, { title: 'API', detail: 'Add the endpoint' }, '', 2), false)
    const planFallback = { deriveMessages: () => [
      { role: 'assistant', content: [{ type: 'text', text: '1. Host data' }] },
    ] }
    assert.equal(assistantPrintedStep(planFallback, { title: '', detail: '' }, '1. Host data', 1), true)
  })

  await test('step action parsing and review card arguments', () => {
    const step = parseToolArgs({ action: 'step', stepIndex: 2, title: 'API', detail: 'edit a.js', criteria: ['c'], questions: ['q'] })
    assert.equal(step.ok, true)
    assert.equal(step.action.kind, 'step')
    assert.equal(step.action.index, 2)
    assert.deepEqual(step.action.criteria, ['c'])
    assert.deepEqual(step.action.questions, ['q'])
    assert.equal(parseToolArgs({ action: 'step' }).ok, false)
    const review = parseToolArgs({ action: 'review', approved: true, detail: 'notes', criteria: ['c'], questions: ['q'] })
    assert.equal(review.action.detail, 'notes')
    assert.deepEqual(review.action.criteria, ['c'])
  })

  await test('shipped prompt upgrade replaces only untouched defaults', () => {
    const db = new DatabaseSync(join(tmpRoot, 'shipped-prompts.db'))
    db.exec(`
      CREATE TABLE prompts (
        id INTEGER PRIMARY KEY AUTOINCREMENT, mode TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
        title TEXT NOT NULL, body TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, current_revision_id INTEGER,
        content_hash TEXT, archived INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE prompt_revisions (
        id INTEGER PRIMARY KEY AUTOINCREMENT, prompt_id INTEGER NOT NULL, revision_no INTEGER NOT NULL,
        title TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active',
        retry_key TEXT, created_at TEXT NOT NULL
      );
      CREATE TABLE workflow_steps (
        id INTEGER PRIMARY KEY AUTOINCREMENT, mode TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
        kind TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'any', title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '', prompt_id INTEGER, enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
    `)
    const stamp = new Date().toISOString()
    const insertPrompt = (mode, body) => {
      const prompt = db.prepare(
        'INSERT INTO prompts (mode, position, title, body, enabled, created_at, updated_at) VALUES (?, 0, ?, ?, 1, ?, ?)',
      ).run(mode, 'Mode instructions', body, stamp, stamp)
      const revision = db.prepare(
        'INSERT INTO prompt_revisions (prompt_id, revision_no, title, body, created_at) VALUES (?, 1, ?, ?, ?)',
      ).run(prompt.lastInsertRowid, 'Mode instructions', body, stamp)
      db.prepare('UPDATE prompts SET current_revision_id = ? WHERE id = ?').run(revision.lastInsertRowid, prompt.lastInsertRowid)
    }
    const legacyAgent = `# Agent mode

Execute the active task now.

- Follow an approved plan when one is present; do not redo architecture or
  planning unless the task is blocked.
- Make the required changes in the project, run relevant checks, and report the
  result with concrete evidence.
- Keep the task status current with the \`aipilot\` tool.
- If the task cannot be completed, mark it blocked and name the exact blocker.
- Do not widen the scope without asking the user.`
    insertPrompt('agent', legacyAgent)
    insertPrompt('architecture', 'USER EDIT architecture')
    const legacyPlan = `# Step: plan

Turn the request and findings into an executable plan.

- Ordered steps, concrete files/subsystems, verification, and risks.
- Keep each step small enough for one execution turn.
- Include a rollback or recovery note when the change is risky.
- Save the full plan with the \`aipilot\` tool action "plan"; do not implement before that.`
    db.prepare(
      'INSERT INTO workflow_steps (mode, position, kind, stage, title, body, enabled, created_at, updated_at) VALUES (?, 0, ?, ?, ?, ?, 1, ?, ?)',
    ).run('agent', 'plan', 'planning', 'Build the plan', legacyPlan, stamp, stamp)
    db.prepare(
      'INSERT INTO workflow_steps (mode, position, kind, stage, title, body, enabled, created_at, updated_at) VALUES (?, 1, ?, ?, ?, ?, 1, ?, ?)',
    ).run('agent', 'execute', 'executing', 'Execute', 'USER EDIT execute', stamp, stamp)
    upgradeShippedPrompts(db, {
      modes: { agent: '# Agent mode\n\nNEW AGENT BODY', architecture: '# Architecture\n\nNEW ARCH' },
      steps: { plan: 'NEW PLAN BODY', execute: 'NEW EXECUTE BODY' },
    })
    const agent = db.prepare("SELECT body FROM prompts WHERE mode = 'agent'").get()
    assert.equal(agent.body, '# Agent mode\n\nNEW AGENT BODY')
    const architecture = db.prepare("SELECT body FROM prompts WHERE mode = 'architecture'").get()
    assert.equal(architecture.body, 'USER EDIT architecture')
    const plan = db.prepare("SELECT body FROM workflow_steps WHERE kind = 'plan'").get()
    assert.equal(plan.body, 'NEW PLAN BODY')
    const execute = db.prepare("SELECT body FROM workflow_steps WHERE kind = 'execute'").get()
    assert.equal(execute.body, 'USER EDIT execute')
    const revisions = db.prepare("SELECT COUNT(*) AS count FROM prompt_revisions WHERE prompt_id = 1").get()
    assert.equal(Number(revisions.count), 2)
    db.close()
  })

  await test('prompt texts seed, save and preserve user edits', () => {
    const db = new DatabaseSync(join(tmpRoot, 'prompt-texts.db'))
    db.exec('CREATE TABLE prompt_texts (key TEXT PRIMARY KEY, body TEXT NOT NULL, updated_at TEXT NOT NULL)')
    const prompts = {
      base: 'BASE PROMPT',
      stages: {
        none: 'NO TASK',
        planning: 'PLANNING',
        review: 'REVIEW',
        'awaiting-approval': 'AWAITING',
        executing: 'EXECUTING',
        done: 'DONE',
      },
    }
    const defaults = defaultPromptTexts(prompts)
    assert.equal(Object.keys(defaults).length, 7)
    assert.equal(defaults['stage:awaiting-approval'], 'AWAITING')
    ensurePromptTexts(db, prompts)
    assert.equal(listPromptTexts(db).length, 7)
    assert.equal(promptTextValue(db, 'base', 'fallback'), 'BASE PROMPT')
    savePromptText(db, 'base', 'CUSTOM BASE')
    assert.equal(promptTextValue(db, 'base', 'fallback'), 'CUSTOM BASE')
    assert.equal(savePromptText(db, 'stage:planning', 'CUSTOM PLANNING').body, 'CUSTOM PLANNING')
    ensurePromptTexts(db, { base: 'NEW BASE', stages: { planning: 'NEW PLANNING' } })
    assert.equal(promptTextValue(db, 'base', ''), 'CUSTOM BASE')
    assert.equal(promptTextValue(db, 'stage:planning', ''), 'CUSTOM PLANNING')
    assert.throws(() => savePromptText(db, 'unknown', 'x'))
    assert.throws(() => savePromptText(db, 'base', '   '))
    db.close()
  })

  await test('agent prompts describe chat steps, the answer field and auto', () => {
    const mode = readFileSync(new URL('../prompts/modes/agent.md', import.meta.url), 'utf8')
    assert.match(mode, /Подтверждение плана/)
    assert.match(mode, /Подтверждение шага/)
    assert.match(mode, /`step`/)
    assert.match(mode, /напечатай полный план шага/i)
    assert.match(mode, /поле ответа/i)
    assert.match(mode, /Авто-режим оставляет/i)
    assert.match(mode, /force-режим/i)
    assert.match(mode, /верхнего уровня/i)
    assert.doesNotMatch(mode, /request changes/i)
    const executing = readFileSync(new URL('../prompts/stages/executing.md', import.meta.url), 'utf8')
    assert.match(executing, /`step`/)
    assert.match(executing, /печатай полный план шага/i)
    assert.match(executing, /Авто-режим/i)
    assert.doesNotMatch(executing, /request changes/i)
    const review = readFileSync(new URL('../prompts/stages/review.md', import.meta.url), 'utf8')
    assert.match(review, /пол[еи]м? ответа/i)
    assert.match(review, /layout-режиме/i)
    const base = readFileSync(new URL('../prompts/base.md', import.meta.url), 'utf8')
    assert.match(base, /Интерактивное подтверждение/)
    assert.match(base, /печатай полный план шага в чате/i)
  })

  await test('major plan steps ignore nested sub-bullets', () => {
    const plan = '# Plan\n\n1. Host data\n   - nested note\n   - another note\n2. Client UI\n   - nested\n3. Tests'
    const items = majorPlanItems(plan)
    assert.equal(items.length, 3)
    assert.equal(items[0], '1. Host data')
    assert.equal(items[1], '2. Client UI')
    assert.deepEqual(majorPlanItems('## One\n### Two'), ['## One', '### Two'])
    assert.deepEqual(majorPlanItems('   - nested only\n   - second'), ['- nested only', '- second'])
    assert.equal(majorPlanItems('').length, 0)
  })

  await test('task responses use the task turn window', () => {
    const events = [
      { type: 'turn/start', time: 1000, data: { turn: 1 } },
      { type: 'user/message', time: 1001, data: { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Запрос' }] } },
      { type: 'user/message', time: 1002, data: { role: 'user', source: { kind: 'aipilot-phase' }, content: [{ type: 'text', text: 'AI Pilot phase' }] } },
      {
        type: 'assistant/message',
        time: 1003,
        data: {
          turn: 1,
          step: 1,
          message: { role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' }, content: [{ type: 'text', text: 'Ответ' }] },
        },
      },
      { type: 'turn/end', time: 1004, data: { turn: 1, reason: { kind: 'completed' } } },
      { type: 'turn/start', time: 2000, data: { turn: 2 } },
      {
        type: 'assistant/message',
        time: 2001,
        data: { turn: 2, step: 1, message: { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'Следующая задача' }] } },
      },
    ]
    const task = { id: 't1', startedAt: new Date(900).toISOString(), finishedAt: new Date(1004).toISOString(), lastTurn: 1 }
    const result = taskResponseEntries(events, task)
    assert.deepEqual(result.entries.map(entry => entry.role), ['user', 'assistant'])
    assert.equal(result.entries[0].text, 'Запрос')
    assert.equal(result.entries[1].text, 'Ответ')
    assert.equal(result.entries[1].provider, 'p')
    assert.equal(result.truncated, false)
    const longEvents = events.map(event => event.type === 'assistant/message' && event.time === 1003
      ? {
          ...event,
          data: {
            ...event.data,
            message: { ...event.data.message, content: [{ type: 'text', text: 'О'.repeat(300) }] },
          },
        }
      : event)
    const clipped = taskResponseEntries(longEvents, task, { maxChars: 200, maxRows: 10 })
    assert.equal(clipped.entries[1].text.length, 200)
    assert.equal(clipped.entries[1].clipped, true)
    assert.equal(clipped.truncated, true)
  })

  await test('agent facts include root and direct subagents', () => {
    const root = {
      id: 's1',
      header: { cwd: 'E:/w', agentPreset: 'standard', createdAt: 1 },
      requestContext: () => ({ provider: 'deepseek', model: 'flash' }),
    }
    const child = {
      id: 's2',
      header: { parentSession: 's1', origin: 'subagent', agentPreset: 'minimal', delegationDepth: 1 },
      requestContext: () => ({ provider: 'deepseek', model: 'flash' }),
    }
    const other = { id: 's3', header: { parentSession: 's9' } }
    const facts = taskAgentFacts(root, { list: () => [root, child, other] })
    assert.equal(facts.root.sessionId, 's1')
    assert.equal(facts.root.provider, 'deepseek')
    assert.equal(facts.root.preset, 'standard')
    assert.equal(facts.subagents.length, 1)
    assert.equal(facts.subagents[0].sessionId, 's2')
    assert.equal(facts.subagents[0].delegationDepth, 1)
  })

  await test('task detail payload composes steps, prompts, agents and responses', () => {
    const db = new DatabaseSync(join(tmpRoot, 'detail.db'))
    db.exec(`
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE memories (
        session_id TEXT NOT NULL, task_id TEXT NOT NULL, plan TEXT NOT NULL DEFAULT '',
        memory TEXT NOT NULL DEFAULT '', design TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL,
        PRIMARY KEY (session_id, task_id)
      );
      CREATE TABLE prompts (
        id INTEGER PRIMARY KEY AUTOINCREMENT, mode TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
        title TEXT NOT NULL, body TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, current_revision_id INTEGER,
        content_hash TEXT, archived INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE prompt_revisions (
        id INTEGER PRIMARY KEY AUTOINCREMENT, prompt_id INTEGER NOT NULL, revision_no INTEGER NOT NULL,
        title TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active',
        retry_key TEXT, created_at TEXT NOT NULL
      );
      CREATE TABLE workflow_steps (
        id INTEGER PRIMARY KEY AUTOINCREMENT, mode TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
        kind TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'any', title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '', prompt_id INTEGER, enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE request_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL, task_id TEXT NOT NULL,
        request_hash TEXT NOT NULL, prompt_id INTEGER, prompt_revision_id INTEGER,
        status TEXT NOT NULL, error TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '',
        detail TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        device_id TEXT, request_id TEXT, kind TEXT, mode TEXT, language TEXT, synced_at TEXT
      );
    `)
    const stamp = new Date().toISOString()
    const prompt = db.prepare(
      'INSERT INTO prompts (mode, position, title, body, enabled, created_at, updated_at) VALUES (?, 0, ?, ?, 1, ?, ?)',
    ).run('agent', 'Mode instructions', 'AGENT MODE BODY', stamp, stamp)
    const revision = db.prepare(
      'INSERT INTO prompt_revisions (prompt_id, revision_no, title, body, created_at) VALUES (?, 1, ?, ?, ?)',
    ).run(prompt.lastInsertRowid, 'Mode instructions', 'AGENT MODE BODY', stamp)
    db.prepare('UPDATE prompts SET current_revision_id = ? WHERE id = ?').run(revision.lastInsertRowid, prompt.lastInsertRowid)
    db.prepare(
      'INSERT INTO workflow_steps (mode, position, kind, stage, title, body, enabled, created_at, updated_at) VALUES (?, 0, ?, ?, ?, ?, 1, ?, ?)',
    ).run('agent', 'plan', 'planning', 'Build the plan', 'PLAN STEP BODY', stamp, stamp)
    db.prepare(
      'INSERT INTO memories (session_id, task_id, plan, memory, design, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).run('s1', 't1', '1. Host data\n   - nested\n2. Client UI\n3. Tests', 'TASK MEMORY', '', stamp)
    db.prepare(
      'INSERT INTO request_log (session_id, task_id, request_hash, status, summary, detail, created_at, updated_at, kind) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run('s1', 't1', 'h1', 'success', 'plan saved', '', stamp, stamp, 'plan')
    db.prepare(
      'INSERT INTO request_log (session_id, task_id, request_hash, status, summary, detail, created_at, updated_at, kind) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run('s1', 't1', 'h2', 'success', 'result passed', '', stamp, stamp, 'result')
    const events = [
      { type: 'turn/start', time: 1000, data: { turn: 1 } },
      { type: 'user/message', time: 1001, data: { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'Сделай детали' }] } },
      {
        type: 'assistant/message',
        time: 1002,
        data: {
          turn: 1,
          step: 1,
          message: { role: 'assistant', source: { kind: 'model', provider: 'deepseek', model: 'flash' }, content: [{ type: 'text', text: 'Готово' }] },
        },
      },
      { type: 'turn/end', time: 1003, data: { turn: 1, reason: { kind: 'completed' } } },
    ]
    const session = {
      id: 's1',
      header: { agentPreset: 'standard' },
      requestContext: () => ({ provider: 'deepseek', model: 'flash' }),
      snapshotEvents: () => events,
    }
    const task = {
      id: 't1', title: 'Details', mode: 'agent', status: 'done', stage: 'done', phase: 'report',
      planTotal: 3, planDone: 3, stepIndex: 1, stepTotal: 1, confirmedStep: 3,
      planConfirmedAt: stamp, gateIndex: 1, gateTitle: 'Host data', gateState: 'confirmed',
      startedAt: new Date(900).toISOString(), finishedAt: new Date(1003).toISOString(),
      lastTurn: 1, runState: 'idle', lastError: '',
    }
    const state = {
      version: 7, active: true, mode: 'agent', activeTaskId: null, autoApprove: false,
      tasks: [task], nextId: 2, pendingCommands: {}, pendingTools: {},
    }
    const prompts = { base: 'BASE RULES', stages: { done: 'DONE STAGE' }, modes: { agent: 'AGENT MODE' } }
    const detail = buildTaskDetail({ db, session, state, task, prompts, sessions: { list: () => [] } })
    assert.equal(detail.steps.plan.length, 3)
    assert.deepEqual(detail.steps.plan.map(step => step.state), ['done', 'done', 'done'])
    assert.equal(detail.steps.plan[0].confirmed, true)
    assert.equal(detail.steps.workflow.length, 1)
    assert.equal(detail.steps.workflow[0].state, 'done')
    assert.match(detail.prompts.assembled, /BASE RULES/)
    assert.match(detail.prompts.assembled, /AGENT MODE BODY/)
    assert.equal(detail.prompts.modeRows.length, 1)
    assert.equal(detail.prompts.instructionRef.promptId, 1)
    assert.equal(detail.agents.root.provider, 'deepseek')
    assert.equal(detail.agents.root.model, 'flash')
    assert.deepEqual(detail.responses.entries.map(entry => entry.role), ['user', 'assistant'])
    assert.equal(detail.responses.entries[1].text, 'Готово')
    assert.equal(detail.events.length, 2)
    assert.equal(detail.events[0].kind, 'plan')
    db.close()
  })

  await test('client details window wires the full detail payload', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /task\.detail\.get/)
    assert.match(client, /normalizeTaskDetail/)
    assert.match(client, /detail\.steps/)
    assert.match(client, /detail\.prompts/)
    assert.match(client, /detail\.agents/)
    assert.match(client, /detail\.responses/)
    assert.match(client, /dsh-aipilot-detail-responses/)
    assert.match(client, /dsh-aipilot-prompt-text/)
  })

  await test('mode can be disabled and does not create tasks', () => {
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    assert.equal(parseCommand('mode off').action.mode, null)
    assert.equal(parseCommand('mode none').action.mode, null)
    state = reduce(state, { kind: 'add', title: 'mode off test' })
    state = reduce(state, { kind: 'start', id: 't1' })
    const held = reduce(state, { kind: 'mode', mode: null })
    assert.equal(held.mode, 'agent', 'cannot disable AI Pilot while a task is active')
    state = reduce(state, { kind: 'status', id: 't1', status: 'done' })
    state = reduce(state, { kind: 'mode', mode: null })
    assert.equal(state.active, false)
    assert.equal(state.mode, null)
    assert.equal(aipilotProjection.stateSchema.parse(state).mode, null)
    assert.equal(aipilotProjection.wire.view(state).mode, null)
    const before = state.tasks.length
    state = aipilotProjection.apply(state, {
      type: 'user/message',
      time: Date.now(),
      data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'plain chat without AI Pilot' }] },
    })
    assert.equal(state.tasks.length, before, 'no task is created when no mode is selected')
  })

  await test('mode command and auto task start time', () => {
    let state = aipilotProjection.init()
    state = aipilotProjection.apply(state, {
      type: 'command/run',
      time: 1765000000000,
      data: { name: 'aipilot', args: 'mode layout', commandId: 'c1' },
    })
    state = aipilotProjection.apply(state, {
      type: 'command/done',
      time: 1765000000001,
      data: { commandId: 'c1', kind: 'success' },
    })
    assert.equal(state.mode, 'layout')
    state = aipilotProjection.apply(state, {
      type: 'user/message',
      time: 1765000002000,
      data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'auto task' }] },
    })
    assert.equal(state.tasks[0].startedAt, new Date(1765000002000).toISOString())
    assert.equal(aipilotProjection.wire.view(state).tasks[0].startedAt, new Date(1765000002000).toISOString())
  })

  await test('pilot commands validate aliases and arguments', () => {
    assert.equal(parseCommand('').action.kind, 'list')
    assert.equal(parseCommand('state').action.kind, 'list')
    assert.equal(parseCommand('stop').action.kind, 'off')
    assert.equal(parseCommand('approve on').action.kind, 'auto')
    assert.equal(parseCommand('approve on').action.enabled, true)
    assert.equal(parseCommand('auto-all off').action.kind, 'force')
    assert.equal(parseCommand('mode project').action.mode, 'project')
    assert.equal(parseCommand('mode off').action.mode, null)
    assert.equal(parseCommand('depth epic').action.level, 'epic')
    assert.equal(parseCommand('depth auto').action.level, null)
    assert.equal(parseCommand('translate French').action.label, 'French')
    assert.equal(parseCommand('add New task').action.title, 'New task')
    assert.equal(parseCommand('start t1').action.id, 't1')
    assert.equal(parseCommand('start').action.id, null)
    assert.equal(parseCommand('status t1 done').action.status, 'done')
    assert.equal(parseCommand('remove t1').action.id, 't1')
    assert.equal(parseCommand('execute').action.kind, 'execute')
    assert.equal(parseCommand('revise').action.kind, 'revise')
    assert.equal(parseCommand('clear').action.kind, 'clear')
    assert.equal(parseCommand('reset').action.kind, 'reset')

    const invalid = [
      'mode',
      'mode layout extra',
      'mode translation',
      'auto',
      'auto on extra',
      'status t1 active',
      'status t1 done extra',
      'status t1 unknown',
      'start t1 extra',
      'start bad/id',
      'remove t1 extra',
      'remove bad/id',
      'execute extra',
      'clear extra',
      'depth quick extra',
      'translate',
      'translate Russian',
      'add',
      'unknown',
    ]
    for (const line of invalid) assert.equal(parseCommand(line).ok, false, line)
    assert.match(parseCommand('status t1 active').error, /active is reserved/)
    assert.match(parseCommand('mode layout extra').error, /exactly one/)

    const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(source, /hint: `\[mode <\$\{COMMAND_MODES\.join\('\|'\)\}/)
    assert.match(source, /status <id> queued\|blocked\|done/)
    assert.match(source, /depth <\$\{DEPTH_LEVELS\.join\('\|'\)\}/)
    assert.match(source, /translate <lang> \[--recraft\]/)
    assert.match(source, /\/aipilot add <title>/)
    assert.doesNotMatch(source, /\/AI Pilot add/)
  })

  await test('turn state: working, idle, error, stopped, recovery', () => {
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    state = reduce(state, { kind: 'add', title: 'turn state' })
    state = reduce(state, { kind: 'start', id: 't1' })
    state = aipilotProjection.apply(state, { type: 'turn/start', time: 1765000003000, data: { turn: 1 } })
    assert.equal(state.tasks[0].runState, 'working')
    assert.equal(state.tasks[0].lastTurn, 1)
    assert.equal(aipilotProjection.wire.view(state).tasks[0].lastTurn, 1)
    state = aipilotProjection.apply(state, {
      type: 'turn/end', time: 1765000004000, data: { turn: 1, reason: { kind: 'error', error: { message: 'boom', code: 'E' } } },
    })
    assert.equal(state.tasks[0].runState, 'error')
    assert.equal(state.tasks[0].lastError, 'boom')
    assert.equal(state.tasks[0].lastTurn, 1)
    assert.equal(aipilotProjection.wire.view(state).tasks[0].runState, 'error')
    state = aipilotProjection.apply(state, { type: 'turn/start', time: 1765000005000, data: { turn: 2 } })
    assert.equal(state.tasks[0].runState, 'working')
    assert.equal(state.tasks[0].lastError, '')
    state = aipilotProjection.apply(state, {
      type: 'assistant/message', time: 1765000005500, data: { turn: 2 },
    })
    assert.equal(state.tasks[0].lastTurn, 2)
    state = aipilotProjection.apply(state, {
      type: 'turn/end', time: 1765000006000, data: { turn: 2, reason: { kind: 'aborted', reason: { kind: 'user' } } },
    })
    assert.equal(state.tasks[0].runState, 'stopped')
    assert.match(state.tasks[0].lastError, /пользовател/i)
    assert.equal(phaseSteerKind(state.tasks[0]), null)
  })

  await test('phase steering chooses review/execute only', () => {
    assert.equal(phaseSteerKind({ status: 'active', stage: 'review', runState: 'working' }), 'review')
    assert.equal(phaseSteerKind({ status: 'active', stage: 'executing', runState: 'working' }), 'execute')
    assert.equal(phaseSteerKind({ status: 'active', stage: 'planning', runState: 'working' }), null)
    assert.equal(phaseSteerKind({ status: 'active', stage: 'review', runState: 'idle' }), 'review')
    assert.equal(phaseSteerKind({ status: 'active', stage: 'review', runState: 'error' }), null)
  })

  await test('chat corrections keep the active task and its approved steps', () => {
    const task = { id: 't7', title: 'Correction task', stage: 'executing' }
    const ru = aipilotSteerPrompt(task, 'ru')
    assert.match(ru, /корректировка активной задачи t7/)
    assert.match(ru, /не новая задача/)
    assert.match(ru, /подтверждённый план/)
    const en = aipilotSteerPrompt(task, 'en')
    assert.match(en, /correction to active task t7/)
    assert.match(en, /not a new task/)
    const message = {
      id: 'm-1',
      role: 'user',
      source: { kind: 'user' },
      content: [{ type: 'text', text: 'change the target' }, { type: 'image', attachment: 'x.png' }],
    }
    const wrapped = wrapCorrectionMessage(message, task, 'ru')
    assert.equal(wrapped.id, 'm-1')
    assert.equal(wrapped.source.kind, 'user')
    assert.equal(wrapped.content.length, 3)
    assert.equal(wrapped.content[1].attachment, 'x.png')
    assert.match(wrapped.content[2].text, /корректировка активной задачи t7/)
    assert.equal(message.content.length, 2, 'the original message is not mutated')
    const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(index, /agent\/inbox\/inserted/)
    assert.match(index, /appendTaskCorrection/)
    assert.match(index, /wrapCorrectionMessage/)
    assert.match(index, /### Corrections/)
  })

  await test('continue button resumes only error or stopped tasks', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const start = client.indexOf('// #region aipilot-resume')
    const end = client.indexOf('// #endregion aipilot-resume')
    assert.ok(start > 0 && end > start, 'resume helper region is missing')
    const helpers = new Function(client.slice(start, end) + '; return { canResumeTask }')()
    assert.equal(helpers.canResumeTask({ status: 'active', runState: 'working' }), false)
    assert.equal(helpers.canResumeTask({ status: 'active', runState: 'error' }), true)
    assert.equal(helpers.canResumeTask({ status: 'active', runState: 'stopped' }), true)
    assert.equal(helpers.canResumeTask({ status: 'done', runState: 'error' }), false)
    assert.equal(helpers.canResumeTask({
      status: 'active', runState: 'idle', planConfirmedAt: '2026-01-01', stepIndex: 2, confirmedStep: 2, lastTurn: 1,
    }), false)
    assert.equal(helpers.canResumeTask(null), false)
    assert.match(client, /task\.resume/)
    assert.match(client, /dsh-aipilot-resume-btn/)
    const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(index, /action === 'task\.resume'/)
    assert.match(index, /aipilotResumePrompt/)
    assert.match(index, /agent\.status === 'running'/)
    const prompt = aipilotResumePrompt({ id: 't1' }, 'ru', 'boom')
    assert.match(prompt, /продолжение задачи t1/)
    assert.match(prompt, /boom/)
  })

  await test('AIP icon is square, two-tone and used across the UI', () => {
    const svg = readFileSync(new URL('../icon.svg', import.meta.url), 'utf8')
    assert.match(svg, /viewBox="0 0 64 64"/)
    assert.match(svg, /width="64"/)
    assert.match(svg, /height="64"/)
    assert.match(svg, /#6cc4ff/)
    assert.match(svg, /#f4b942/)
    assert.doesNotMatch(svg, /<text[\s>]/)
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /function AipilotLogo\(/)
    assert.ok((client.match(/h\(AipilotLogo/g) ?? []).length >= 2)
    assert.doesNotMatch(client, /AipilotGlyph/)
  })

  await test('thinking previews and deep details stay collapsed', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /\[data-variant="think"\] \[data-shimmer-decoration\] \+ span\{display:none!important\}/)
    assert.match(client, /setTraceOpen\(stored === '1'\)/)
    assert.doesNotMatch(client, /setTraceOpen\(stored === '1' \|\|/)
    assert.match(client, /"current\.details": "Подробно"/)
    assert.match(client, /title: t\('current\.details'\)/)
  })

  await test('task card keeps only one details row', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const start = client.indexOf('// #region aipilot-plan')
    const end = client.indexOf('// #endregion aipilot-plan')
    assert.ok(start > 0 && end > start, 'plan helper region is missing')
    const helpers = new Function(client.slice(start, end) + '; return { planChecklist, planItemLabel }')()
    const items = helpers.planChecklist('1. A\n   - A1\n2. B\n- C', 1, 2)
    assert.equal(items.length, 3)
    assert.deepEqual(items.map(item => item.state), ['done', 'current', 'pending'])
    assert.equal(items[0].text, 'A')
    assert.equal(items[0].children.length, 1)
    assert.equal(items[0].children[0].text, 'A1')
    assert.equal(helpers.planChecklist('### First\n### Second', 0, 1).length, 2)
    assert.equal(helpers.planItemLabel('### 1. `x`'), 'x')
    assert.doesNotMatch(client, /AipilotOrchestratorBlock|dsh-aipilot-orch-row|dsh-aipilot-message-trace-meta|trace-toggle-count/)
    assert.match(client, /dsh-aipilot-trace-toggle/)
    const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(index, /blueprint: task\.blueprint \?\? null/)
  })

  await test('whale states are vendored, embedded and mapped to the task', () => {
    const whaleDir = new URL('../whale/', import.meta.url)
    const STATES = ['attention', 'thinking', 'working', 'working-terminal', 'idle-chart', 'done', 'error', 'idle', 'idle-read', 'idle-coffee', 'yawning', 'spouting', 'sleeping', 'carrying']
    for (const state of STATES) {
      const file = new URL(`${state}.svg`, whaleDir)
      assert.ok(existsSync(file), `missing whale/${state}.svg`)
      assert.ok(readFileSync(file).length > 1000, `small whale/${state}.svg`)
    }
    const license = readFileSync(new URL('LICENSE', whaleDir), 'utf8')
    assert.match(license, /MIT/)
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const embedded = client.match(/const WHALE_ASSETS = (\{[\s\S]*?\n\})\n    \/\/ #endregion aipilot-whale-assets/)
    assert.ok(embedded, 'WHALE_ASSETS is not embedded')
    const assets = JSON.parse(embedded[1])
    assert.deepEqual(Object.keys(assets).sort(), [...STATES].sort())
    assert.match(gunzipSync(Buffer.from(assets.working, 'base64')).toString('utf8'), /<svg/)
    const start = client.indexOf('// #region aipilot-whale (')
    const end = client.indexOf('// #endregion aipilot-whale', start)
    assert.ok(start > 0 && end > start, 'whale helper region is missing')
    const helpers = new Function(client.slice(start, end) + '; return { whaleStateFor }')()
    assert.equal(helpers.whaleStateFor({ status: 'active', runState: 'working', stage: 'executing' }), 'working')
    assert.equal(helpers.whaleStateFor({ status: 'active', runState: 'working', stage: 'planning' }), 'thinking')
    assert.equal(helpers.whaleStateFor({ status: 'active', runState: 'working', stage: 'review' }), 'idle-chart')
    assert.equal(helpers.whaleStateFor({ status: 'active', runState: 'working', gateState: 'waiting' }), 'attention')
    assert.equal(helpers.whaleStateFor({ status: 'active', runState: 'working', stage: 'awaiting-approval' }), 'attention')
    assert.equal(helpers.whaleStateFor({ status: 'done', runState: 'idle' }), 'done')
    assert.equal(helpers.whaleStateFor({ status: 'active', runState: 'error' }), 'error')
    assert.equal(helpers.whaleStateFor({ status: 'active', runState: 'stopped' }), 'error')
    assert.equal(helpers.whaleStateFor({ status: 'active', runState: 'idle' }), 'idle')
    assert.equal(helpers.whaleStateFor(null), 'idle')
    assert.match(client, /function AipilotWhaleOverlay\(/)
    assert.match(client, /window\.__AIPILOT_WEB__/)
    assert.match(client, /id: 'aipilot-whale-overlay'/)
    assert.match(client, /dsh-aipilot-whale-overlay/)
    assert.match(client, /function AipilotWhale\(/)
    assert.match(client, /\.dsh-aipilot-whale-overlay \.dsh-aipilot-whale\{width:128px/)
    assert.match(client, /@keyframes aipilot-whale-float/)
    assert.match(client, /width:96px/)
    assert.match(client, /Math\.random\(\)/)
    assert.match(client, /key: state/)
    assert.doesNotMatch(client, /progressbar|taskProgress/)
  })

  await test('whale settings default on, persist and skip the web build', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(index, /export const DEFAULT_WHALE = \{ enabled: true, mode: 'anchor' \}/)
    assert.match(index, /mode: stored\.mode === 'roam' \? 'roam' : 'anchor'/)
    assert.match(index, /typeof input\?\.enabled === 'boolean' \? input\.enabled : current\.enabled/)
    assert.match(index, /input\?\.mode === 'roam' \|\| input\?\.mode === 'anchor' \? input\.mode : current\.mode/)
    assert.match(index, /function getWhaleSettings\(db\)/)
    assert.match(index, /function setWhaleSettings\(db, input\)/)
    assert.match(index, /whale: getWhaleSettings\(db\)/)
    assert.match(index, /action === 'whale\.get'/)
    assert.match(index, /action === 'whale\.save'/)
    assert.match(client, /settings\.whale/)
    assert.match(client, /requestApi\('whale\.save'/)
    assert.match(client, /requestApi\('whale\.get'/)
    assert.match(client, /if \(isWeb \|\| !config\.enabled\) return null/)
    assert.match(client, /window\.__AIPILOT_WEB__ === true/)
    assert.match(client, /dsh-aipilot-whale-settings/)
    assert.match(client, /settings\.whale\.anchor/)
    assert.match(client, /settings\.whale\.roam/)
  })

  await test('sidebar, whale anchor/roam and summary layout are wired', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /\.dsh-aipilot-sidebar-btn\.dsh-aipilot-web-entry\{width:30px;min-width:30px;height:30px/)
    assert.match(client, /id: 'aipilot-whale-anchor'/)
    assert.match(client, /data-aipilot-composer-anchor/)
    assert.match(client, /data-mode/)
    assert.match(client, /distance < 220/)
    assert.match(client, /pointermove/)
    assert.match(client, /requestAnimationFrame\(step\)/)
    assert.match(client, /dsh-aipilot-message-trace-summary\{display:-webkit-box;width:100%/)
    const start = client.indexOf('function AipilotTaskTrace(')
    const end = client.indexOf('function AipilotTurnTail(', start)
    assert.ok(start > 0 && end > start, 'task trace component is missing')
    const trace = client.slice(start, end)
    assert.ok(trace.indexOf('dsh-aipilot-message-trace-summary') < trace.indexOf("className: 'dsh-aipilot-trace-toggle'"))
    const detailsStart = trace.indexOf('const details = h(')
    const detailsEnd = trace.indexOf("return h('div',", detailsStart)
    assert.ok(detailsStart > 0 && detailsEnd > detailsStart)
    assert.equal(trace.slice(detailsStart, detailsEnd).includes('dsh-aipilot-message-trace-summary'), false)
  })

  await test('markdown reader uses roomy NoteDiscovery typography', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /\.dsh-aipilot-markdown\{max-width:860px;margin:0 auto;padding:8px 4px 28px/)
    assert.match(client, /\.dsh-aipilot-markdown\{[^}]*font-size:15px;line-height:1\.75/)
    assert.match(client, /\.dsh-aipilot-md-pre\{[^}]*padding:12px 14px;overflow:auto;white-space:pre/)
    assert.match(client, /\.dsh-aipilot-md-table-wrap\{overflow:auto/)
    assert.match(client, /\.dsh-aipilot-docs-preview\{[^}]*padding:0 18px 18px/)
    assert.match(client, /\.dsh-aipilot-doc-scroll\{[^}]*padding:12px 18px/)
    assert.doesNotMatch(client, /dsh-aipilot-md-editor|contenteditable="true"/)
  })

  await test('history paginates merged rows and the client loads more', () => {
    const page = paginateHistory(['a', 'b', 'c', 'd', 'e'], 2, 1)
    assert.deepEqual(page, { items: ['b', 'c'], total: 5, hasMore: true })
    const last = paginateHistory(['a', 'b', 'c'], 2, 2)
    assert.deepEqual(last, { items: ['c'], total: 3, hasMore: false })
    assert.deepEqual(paginateHistory([], 50, 0), { items: [], total: 0, hasMore: false })
    assert.deepEqual(paginateHistory(['a', 'b', 'c'], 10, 10), { items: [], total: 3, hasMore: false })
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /history\.list', \{ limit: PAGE_SIZE, offset \}/)
    assert.match(client, /state\.hasMore/)
    assert.match(client, /t\('history\.more'\)/)
    assert.match(client, /t\('history\.count'\)/)
    const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(index, /export function paginateHistory/)
    assert.match(index, /hasMore: page\.hasMore/)
  })

  await test('automatic phases steer instead of creating follow-up turns', () => {
    const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.ok(source.includes("ctx.on('agent/turn-stopping'"))
    assert.equal(source.includes('schedulePipeline('), false)
    assert.equal(source.includes("content: [{ type: 'text', text: phasePrompt("), false)
    assert.ok(source.includes("'subagent', 'subagent_fork', 'workflow'"))
  })

  await test('client panel keeps only the mode row with agent first', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const modes = client.slice(client.indexOf('const MODES = ['), client.indexOf('const MODE_KEY'))
    assert.match(modes, /id: 'agent'[^]*id: 'architecture'/)
    const panel = client.slice(client.indexOf('function AipilotPanel('), client.indexOf('function AipilotHistory('))
    assert.match(panel, /className: 'dsh-aipilot-modes'/)
    assert.match(panel, /dsh-aipilot-auto-btn/)
    assert.match(panel, /toggleAuto/)
    assert.match(panel, /\/aipilot auto /)
    assert.match(panel, /dsh-aipilot-force-btn/)
    assert.match(panel, /toggleForce/)
    assert.match(panel, /\/aipilot force /)
    assert.match(client, /'auto\.label'/)
    assert.match(client, /'auto\.hint'/)
    assert.match(client, /dsh-aipilot-auto-btn\[aria-pressed="true"\]/)
    assert.doesNotMatch(panel, /dsh-aipilot-panel-head|dsh-aipilot-safety|dsh-aipilot-close|dsh-aipilot-banner/)
    assert.doesNotMatch(client, /dsh-aipilot-panel-head\{|dsh-aipilot-safety\{|dsh-aipilot-banner\{/)
    assert.doesNotMatch(client, /CustomEvent\('aipilot:open'/)
  })

  await test('client text blocks drop inner scroll, prompts get frames and force/digest UI exists', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    for (const selector of ['dsh-aipilot-prompt-text', 'dsh-aipilot-preview', 'dsh-aipilot-detail-responses', 'dsh-aipilot-detail-response-text']) {
      const line = client.match(new RegExp('\\.' + selector + '\\{[^}]*\\}'))
      assert.ok(line !== null, `${selector} CSS is missing`)
      assert.doesNotMatch(line[0], /max-height|overflow:auto/, `${selector} must not scroll on its own`)
    }
    assert.match(client, /\.dsh-aipilot-prompt-frame\{[^}]*border:1px solid/)
    assert.match(client, /\.dsh-aipilot-prompt-frame\{[^}]*border-left:3px solid var\(--dsw-alias-brand-primary\)/)
    assert.match(client, /className: 'dsh-aipilot-prompt-frame'/)
    assert.match(client, /\.dsh-aipilot-force-btn\[aria-pressed="true"\]\{[^}]*background:var\(--dsw-alias-state-error-primary\)/)
    assert.match(client, /\.dsh-aipilot-force-btn\{[^}]*color:var\(--dsw-alias-state-error-primary\)/)
    assert.match(client, /'force\.hint'/)
    assert.match(client, /["']summary\.plan["']/)
    assert.match(client, /["']summary\.report["']/)
    assert.match(client, /["']summary\.digest["']/)
    assert.match(client, /aipilot:task-plan-open/)
    assert.match(client, /aipilot:task-report-open/)
    assert.match(client, /aipilot:digest-open/)
    assert.match(client, /requestApi\('summary\.list'/)
    assert.match(client, /requestApi\('summary\.read'/)
    assert.match(client, /dsh-aipilot-summary-dialog/)
    assert.match(client, /aipilot-task-plan-overlay/)
    assert.match(client, /aipilot-task-report-overlay/)
    assert.match(client, /aipilot-digest-overlay/)
    assert.match(client, /function AipilotDigestButton/)
  })

  await test('plan and report viewer markdown scrolls inside the dialog', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /\.dsh-aipilot-viewer-dialog\{[^}]*height:min\(86vh,900px\)/)
    assert.match(client, /\.dsh-aipilot-viewer-dialog \.dsh-aipilot-dialog-body\{[^}]*overflow:hidden/)
    assert.match(client, /\.dsh-aipilot-viewer-stack\{[^}]*min-height:0/)
    assert.match(client, /\.dsh-aipilot-doc-scroll\{[^}]*overflow:auto/)
    assert.match(client, /\.dsh-aipilot-doc-scroll\{[^}]*max-height:none|\.dsh-aipilot-doc-scroll\{[^}]*flex:1 1 auto/)
    assert.match(client, /className: 'dsh-aipilot-viewer-dialog'/)
    assert.match(client, /className: 'dsh-aipilot-doc-scroll'/)
    assert.match(client, /dsh-aipilot-summary-preview dsh-aipilot-doc-scroll/)
    assert.match(client, /function AipilotTaskPlanOverlay/)
    assert.match(client, /function AipilotTaskReportOverlay/)
  })

  await test('client dialogs are bigger with a pinned head and .md', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /dsh-aipilot-dialog-body/)
    assert.match(client, /dsh-aipilot-settings-dialog/)
    assert.match(client, /width:min\(980px/)
    assert.match(client, /width:min\(1180px/)
    assert.match(client, /width:min\(1400px/)
    assert.match(client, /["']docs\.button["']: ["']\.md["']/)
    assert.match(client, /\.dsh-aipilot-dialog-body\{[^}]*padding:12px 16px 20px/)
    assert.match(client, /\.dsh-aipilot-summary-dialog \.dsh-aipilot-dialog-body\{[^}]*padding:10px 14px 16px/)
    assert.match(client, /\.dsh-aipilot-viewer-dialog \.dsh-aipilot-dialog-body\{[^}]*padding:10px 14px 16px/)
    assert.match(client, /\.dsh-aipilot-docs-dialog \.dsh-aipilot-dialog-body\{[^}]*padding:10px 14px 16px/)
    assert.match(client, /\.dsh-aipilot-history-dialog-head\{[^}]*flex:none/)
    assert.match(client, /\.dsh-aipilot-dialog-body\{[^}]*overflow:auto/)
    assert.match(client, /\.dsh-aipilot-markdown\{[^}]*font-size:15px/)
    assert.doesNotMatch(client, /\.dsh-aipilot-markdown\{[^}]*font-size:12px/)
    assert.equal((client.match(/\.dsh-aipilot-markdown\{[^}]*font-size:15px/g) ?? []).length, 1)
    assert.equal((client.match(/\.dsh-aipilot-markdown h1\{font-size:2em/g) ?? []).length, 1)
    assert.match(client, /\.dsh-aipilot-history-dialog .dsh-aipilot-preview-line\{font-size:12px\}/)
  })

  await test('client settings expose tall prompt editors and prompt texts', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /rows: 24/)
    assert.match(client, /dsh-aipilot-instruction-editor/)
    assert.match(client, /dsh-aipilot-instruction-editor\{min-height:clamp\(320px,50vh,760px\)/)
    assert.match(client, /dsh-aipilot-texts-editor\{min-height:clamp\(240px,36vh,620px\)/)
    assert.match(client, /dsh-aipilot-web-section/)
    assert.match(client, /dsh-aipilot-web-entry-actions/)
    assert.match(client, /'texts\.save'/)
    assert.match(client, /'settings\.texts'/)
    assert.match(client, /config\.texts/)
    const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(index, /promptTextValue\(db, 'base'/)
    assert.match(index, /PROMPT_TEXT_KEYS/)
    assert.match(index, /CREATE TABLE IF NOT EXISTS prompt_texts/)
  })

  await test('task trace chip states match stage and step progress', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const start = client.indexOf('// #region aipilot-trace-state')
    const end = client.indexOf('// #endregion aipilot-trace-state')
    assert.ok(start > 0 && end > start, 'trace-state helper region is missing')
    const helpers = new Function(client.slice(start, end) + '; return { chipStates, traceStepIndex, workflowStepTitle }')()
    assert.equal(helpers.workflowStepTitle('Recall project memory'), 'Вспомнить память проекта')
    assert.equal(helpers.workflowStepTitle('Clarify the request'), 'Уточнить запрос')
    assert.equal(helpers.workflowStepTitle('Research the workspace'), 'Исследовать воркспейс')
    assert.equal(helpers.workflowStepTitle('Build the plan'), 'Построить план')
    assert.equal(helpers.workflowStepTitle('Review the plan'), 'Проверить план')
    assert.equal(helpers.workflowStepTitle('Execute the plan'), 'Выполнить план')
    assert.equal(helpers.workflowStepTitle('Verification checkpoint'), 'Проверка результата')
    assert.equal(helpers.workflowStepTitle('Summarize the task'), 'Подвести итог')
    assert.equal(helpers.workflowStepTitle('Archive semantic chunks'), 'Сохранить смысловые фрагменты')
    assert.equal(helpers.workflowStepTitle('Hand off the result'), 'Передать результат')
    assert.equal(helpers.workflowStepTitle('Мой пользовательский шаг'), 'Мой пользовательский шаг')
    assert.equal(helpers.workflowStepTitle(''), '')
    assert.equal(
      helpers.workflowStepTitle('Recall project memory', (key) => key === 'current.steps' ? 'Steps' : ''),
      'Recall project memory',
      'English UI keeps the configured titles',
    )
    assert.match(client, /["']detail\.workflowSteps["']: ["']Этапы выполнения["']/)
    assert.match(client, /["']settings\.workflow["']: ["']Этапы выполнения["']/)
    assert.match(client, /title: workflowStepTitle\(row\.title \?\? '', t\)/)
    assert.match(client, /workflowStepTitle\(step\.title, t\)/)
    assert.deepEqual(helpers.chipStates({ status: 'active' }, 5, 3), ['done', 'done', 'current', 'pending', 'pending'])
    assert.deepEqual(helpers.chipStates({ status: 'active' }, 5, 0), ['pending', 'pending', 'pending', 'pending', 'pending'])
    assert.deepEqual(helpers.chipStates({ status: 'active' }, 3, 9), ['done', 'done', 'current'])
    assert.deepEqual(helpers.chipStates({ status: 'done' }, 4, 1), ['done', 'done', 'done', 'done'])
    assert.deepEqual(helpers.chipStates({ status: 'active' }, 0, 3), [])
    assert.equal(helpers.traceStepIndex({ status: 'active', stepIndex: 4 }, 6), 4)
    assert.equal(helpers.traceStepIndex({ status: 'active', stepIndex: 9 }, 6), 6)
    assert.equal(helpers.traceStepIndex({ status: 'done', stepIndex: 2 }, 6), 6)
    assert.doesNotMatch(client, /taskProgress|progressbar|dsh-aipilot-progress/)
    assert.doesNotMatch(client, /AipilotOrchestratorBlock/)
    const panelLine = client.match(/^.*\.dsh-aipilot-panel\{.*$/m)[0]
    assert.match(panelLine, /overflow:visible/)
    assert.doesNotMatch(panelLine, /overflow:auto|max-height/)
    assert.match(client, /function AipilotTaskTrace\(/)
    assert.match(client, /h\(AipilotTaskTrace, \{ task: activeTask, sessionId, t, summary: null, dock: true \}\)/)
    assert.match(client, /const task = doneTask/)
    assert.doesNotMatch(client, /const task = activeTask \?\? doneTask/)
    const dockLine = client.match(/^.*\.dsh-aipilot-trace-dock\{.*$/m)[0]
    assert.match(dockLine, /position:relative/)
    assert.match(dockLine, /z-index:2/)
    assert.match(dockLine, /background:var\(--dsw-alias-bg-base\)/)
    const actionsLine = client.match(/^.*\.dsh-aipilot-trace-actions\{.*$/m)[0]
    assert.match(actionsLine, /flex-direction:column/)
    assert.match(actionsLine, /flex-wrap:nowrap/)
    const turnBtnLine = client.match(/^.*\.dsh-aipilot-turn-btn\{.*$/m)[0]
    assert.match(turnBtnLine, /width:24px/)
    assert.match(turnBtnLine, /height:24px/)
    assert.match(turnBtnLine, /padding:0/)
    assert.match(client, /function AipilotPlanGlyph\(/)
    assert.match(client, /function AipilotDetailsGlyph\(/)
    assert.equal(client.includes('AipilotConductor'), false)
    assert.equal(client.includes('dsh-aipilot-maestro'), false)
    assert.equal(client.includes('dsh-aipilot-currentbar'), false)
  })

  await test('task trace card renders stage chips and no conductor', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    let record = null
    let hooks = []
    let hookIndex = 0
    const createElement = (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat() })
    const ReactStub = {
      createElement,
      Fragment: Symbol('fragment'),
      useState(initial) { const i = hookIndex++; if (!(i in hooks)) hooks[i] = initial; return [hooks[i], () => {}] },
      useRef(initial) { const i = hookIndex++; if (!(i in hooks)) hooks[i] = { current: initial }; return hooks[i] },
      useEffect() { hookIndex++ },
      useSyncExternalStore(_subscribe, get) { return get() },
    }
    const fakeWindow = {
      __ModuleLoader__: { load: (module) => { record = module } },
      addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
      setInterval() { return 0 }, clearInterval() {}, requestAnimationFrame() { return 0 }, cancelAnimationFrame() {},
    }
    new Function('window', 'require', client)(fakeWindow, () => ReactStub)
    const components = {}
    record.factory(() => ReactStub).apply({
      effect: (fn) => fn(),
      locale: { register: () => () => {} },
      slots: {
        inject: (_key, callback) => { callback(); return () => {} },
        register: (options, component) => { components[options.id] = component; return () => {} },
      },
      remote: { commands: { execute: async () => ({ ok: true }) } },
    })
    const render = (node) => {
      if (node === null || node === undefined || typeof node === 'boolean') return null
      if (typeof node === 'string' || typeof node === 'number') return { text: String(node) }
      if (Array.isArray(node)) return node.map(render)
      if (typeof node.type === 'function') {
        const previousHooks = hooks
        const previousIndex = hookIndex
        hooks = []
        hookIndex = 0
        const output = node.type({ ...node.props, children: node.children.length === 1 ? node.children[0] : node.children })
        hooks = previousHooks
        hookIndex = previousIndex
        return render(output)
      }
      return { type: node.type, props: node.props, children: node.children.map(render) }
    }
    const task = {
      id: 't1', title: 'Demo', mode: 'agent', status: 'active', phase: 'execute', phaseIndex: 8,
      stage: 'executing', runState: 'working', stepIndex: 3, stepTotal: 10, planTotal: 9, planDone: 2,
      lastTurn: 1,
    }
    const state = { active: true, mode: 'agent', activeTaskId: 't1', tasks: [task], autoApprove: false }
    const summaryTree = render(createElement(components['aipilot-summary'], {
      useProjection: () => state,
      sessionId: 's1',
      t: (key) => key,
      turn: { turn: 1 },
    }))
    assert.equal(summaryTree, null, 'the running task must not render a second card in the transcript')
    const tree = render(createElement(components['aipilot-current'], {
      useProjection: () => state,
      sessionId: 's1',
      t: (key) => key,
    }))
    const classes = []
    const chips = []
    const gateStates = []
    const turnButtons = []
    const progressBars = []
    const traceToggles = []
    const traceDetails = []
    const walk = (node) => {
      if (node === null || typeof node !== 'object') return
      if (typeof node.type === 'string') {
        const className = node.props?.className
        if (typeof className === 'string') classes.push(className)
        if (className === 'dsh-aipilot-stage-chip') chips.push(node.props['data-state'])
        if (className === 'dsh-aipilot-message-trace-gate') gateStates.push(node.props['data-state'])
        if (className === 'dsh-aipilot-turn-btn') turnButtons.push(node)
        if (className === 'dsh-aipilot-progress') progressBars.push(node)
        if (className === 'dsh-aipilot-trace-toggle') traceToggles.push(node)
        if (className === 'dsh-aipilot-trace-details') traceDetails.push(node)
      }
      for (const child of node.children ?? []) walk(child)
    }
    walk(tree)
    assert.ok(classes.some(className => className.split(' ').includes('dsh-aipilot-message-trace')))
    assert.ok(classes.some(className => className.split(' ').includes('dsh-aipilot-trace-dock')))
    assert.ok(classes.includes('dsh-aipilot-trace-actions'))
    assert.equal(classes.filter(className => className === 'dsh-aipilot-turn-btn').length, 4)
    assert.equal(turnButtons.length, 4)
    for (const button of turnButtons) {
      assert.equal(typeof button.props.title, 'string')
      assert.equal(typeof button.props['aria-label'], 'string')
      assert.equal(button.children.length, 1)
      assert.equal(button.children[0].type, 'svg')
    }
    assert.equal(chips.length, 11)
    assert.deepEqual(chips, ['done', 'done', 'done', 'done', 'done', 'done', 'done', 'current', 'pending', 'pending', 'pending'])
    assert.deepEqual(gateStates, ['waiting'])
    assert.equal(progressBars.length, 0, 'the progress bar is removed')
    assert.equal(classes.some(className => className.includes('dsh-aipilot-orchestrator')), false)
    assert.equal(classes.some(className => className.includes('dsh-aipilot-message-trace-meta')), false)
    assert.equal(traceToggles.length, 1)
    assert.equal(traceToggles[0].props['aria-expanded'], false)
    assert.equal(traceDetails.length, 1)
    assert.equal(traceDetails[0].props.hidden, true, 'the process details start collapsed')
    assert.equal(classes.some(className => className.includes('conductor')), false)
  })

  await test('materials rows and tail stick helpers are pure', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const artifactsStart = client.indexOf('// #region aipilot-artifacts')
    const artifactsEnd = client.indexOf('// #endregion aipilot-artifacts')
    assert.ok(artifactsStart > 0 && artifactsEnd > artifactsStart, 'artifact helper region is missing')
    const artifacts = new Function(client.slice(artifactsStart, artifactsEnd) + '; return { artifactRows }')()
    const t = (key, vars) => vars === undefined ? key : key + ':' + JSON.stringify(vars)
    const rows = artifacts.artifactRows({
      plan: { chars: 10, preview: 'plan' },
      report: { chars: 5, files: 2, preview: 'report' },
      result: { present: true, summaryChars: 7, files: 4, checks: 3, preview: 'result' },
      memory: { chars: 2, preview: 'memory' },
      design: { chars: 0 },
    }, t)
    assert.deepEqual(rows.map(row => row.kind), ['plan', 'report', 'result', 'checks', 'files', 'memory'])
    assert.match(rows[1].meta, /filesCount/)
    assert.equal(artifacts.artifactRows(null, t).length, 0)
    assert.equal(artifacts.artifactRows({ plan: { chars: 0 } }, t).length, 0)

    const scrollStart = client.indexOf('// #region aipilot-scroll')
    const scrollEnd = client.indexOf('// #endregion aipilot-scroll')
    assert.ok(scrollStart > 0 && scrollEnd > scrollStart, 'scroll helper region is missing')
    const scroll = new Function(client.slice(scrollStart, scrollEnd) + '; return { distanceToBottom, nearBottom }')()
    assert.equal(scroll.distanceToBottom({ top: 400, height: 200, scroll: 1000 }), 400)
    assert.equal(scroll.distanceToBottom({ top: 800, height: 200, scroll: 1000 }), 0)
    assert.equal(scroll.distanceToBottom(null), Number.POSITIVE_INFINITY)
    assert.equal(scroll.nearBottom({ top: 775, height: 200, scroll: 1000 }), true)
    assert.equal(scroll.nearBottom({ top: 700, height: 200, scroll: 1000 }), false)
  })

  await test('settings keep one web button and 2FA lives in the web window', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    const settingsStart = client.indexOf('function AipilotSettings(props)')
    const settingsEnd = client.indexOf('function AipilotOverlayDialog')
    assert.ok(settingsStart > 0 && settingsEnd > settingsStart, 'settings component is missing')
    const settings = client.slice(settingsStart, settingsEnd)
    assert.match(settings, /settings\.web\.open/)
    assert.match(settings, /aipilot:web-open/)
    assert.doesNotMatch(settings, /web\.twoFactor|web\.2fa|2fa-setup|2fa-enable|2fa-disable/)
    assert.doesNotMatch(settings, /web\.refresh/)
    const overlayStart = client.indexOf('function AipilotWebOverlay')
    const overlayEnd = client.indexOf('function AipilotDocsOverlay')
    assert.ok(overlayStart > 0 && overlayEnd > overlayStart, 'web overlay is missing')
    const overlay = client.slice(overlayStart, overlayEnd)
    for (const token of ['web.twoFactor.setup', 'web.twoFactor.enable', 'web.twoFactor.disable', 'web.2fa.qr', 'web.2fa.pending', 'web.2fa.note']) {
      assert.ok(overlay.includes(token), token + ' is missing from the web window')
    }
    assert.match(client, /requestApi\('task\.documents\.get'/)
    assert.match(client, /function AipilotArtifacts/)
    assert.match(client, /function useTailStick/)
    assert.match(client, /ref: stickRef/)
  })

  await test('pending 2FA setup is restored into the web view', () => {
    const db = new DatabaseSync(join(tmpRoot, 'two-factor-view.db'))
    db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)')
    const stamp = new Date().toISOString()
    const save = (value) => db.prepare(
      'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    ).run('web', JSON.stringify(value), stamp)
    save({ enabled: false, username: 'admin', twoFactorPendingSecret: 'JBSWY3DPEHPK3PXP' })
    const decorated = decorateWebView(db, { running: false, twoFactorPending: true })
    assert.equal(decorated.twoFactorSetup.secret, 'JBSWY3DPEHPK3PXP')
    assert.match(decorated.twoFactorSetup.otpauth, /^otpauth:\/\/totp\//)
    assert.match(decorated.twoFactorSetup.qrSvg, /^<svg/)
    assert.equal(decorated.running, false)
    save({ enabled: false, username: 'admin' })
    const plain = decorateWebView(db, { running: false })
    assert.equal(plain.twoFactorSetup, undefined)
    db.close()
  })

  await test('prompt composition is single-session and includes steps', () => {
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    state = reduce(state, { kind: 'add', title: 'prompt test' })
    state = reduce(state, { kind: 'start', id: 't1' })
    const prompt = promptText(state, {
      base: 'BASE RULES', modeText: 'MODE RULES', stageText: 'STAGE RULES',
      workflowText: 'WORKFLOW RULES', memoryText: 'MEMORY',
      finalResult: { enabled: true, instructions: 'FINAL', criteria: ['criterion'], requireFiles: false, requireChecks: true },
    })
    assert.match(prompt, /BASE RULES/)
    assert.match(prompt, /MODE RULES/)
    assert.match(prompt, /STAGE RULES/)
    assert.match(prompt, /WORKFLOW RULES/)
    assert.match(prompt, /MEMORY/)
    assert.match(prompt, /progress/)
    assert.match(prompt, /Interactive execution gate/)
    assert.match(prompt, /answer field/)
    assert.match(prompt, /print its full plan in the chat/)
    assert.match(prompt, /three levels: stage → step → checks\/files/)
    assert.match(prompt, /### Corrections/)
    assert.doesNotMatch(prompt, /planner subagent|multi-agent protocol/i)
    const base = readFileSync(new URL('../prompts/base.md', import.meta.url), 'utf8')
    assert.match(base, /Работа в одной сессии/)
    assert.match(base, /три уровня/)
    assert.doesNotMatch(base, /planner subagent|multi-agent protocol/i)
    const executing = readFileSync(new URL('../prompts/stages/executing.md', import.meta.url), 'utf8')
    assert.match(executing, /progress/)
    assert.match(executing, /Не запускай субагентов/i)
  })

  await test('task mode persists and result fills steps', () => {
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'layout' })
    state = reduce(state, { kind: 'add', title: 'mode test' })
    assert.equal(state.tasks[0].mode, 'layout')
    state = reduce(state, { kind: 'start', id: 't1' })
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    assert.equal(state.tasks[0].mode, 'agent')
    state = reduce(state, { kind: 'progress', planDone: 2, planTotal: 2, stepIndex: 0, stepTotal: 10 })
    state = reduce(state, { kind: 'result' })
    assert.equal(state.tasks[0].mode, 'agent')
    assert.equal(state.tasks[0].stepIndex, 10)
    assert.equal(state.tasks[0].stepTotal, 10)
    assert.equal(aipilotProjection.wire.view(state).tasks[0].mode, 'agent')
  })

  await test('untitled AI Pilot session gets a task title', () => {
    const calls = []
    const ctx = {
      logger: { warn: () => {} },
      get: () => ({
        get: () => undefined,
        rename: (_session, title) => calls.push(title),
      }),
    }
    titleTaskSession(ctx, { id: 's1' }, { title: 'Auto title task' })
    assert.deepEqual(calls, ['AI Pilot: Auto title task'])
    const kept = {
      logger: { warn: () => {} },
      get: () => ({
        get: () => ({ title: 'Создай режим оркестратора' }),
        rename: (_session, title) => calls.push(title),
      }),
    }
    titleTaskSession(kept, { id: 's1' }, { title: 'Should not replace' })
    assert.deepEqual(calls, ['AI Pilot: Auto title task'])
  })

  await test('followup waits for idle', async () => {
    const listeners = []
    const ctx = {
      logger: { warn: () => {}, info: () => {} },
      on: (name, fn) => { listeners.push([name, fn]); return () => {} },
      effect: (fn) => { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
    }
    const task = { id: 't1', title: 'test', status: 'active', stage: 'review' }
    const state = { active: true, mode: 'agent', activeTaskId: 't1', tasks: [task], autoApprove: false, nextId: 2 }
    const handle = { stateOf: () => state }
    const calls = []
    const agent = { session: { id: 's1' }, status: 'running', followup: message => calls.push(message) }
    const db = { prepare: () => ({ get: () => ({ value: '{"mode":"ru"}' }) }) }
    scheduleStageFollowup(ctx, db, handle, agent, 't1', 'review', 'review', true)
    assert.equal(calls.length, 0)
    for (const [name, fn] of [...listeners]) if (name === 'agent/status') fn({ agent, status: 'idle' })
    await new Promise(resolve => setTimeout(resolve, 30))
    assert.equal(calls.length, 1)
  })

  await test('plan, report and question markdown files are listed safely', async () => {
    const cwd = join(tmpRoot, 'summary-workspace')
    mkdirSync(cwd, { recursive: true })
    const planPath = await writeTaskPlanFile(cwd, 't1', '# План\n\n1. Шаг')
    assert.equal(planPath, '.aipilot/plans/t1.md')
    const reportText = taskReportMarkdown(
      { id: 't1', title: 'Summary', mode: 'agent', status: 'done', startedAt: 'a', finishedAt: 'b' },
      { summary: 'Готово', files: ['a.js'], checks: ['node --check'], criteria: ['ok'], notes: 'n' },
      '# План\n\n1. Шаг',
    )
    assert.match(reportText, /## Итог/)
    assert.match(reportText, /## План/)
    assert.match(reportText, /a\.js/)
    const reportPath = await writeTaskReportFile(cwd, 't1', reportText)
    assert.equal(reportPath, '.aipilot/reports/t1.md')
    const questionPath = await writeTaskQuestionFile(cwd, 't1', 'step', 2, taskQuestionMarkdown({
      taskId: 't1', kind: 'step', index: 2, title: 'API', detail: 'Сделай API',
      questions: ['Какой токен?'], criteria: ['тесты'], gate: 'confirmed', feedback: 'Bearer',
    }))
    assert.equal(questionPath, '.aipilot/questions/t1-step-2.md')

    const roots = [{ id: cwd, label: 'summary-workspace', path: cwd }]
    const listed = await listSummaryFiles(roots)
    assert.equal(listed.truncated, false)
    assert.deepEqual(
      listed.entries.map(entry => entry.path).sort(),
      ['.aipilot/plans/t1.md', '.aipilot/questions/t1-step-2.md', '.aipilot/reports/t1.md'],
    )
    assert.equal(listed.entries.every(entry => entry.taskId === 't1'), true)

    const plan = await readSummaryFile(cwd, roots, '.aipilot/plans/t1.md')
    assert.match(plan.text, /# План/)
    const answer = await readSummaryFile(cwd, roots, '.aipilot/questions/t1-step-2.md')
    assert.match(answer.text, /Какой токен/)
    await assert.rejects(() => readSummaryFile(cwd, roots, '../escape.md'), /summary path/)
    await assert.rejects(() => readSummaryFile(cwd, roots, '.aipilot/plans/../reports/t1.md'), /summary path/)
    await assert.rejects(() => readSummaryFile(cwd, roots, 'README.md'), /summary path/)
  })

  await test('artifact and report persistence', () => {
    const db = new DatabaseSync(join(tmpRoot, 'artifacts.db'))
    db.exec(`
      CREATE TABLE task_artifacts (session_id TEXT NOT NULL, task_id TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'saved', updated_at TEXT NOT NULL, PRIMARY KEY(session_id, task_id, kind));
      CREATE TABLE task_reports (session_id TEXT NOT NULL, task_id TEXT NOT NULL, full_report TEXT NOT NULL DEFAULT '', compressed_report TEXT NOT NULL DEFAULT '', files TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL, PRIMARY KEY(session_id, task_id));
    `)
    saveTaskArtifact(db, 's1', 't1', 'acceptance', 'tests ok')
    saveTaskReport(db, 's1', 't1', { full: '# full', compressed: 'short', files: ['a.js'] })
    const report = getTaskReport(db, 's1', 't1')
    assert.equal(report.fullReport, '# full')
    assert.equal(report.compressedReport, 'short')
    assert.deepEqual(report.files, ['a.js'])
    db.close()
  })

  await test('workflow v3 seeds every user-facing mode idempotently', () => {
    const db = new DatabaseSync(join(tmpRoot, 'workflow-modes.db'))
    db.exec(`
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE workflow_steps (
        id INTEGER PRIMARY KEY AUTOINCREMENT, mode TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
        kind TEXT NOT NULL, stage TEXT NOT NULL DEFAULT 'any', title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '', prompt_id INTEGER, enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
    `)
    const stamp = new Date().toISOString()
    const insert = db.prepare(
      'INSERT INTO workflow_steps (mode, position, kind, stage, title, body, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)',
    )
    const kinds = ['recall', 'clarify', 'research', 'plan', 'review', 'execute', 'verify', 'summarize', 'chunk', 'handoff']
    kinds.forEach((kind, position) => { insert.run('agent', position, kind, 'any', kind, '', stamp, stamp) })
    db.prepare("UPDATE workflow_steps SET title = 'МОЙ ШАГ' WHERE mode = 'agent' AND kind = 'recall'").run()
    const added = ensureWorkflowSteps(db, { steps: {} })
    const counts = Object.fromEntries(db.prepare('SELECT mode, COUNT(*) AS c FROM workflow_steps GROUP BY mode').all()
      .map(row => [row.mode, Number(row.c)]))
    for (const mode of ['agent', 'architecture', 'plan', 'review', 'layout', 'project']) {
      assert.equal(counts[mode], 10, mode + ' must have the full workflow')
    }
    assert.equal(counts.translation, undefined, 'the internal translation mode keeps no workflow')
    assert.equal(db.prepare("SELECT title FROM workflow_steps WHERE mode = 'agent' AND kind = 'recall'").get().title, 'МОЙ ШАГ')
    assert.equal(added, 50)
    assert.equal(ensureWorkflowSteps(db, { steps: {} }), 0, 'second run is a no-op')
    db.close()
  })

  await test('task documents list every readable artifact', () => {
    const db = new DatabaseSync(join(tmpRoot, 'task-documents.db'))
    db.exec(`
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE memories (
        session_id TEXT NOT NULL, task_id TEXT NOT NULL, plan TEXT NOT NULL DEFAULT '',
        memory TEXT NOT NULL DEFAULT '', design TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL,
        PRIMARY KEY (session_id, task_id)
      );
      CREATE TABLE results (
        id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL, task_id TEXT NOT NULL,
        summary TEXT NOT NULL, files TEXT NOT NULL, checks TEXT NOT NULL, criteria TEXT NOT NULL,
        notes TEXT NOT NULL, status TEXT NOT NULL, errors TEXT NOT NULL, created_at TEXT NOT NULL,
        attempt_key TEXT, prompt_id INTEGER, prompt_revision_id INTEGER
      );
      CREATE TABLE task_reports (
        session_id TEXT NOT NULL, task_id TEXT NOT NULL, full_report TEXT NOT NULL DEFAULT '',
        compressed_report TEXT NOT NULL DEFAULT '', files TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL, PRIMARY KEY (session_id, task_id)
      );
    `)
    const stamp = new Date().toISOString()
    db.prepare('INSERT INTO memories (session_id, task_id, plan, memory, design, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      's1', 't1', '1. plan text', 'note text',
      JSON.stringify({ source: 'image', spec: 'spec text', viewport: '1440x900', savedAt: stamp }), stamp,
    )
    db.prepare('INSERT INTO task_reports (session_id, task_id, full_report, compressed_report, files, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      's1', 't1', '# Full report', 'short report', JSON.stringify(['a.js', 'b.js']), stamp,
    )
    db.prepare('INSERT INTO results (session_id, task_id, summary, files, checks, criteria, notes, status, errors, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
      's1', 't1', 'Summary', JSON.stringify(['a.js']), JSON.stringify(['npm test']), '[]', 'notes', 'passed', '[]', stamp,
    )
    const docs = taskDocuments(db, 's1', 't1')
    assert.equal(docs.plan.chars, '1. plan text'.length)
    assert.match(docs.plan.preview, /plan text/)
    assert.equal(docs.report.chars, '# Full report'.length)
    assert.equal(docs.report.files, 2)
    assert.equal(docs.result.present, true)
    assert.equal(docs.result.files, 1)
    assert.equal(docs.result.checks, 1)
    assert.equal(docs.result.notesChars, 'notes'.length)
    assert.equal(docs.memory.chars, 'note text'.length)
    assert.equal(docs.design.chars > 0, true)
    assert.equal(docs.design.source, 'image')
    assert.equal(taskDocuments(db, 's1', 't2').plan.chars, 0)
    db.close()
  })

  await test('git snapshot/report in dedicated repo', async () => {
    const db = new DatabaseSync(join(tmpRoot, 'git.db'))
    db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)')
    const remote = join(tmpRoot, 'remote.git')
    execFileSync('git', ['init', '--bare', remote], { stdio: 'ignore' })
    db.prepare('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)').run(
      'gitSync',
      JSON.stringify({ enabled: true, remote, branch: 'main', autoCommit: true, autoPush: true, lastSyncAt: null, lastError: '' }),
      new Date().toISOString(),
    )
    const cwd = join(tmpRoot, 'workspace')
    mkdirSync(cwd, { recursive: true })
    const task = {
      id: 't-git', title: 'snapshot', status: 'done', phase: 'report', phaseIndex: 11,
      phaseTotal: 11, stepIndex: 10, stepTotal: 10, planDone: 2, planTotal: 2,
      startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(),
    }
    await syncTaskToGit(
      { logger: { info: () => {}, warn: () => {} } },
      db,
      task,
      { summary: 'ok', files: ['a.js'], checks: ['test'], criteria: ['x'], notes: '', status: 'passed' },
      cwd,
    )
    assert.equal(existsSync(join(cwd, '.aipilot', 'sync', 'tasks', 't-git.json')), true)
    assert.equal(existsSync(join(cwd, '.aipilot', 'sync', 'reports', 't-git.md')), true)
    assert.equal(existsSync(join(cwd, '.aipilot', 'sync', '.git')), true)
    const refs = execFileSync('git', ['--git-dir', remote, 'show-ref', '--heads', 'main'], { encoding: 'utf8' })
    assert.match(refs, /refs\/heads\/main/)
    db.close()
  })

  await test('semver update checks and guarded git updater', () => {
    assert.deepEqual(parseSemver('1.7.0'), { major: 1, minor: 7, patch: 0, prerelease: '' })
    assert.equal(parseSemver('nope'), null)
    assert.equal(compareSemver('1.7.0', '1.6.2'), 1)
    assert.equal(compareSemver('1.6.2', '1.7.0'), -1)
    assert.equal(compareSemver('1.7.0', '1.7.0'), 0)
    assert.equal(compareSemver('1.7.0', '1.7.0-rc.1'), 1)
    assert.equal(compareSemver('1.7.0-rc.1', '1.7.0'), -1)
    assert.equal(packageVersion(), JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version)

    const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(index, /action === 'update\.check'/)
    assert.match(index, /action === 'update\.apply'/)
    assert.match(index, /UPDATE_RAW_URL/)
    assert.match(index, /runGit\(status\.root, \['pull', '--ff-only', 'origin', UPDATE_BRANCH\]\)/)
    assert.match(index, /status\.dirty/)
    assert.match(index, /lewka151/)
    assert.match(index, /aipilot-harness/)

    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /requestApi\('update\.check'/)
    assert.match(client, /requestApi\('update\.apply'/)
    assert.match(client, /'settings\.updates'/)
    assert.match(client, /'settings\.updates\.apply'/)
    assert.match(client, /const updateSection =/)
    assert.match(client, /updateSection,/)
  })

  await test('project library is versioned, bounded, and path-safe', () => {
    const dir = join(tmpRoot, 'project-library')
    mkdirSync(dir, { recursive: true })
    const initialized = initProjectLibrary(dir)
    assert.equal(initialized.version, 1)
    assert.equal(initialized.created, PROJECT_FILES.length)
    for (const name of PROJECT_FILES) {
      assert.ok(existsSync(join(dir, '.aipilot', 'project', name)), name)
    }
    const first = readProjectLibrary(dir)
    assert.equal(first.available, true)
    assert.equal(first.version, 1)
    assert.match(first.text, /Project definition/)
    assert.match(first.text, /Operation memory/)

    const saved = saveProjectFile(
      dir,
      'PROJECT_DEFINITION.md',
      '# Project definition\n\nPurpose: deterministic project memory',
      1,
    )
    assert.equal(saved.version, 2)
    assert.match(readProjectLibrary(dir, { file: 'PROJECT_DEFINITION.md' }).text, /deterministic project memory/)
    assert.throws(
      () => saveProjectFile(dir, 'ARCHITECTURE.md', '# stale write', 1),
      /project library changed/,
    )
    assert.throws(
      () => saveProjectFile(dir, '../outside.md', '# nope', 2),
      /project file must be one of/,
    )
    assert.throws(
      () => saveProjectFile(dir, 'ARCHITECTURE.md', 'x'.repeat(20001), 2),
      /too large/,
    )

    const capped = readProjectLibrary(dir, { maxChars: 200 })
    assert.ok(capped.text.length <= 200, String(capped.text.length))
    assert.ok(projectPromptText(dir, 200).length <= 200)

    const parsed = parseToolArgs({
      action: 'project.save',
      projectFile: 'ARCHITECTURE.md',
      text: '# Architecture\n\nCurrent state: tested',
      expectedVersion: 2,
    })
    assert.equal(parsed.ok, true)
    assert.equal(parsed.action.kind, 'project.save')
    assert.equal(parsed.action.expectedVersion, 2)
    assert.equal(parseToolArgs({ action: 'project.get', projectFile: 'STAGE_PLAN.md' }).action.file, 'STAGE_PLAN.md')
    assert.equal(parseToolArgs({ action: 'project.init' }).action.kind, 'project.init')
  })

  await test('project mode uses project context and interactive gates', () => {
    const parsedMode = parseCommand('mode project')
    assert.equal(parsedMode.ok, true)
    assert.equal(parsedMode.action.mode, 'project')
    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'project' })
    state = reduce(state, { kind: 'add', title: 'long project' })
    state = reduce(state, { kind: 'start', id: 't1' })
    state = reduce(state, { kind: 'plan', text: '1. one\n2. two' })
    assert.equal(state.tasks[0].stage, 'review')
    state = reduce(state, { kind: 'review', approved: true })
    assert.equal(state.tasks[0].stage, 'executing')
    assert.equal(planAutoApproves({ ...state, autoAll: true, autoApprove: true }), true)
    const withProject = promptText(state, {
      base: 'base',
      modeText: 'project mode rules',
      projectText: 'PROJECT_DEFINITION: long project',
    })
    assert.match(withProject, /### Project library/)
    assert.match(withProject, /long project/)
    assert.match(withProject, /project mode/)
    const withoutProject = promptText(state, { base: 'base', modeText: 'project mode rules' })
    assert.doesNotMatch(withoutProject, /### Project library/)
  })

  await test('runbook enforces order, evidence, and state v10', () => {
    const runbook = createRunbook('release', [
      { title: 'inspect', checks: ['git status'] },
      { title: 'implement', checks: ['tests'] },
    ])
    assert.equal(runbook.status, 'active')
    assert.equal(runbook.steps.length, 2)
    assert.throws(() => completeRunbookStep(runbook, 1, 'wrong step', []), /current step 1/)
    assert.throws(() => completeRunbookStep(runbook, 0, '', []), /needs evidence/)
    const first = nextRunbookStep(runbook)
    assert.equal(first.step.status, 'active')
    const completed = completeRunbookStep(first.runbook, 0, 'git status clean', ['git status'])
    assert.equal(completed.runbook.current, 1)
    assert.equal(completed.done, false)
    assert.equal(completed.runbook.steps[0].status, 'done')
    assert.equal(completed.runbook.steps[0].evidence, 'git status clean')
    const done = completeRunbookStep(completed.runbook, 1, '44 tests passed', ['node test'])
    assert.equal(done.done, true)
    assert.equal(done.runbook.status, 'done')
    assert.match(runbookPromptText(done.runbook, 1200), /runbook is complete/i)
    const blocked = blockRunbook(runbook, 'waiting for credentials')
    assert.equal(blocked.status, 'blocked')
    assert.equal(blocked.steps[0].status, 'blocked')
    assert.equal(runbookView(done.runbook).total, 2)

    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'project' })
    state = reduce(state, { kind: 'add', title: 'long run' })
    state = reduce(state, { kind: 'start', id: 't1' })
    state = reduce(state, { kind: 'plan', text: '1. one\n2. two' })
    state = reduce(state, { kind: 'review', approved: true })
    assert.equal(aipilotProjection.stateVersion, 10)
    assert.equal(aipilotProjection.stateSchema.parse({ ...state, version: 9 }).version, 10)
    state = reduce(state, {
      kind: 'run.plan',
      title: 'execution',
      steps: [{ title: 'inspect' }, { title: 'implement' }],
    })
    assert.equal(state.tasks[0].runbook.steps.length, 2)
    state = reduce(state, { kind: 'run.next' })
    assert.equal(state.tasks[0].runbook.steps[0].status, 'active')
    state = reduce(state, { kind: 'run.complete', index: 0, evidence: 'done', checks: ['test'] })
    assert.equal(state.tasks[0].runbook.current, 1)
    state = reduce(state, { kind: 'run.complete', index: 1, evidence: 'done 2', checks: ['test'] })
    assert.equal(state.tasks[0].runbook.status, 'done')
    assert.equal(aipilotProjection.wire.view(state).tasks[0].runbook.status, 'done')
  })

  await test('depth assessment and dynamic blueprint are bounded', () => {
    assert.equal(inferDepthFromPlan('1. one\n2. two'), 'quick')
    assert.equal(inferDepthFromPlan(Array.from({ length: 10 }, (_, i) => `${i + 1}. step`).join('\n')), 'deep')
    assert.equal(inferDepthFromPlan(Array.from({ length: 20 }, (_, i) => `${i + 1}. step`).join('\n')), 'epic')

    const first = createDepth('deep', 'auto', 'multi-stage app')
    assert.equal(first.maxStages, 8)
    assert.equal(first.maxSteps, 16)
    assert.equal(first.iteration, 1)
    const second = createDepth('deep', 'auto', 'refined', first)
    assert.equal(second.iteration, 2)

    const blueprint = normalizeBlueprint([
      { title: 'Architecture', goal: 'choose stack', steps: [{ title: 'compare', checks: ['doc'] }] },
      { title: 'Build', goal: 'implement', steps: ['backend', 'ui'] },
    ], first)
    assert.equal(blueprint.stages.length, 2)
    assert.equal(blueprint.stages[0].steps[0].checks[0], 'doc')
    assert.equal(blueprint.stages[1].steps.length, 2)
    assert.equal(flattenBlueprint(blueprint).length, 3)
    assert.equal(flattenBlueprint(blueprint)[0].title, 'Architecture: compare')
    assert.match(depthPromptText(first, blueprint, 1800), /Architecture/)
    assert.ok(depthPromptText(first, blueprint, 180).length <= 180)
    assert.equal(parseToolArgs({ action: 'run.plan', fromBlueprint: true }).ok, true)
    assert.equal(parseToolArgs({ action: 'run.plan' }).ok, false)

    const parsed = parseToolArgs({
      action: 'assess',
      scale: 'deep',
      blueprint: [{ title: 'Architecture', steps: [{ title: 'choose stack' }] }],
    })
    assert.equal(parsed.ok, true)
    assert.equal(parsed.action.kind, 'assess')
    assert.equal(parsed.action.stages.length, 1)
    assert.equal(parseToolArgs({ action: 'depth', scale: 'epic' }).action.level, 'epic')
    assert.equal(parseToolArgs({ action: 'depth', scale: 'auto' }).action.level, null)

    let state = aipilotProjection.init()
    state = reduce(state, { kind: 'mode', mode: 'agent' })
    state = reduce(state, { kind: 'add', title: 'small' })
    state = reduce(state, { kind: 'start', id: 't1' })
    state = reduce(state, { kind: 'plan', text: '1. one\n2. two' })
    assert.equal(state.tasks[0].depth.level, 'quick')
    state = reduce(state, {
      kind: 'assess',
      level: 'deep',
      reason: 'whole app',
      stages: [{ title: 'Architecture', goal: 'choose', steps: [{ title: 'compare' }] }],
    })
    assert.equal(state.tasks[0].depth.level, 'deep')
    assert.equal(state.tasks[0].blueprint.stages.length, 1)
    state = reduce(state, { kind: 'depth', level: 'epic', reason: 'user override' })
    assert.equal(state.tasks[0].depth.level, 'epic')
    assert.equal(state.tasks[0].depth.source, 'user')
    state = reduce(state, { kind: 'depth', level: null })
    assert.equal(state.tasks[0].depth, null)
  })

  await test('memory overlay and icon-only sidebar are wired', () => {
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /AipilotMemoryButton/)
    assert.match(client, /AipilotMemoryOverlay/)
    assert.match(client, /aipilot-memory/)
    assert.match(client, /dsh-aipilot-sidebar-icon/)
    assert.match(client, /requestApi\('project\.get'/)
    assert.match(client, /requestApi\('project\.save'/)
    assert.match(client, /detail\.depth/)
    assert.match(client, /dsh-aipilot-memory-editor/)
    assert.match(client, /aipilot:memory-open/)
  })

  await test('web access core, host wiring and shared settings overlay are present', async () => {
    const web = await import('../web-server.js')
    const defaults = web.normalizeWebConfig({})
    assert.equal(defaults.enabled, false)
    assert.equal(defaults.port, 3331)
    const secured = web.normalizeWebConfig({ ...defaults, password: 'secret123' })
    assert.equal(web.verifyWebPassword(secured, 'secret123'), true)
    assert.equal(web.verifyWebPassword(secured, 'wrong'), false)
    const reread = web.normalizeWebConfig(secured)
    assert.equal(reread.passwordHash, secured.passwordHash)
    const source = readFileSync(new URL('../web-server.js', import.meta.url), 'utf8')
    assert.match(source, /createWebServer/)
    assert.match(source, /scryptSync/)
    assert.match(source, /createHmac/)
    assert.match(source, /bootstrapAuth/)
    assert.match(source, /dsh-aipilot-tool-btn\{display:none/)
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /AipilotWebButton/)
    assert.match(client, /AipilotWebOverlay/)
    assert.match(client, /onCloseRef = React\.useRef\(onClose\)/)
    assert.match(client, /onCloseRef\.current = onClose/)
    assert.match(client, /onCloseRef\.current\(\)/)
    assert.doesNotMatch(client, /\}, \[onClose\]\)/)
    assert.match(client, /aipilot-web/)
    assert.match(client, /aipilot:web-open/)
    assert.match(client, /requestApi\('web\.save'/)
    assert.match(client, /savePayload/)
    assert.match(client, /web\.needPassword/)
    assert.match(client, /style: \{ display: 'flex', flexDirection: 'column'/)
    assert.match(client, /requestApi\('web\.setEnabled'/)
    assert.match(client, /settings\.web\.open/)
    const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(index, /mintDshBrowserCookie/)
    assert.match(index, /probeWebServer/)
    assert.match(index, /webAccessUrls/)
    assert.match(index, /await webConfigView\(db\)/)
    assert.match(client, /urls\.map\(url => h\('a'/)
    assert.match(index, /action === 'web\.get'/)
    assert.match(index, /x-aipilot-web/)
    assert.match(index, /not available in the web version/)
    assert.match(client, /__AIPILOT_WEB__/)
    assert.match(client, /memory\.readOnly/)
    assert.match(source, /__AIPILOT_WEB__/)
    assert.match(index, /OUTPUT LANGUAGE \(MANDATORY\)/)
    assert.match(index, /Selected response language/)
    assert.match(index, /FINAL OUTPUT LANGUAGE/)
    assert.match(index, /Отвечай мне только на/)
    assert.match(index, /никогда не игнорируй эту установку/)
    assert.match(index, /mode === 'custom'/)
    assert.match(index, /Output language for this section/)
    assert.match(index, /Output language for workflow steps/)
    assert.match(index, /action === 'web\.save'/)
    assert.match(index, /action === 'web\.setEnabled'/)
    assert.match(index, /ctx\.inject\(\['webServer'/)
    assert.match(index, /web: await webConfigView\(db\)/)
  })

  await test('server security hardening and package metadata', () => {
    const server = readFileSync(new URL('../server.js', import.meta.url), 'utf8')
    assert.match(server, /timingSafeEqual/)
    assert.match(server, /x-content-type-options/)
    assert.match(server, /server\.requestTimeout = 30_000/)
    assert.match(server, /server\.headersTimeout = 10_000/)
    assert.match(server, /server\.maxHeadersCount = 64/)
    assert.match(server, /requestId\.length > 200/)
    assert.match(server, /slice\(0, 4000\)/)
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    assert.equal(pkg.license, 'MIT')
    assert.equal(pkg.repository.url, 'https://github.com/lewka151/aipilot-harness.git')
    assert.equal(pkg.repository.directory, 'aipilot-plugin')
    assert.equal(typeof pkg.scripts.test, 'string')
  })

  await test('notes base prompt names the root folder and MCP server', () => {
    const text = notesPromptText(DEFAULT_NOTES)
    assert.match(text, /### Notes base/)
    assert.match(text, /`ai pilot\//)
    assert.match(text, /mcp__notediscovery__\*/)
    assert.match(text, /\[\[Folder\/Note\]\]/)
    assert.match(text, /00_Оглавление\.md/)
    assert.match(text, /Документация\//)
    const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(source, /action === 'notes\.save'/)
    assert.match(source, /notes: getNotesSettings\(db\)/)
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /requestApi\('notes\.save'/)
    assert.match(client, /notesSection/)
    assert.match(text, /База знаний\//)
    assert.equal(notesPromptText({ ...DEFAULT_NOTES, enabled: false }), '')
    assert.equal(notesPromptText({ ...DEFAULT_NOTES, server: '' }), '')
    assert.equal(notesPromptText({ ...DEFAULT_NOTES, root: '   ' }), '')
    const custom = notesPromptText({ enabled: true, server: 'notes-x', root: '/team notes/' })
    assert.match(custom, /`team notes\//)
    assert.match(custom, /mcp__notes-x__\*/)
    assert.doesNotMatch(custom, /ai pilot/)
  })

  await test('translation command creates an internal task and forbids Russian', () => {
    const base = {
      tasks: [], activeTaskId: null, nextId: 1, pendingCommands: {}, pendingTools: {},
      autoApprove: false, autoAll: false, active: false, mode: null, instructionRef: null,
    }
    const enabled = reduce(base, { kind: 'mode', mode: 'agent' })
    const parsed = parseCommand('translate Deutsch')
    assert.equal(parsed.ok, true)
    const next = reduce(enabled, parsed.action)
    assert.equal(next.mode, 'translation')
    assert.equal(next.activeTaskId, 't1')
    assert.equal(next.tasks[0].mode, 'translation')
    assert.match(next.tasks[0].title, /Deutsch/)
    const recraft = parseCommand('translate Deutsch --recraft')
    assert.equal(recraft.ok, true)
    assert.equal(recraft.action.recraft, true)
    assert.equal(reduce(base, recraft.action).tasks[0].title.includes('Перекрафт'), true)
    assert.equal(parseCommand('translate Russian').ok, false)
  })

  await test('locale source, custom language and translation UI are wired', () => {
    const ru = JSON.parse(readFileSync(new URL('../ui-locale/ru.json', import.meta.url), 'utf8'))
    const en = JSON.parse(readFileSync(new URL('../ui-locale/en.json', import.meta.url), 'utf8'))
    assert.equal(Object.keys(ru).length, 432)
    assert.deepEqual(Object.keys(ru).sort(), Object.keys(en).sort())
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /maxLength: 150/)
    assert.match(client, /language-custom/)
    assert.match(client, /translate`\)|translation\.start/)
    const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(index, /mode === 'custom'/)
    assert.match(index, /translation'\]/)
    assert.match(index, /ui-locale\/ru\.json/)
    const instruction = readFileSync(new URL('../prompts/modes/translation.md', import.meta.url), 'utf8')
    assert.match(instruction, /Единственный источник/)
    assert.match(instruction, /\.bak/)
    assert.match(instruction, /перекрафт русского запрещён|Русский файл/)
  })

  await test('project and architecture prompts enforce long-task discipline', () => {
    const project = readFileSync(new URL('../prompts/modes/project.md', import.meta.url), 'utf8')
    assert.match(project, /очень крупной задачи|очень крупных/i)
    assert.match(project, /перечитай/i)
    assert.match(project, /runbook/i)
    assert.match(project, /дополнительные тесты|дополнительные проверки/i)
    const architecture = readFileSync(new URL('../prompts/modes/architecture.md', import.meta.url), 'utf8')
    assert.match(architecture, /не выполняй проект|никаких изменений проекта/i)
    assert.match(architecture, /полный пронумерованный план/i)
    assert.match(architecture, /факты, допущения/i)
    const index = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
    assert.match(index, /web\.twoFactor\.setup/)
    assert.match(index, /web\.twoFactor\.enable/)
    assert.match(index, /web\.twoFactor\.disable/)
    const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
    assert.match(client, /requestApi\('web\.twoFactor\.setup'/)
    assert.match(client, /web\.2fa\.setup/)
    const qr = qrSvg('otpauth://totp/AI%20Pilot%3Aadmin?secret=JBSWY3DPEHPK3PXP&issuer=AI+Pilot&algorithm=SHA1&digits=6&period=30')
    assert.match(qr, /^<svg /)
    assert.match(qr, /<path /)
    assert.ok(qr.length > 2000)
  })

  console.log(`\n${passed} tests passed`)
} finally {
  try {
    rmSync(tmpRoot, { recursive: true, force: true })
  } catch {
    // A Windows handle may still be open when an assertion fails before
    // db.close(); the original failure is the useful one.
  }
}
process.exit(0)
