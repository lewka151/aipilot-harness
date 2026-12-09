/** Depth and dynamic stage planning for long tasks. */

export const DEPTH_LEVELS = ['quick', 'standard', 'deep', 'epic']

export const DEPTH_PROFILES = {
  quick: { maxStages: 1, maxSteps: 3, maxIterations: 1, label: 'Quick' },
  standard: { maxStages: 4, maxSteps: 8, maxIterations: 2, label: 'Standard' },
  deep: { maxStages: 8, maxSteps: 16, maxIterations: 3, label: 'Deep' },
  epic: { maxStages: 12, maxSteps: 32, maxIterations: 5, label: 'Epic' },
}

const MAX_STAGE_TITLE = 160
const MAX_GOAL = 800
const MAX_STEP_TITLE = 200
const MAX_STEP_DETAIL = 1200
const MAX_CHECKS = 8

function nowIso() {
  return new Date().toISOString()
}

function clip(value, limit) {
  return String(value ?? '').trim().slice(0, limit)
}

function stringList(value, limit = MAX_CHECKS, itemLimit = 240) {
  if (!Array.isArray(value)) return []
  return value
    .filter(item => typeof item === 'string' && item.trim() !== '')
    .slice(0, limit)
    .map(item => item.trim().slice(0, itemLimit))
}

export function isDepthLevel(value) {
  return DEPTH_LEVELS.includes(String(value ?? ''))
}

export function createDepth(level, source = 'auto', reason = '', previous = null) {
  if (!isDepthLevel(level)) throw new Error(`depth must be one of ${DEPTH_LEVELS.join(', ')}`)
  const profile = DEPTH_PROFILES[level]
  const same = previous !== null && typeof previous === 'object' && previous.level === level
  const previousIteration = same ? Math.max(1, Number(previous.iteration) || 1) : 0
  return {
    level,
    source: source === 'user' ? 'user' : 'auto',
    reason: clip(reason, 600),
    maxStages: profile.maxStages,
    maxSteps: profile.maxSteps,
    maxIterations: profile.maxIterations,
    iteration: same ? Math.min(profile.maxIterations, previousIteration + 1) : 1,
    decidedAt: nowIso(),
  }
}

/** Cheap deterministic fallback when the model did not call assess. */
export function inferDepthFromPlan(planText) {
  const text = String(planText ?? '')
  const top = text.split(/\r?\n/).filter(line => /^(?:\d+[.)]|[-*+])\s+\S/.test(line)).length
  const count = top > 0 ? top : text.split(/\r?\n/).filter(line => /^\s{2,}(?:\d+[.)]|-)\s+\S/.test(line)).length
  if (count <= 3) return 'quick'
  if (count <= 8) return 'standard'
  if (count <= 15) return 'deep'
  return 'epic'
}

export function normalizeBlueprint(stages, depth) {
  if (!Array.isArray(stages) || stages.length === 0) return null
  const profile = DEPTH_PROFILES[depth?.level] ?? DEPTH_PROFILES.standard
  const maxStages = Math.max(1, Number(depth?.maxStages) || profile.maxStages)
  const maxSteps = Math.max(1, Number(depth?.maxSteps) || profile.maxSteps)
  let totalSteps = 0
  const normalized = []
  for (const [stageIndex, stage] of stages.slice(0, maxStages).entries()) {
    if (stage === null || typeof stage !== 'object' || Array.isArray(stage)) continue
    const title = clip(stage.title, MAX_STAGE_TITLE)
    if (title === '') continue
    const steps = []
    for (const [stepIndex, step] of (Array.isArray(stage.steps) ? stage.steps : []).entries()) {
      if (totalSteps >= maxSteps) break
      const value = typeof step === 'string' ? { title: step } : step
      if (value === null || typeof value !== 'object' || Array.isArray(value)) continue
      const stepTitle = clip(value.title, MAX_STEP_TITLE)
      if (stepTitle === '') continue
      steps.push({
        id: `st${stageIndex + 1}.s${stepIndex + 1}`,
        title: stepTitle,
        detail: clip(value.detail, MAX_STEP_DETAIL),
        checks: stringList(value.checks),
      })
      totalSteps += 1
    }
    normalized.push({
      id: `st${stageIndex + 1}`,
      title,
      goal: clip(stage.goal, MAX_GOAL),
      steps,
    })
  }
  if (normalized.length === 0) return null
  return { stages: normalized, updatedAt: nowIso() }
}

/** Flatten stages into deterministic runbook steps when the model asks for it. */
export function flattenBlueprint(blueprint) {
  if (blueprint === null || typeof blueprint !== 'object' || !Array.isArray(blueprint.stages)) return []
  const steps = []
  for (const stage of blueprint.stages) {
    for (const step of Array.isArray(stage.steps) ? stage.steps : []) {
      steps.push({
        title: `${stage.title}: ${step.title}`,
        detail: step.detail,
        checks: step.checks,
      })
    }
  }
  return steps.slice(0, 48)
}

export function depthView(depth, blueprint) {
  if (depth === null || typeof depth !== 'object' || !isDepthLevel(depth.level)) return null
  const stages = blueprint !== null && typeof blueprint === 'object' && Array.isArray(blueprint.stages)
    ? blueprint.stages.map((stage, index) => ({
        index: index + 1,
        id: String(stage.id ?? ''),
        title: String(stage.title ?? ''),
        goal: String(stage.goal ?? ''),
        steps: (Array.isArray(stage.steps) ? stage.steps : []).map((step, stepIndex) => ({
          index: stepIndex + 1,
          id: String(step.id ?? ''),
          title: String(step.title ?? ''),
          detail: String(step.detail ?? ''),
          checks: Array.isArray(step.checks) ? step.checks.map(item => String(item)) : [],
        })),
      }))
    : []
  return {
    level: depth.level,
    source: depth.source === 'user' ? 'user' : 'auto',
    reason: String(depth.reason ?? ''),
    maxStages: Number(depth.maxStages) || DEPTH_PROFILES[depth.level].maxStages,
    maxSteps: Number(depth.maxSteps) || DEPTH_PROFILES[depth.level].maxSteps,
    maxIterations: Number(depth.maxIterations) || DEPTH_PROFILES[depth.level].maxIterations,
    iteration: Math.max(1, Number(depth.iteration) || 1),
    decidedAt: String(depth.decidedAt ?? ''),
    stages,
  }
}

/** Compact prompt block; only injected when a depth decision exists. */
export function depthPromptText(depth, blueprint, maxChars = 1800) {
  const view = depthView(depth, blueprint)
  if (view === null) return ''
  const lines = [
    '### Depth and dynamic stages',
    `Depth: ${view.level} (${view.source}), iteration ${view.iteration}/${view.maxIterations}; `
      + `limits: ${view.maxStages} stages, ${view.maxSteps} steps.`,
    view.reason === '' ? '' : `Reason: ${view.reason}`,
    'Fixed lifecycle gates remain: plan review, verification, final result. Dynamic stages are task-specific.',
  ].filter(Boolean)
  if (view.stages.length === 0) {
    lines.push('No dynamic stages recorded; use the lightest sufficient plan for this task.')
  } else {
    lines.push('Stages:')
    for (const stage of view.stages) {
      lines.push(`${stage.index}. ${stage.title}${stage.goal === '' ? '' : ` — ${stage.goal}`}`)
      for (const step of stage.steps) {
        lines.push(`   - ${step.title}${step.checks.length === 0 ? '' : ` · checks: ${step.checks.join('; ')}`}`)
      }
    }
    lines.push('Use `assess` again only to refine the blueprint; do not inflate a small task.')
  }
  let text = lines.join('\n')
  if (text.length > maxChars) text = `${text.slice(0, Math.max(0, maxChars - 70)).trimEnd()}\n[depth plan truncated]`
  return text
}
