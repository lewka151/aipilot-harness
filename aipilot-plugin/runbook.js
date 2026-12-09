import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export const RUNBOOK_MAX_STEPS = 20
const MAX_TITLE = 160
const MAX_DETAIL = 2000
const MAX_EVIDENCE = 4000

function nowIso() {
  return new Date().toISOString()
}

function clip(value, limit) {
  return String(value ?? '').trim().slice(0, limit)
}

function stringList(value, limit = 10, itemLimit = 300) {
  if (!Array.isArray(value)) return []
  return value
    .filter(item => typeof item === 'string' && item.trim() !== '')
    .slice(0, limit)
    .map(item => item.trim().slice(0, itemLimit))
}

function stepId(index) {
  return `s${index + 1}`
}

export function normalizeRunbookSteps(value) {
  if (!Array.isArray(value)) return []
  return value.slice(0, RUNBOOK_MAX_STEPS).map((item, index) => {
    if (typeof item === 'string') {
      return { id: stepId(index), title: clip(item, MAX_TITLE), detail: '', checks: [] }
    }
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return null
    const title = clip(item.title, MAX_TITLE)
    if (title === '') return null
    return {
      id: stepId(index),
      title,
      detail: clip(item.detail, MAX_DETAIL),
      checks: stringList(item.checks),
    }
  }).filter(Boolean)
}

export function createRunbook(title, steps) {
  const normalized = normalizeRunbookSteps(steps)
  if (normalized.length === 0) throw new Error('run.plan needs at least one step with a title')
  const stamp = nowIso()
  return {
    id: `r-${Date.now().toString(36)}`,
    title: clip(title, MAX_TITLE) || 'Runbook',
    status: 'active',
    current: 0,
    createdAt: stamp,
    updatedAt: stamp,
    steps: normalized.map(step => ({
      ...step,
      status: 'pending',
      evidence: '',
      completedAt: null,
    })),
  }
}

function requireRunbook(runbook) {
  if (runbook === null || typeof runbook !== 'object' || !Array.isArray(runbook.steps) || runbook.steps.length === 0) {
    throw new Error('runbook is not planned; call run.plan first')
  }
  return runbook
}

function currentIndex(runbook) {
  const current = Number(runbook.current)
  if (!Number.isInteger(current) || current < 0 || current >= runbook.steps.length) {
    return -1
  }
  return current
}

export function nextRunbookStep(runbook) {
  const value = requireRunbook(runbook)
  if (value.status === 'done') throw new Error('runbook is already complete')
  if (value.status === 'blocked') throw new Error('runbook is blocked; resolve or replan it first')
  const index = currentIndex(value)
  if (index < 0) throw new Error('runbook has no current step')
  const step = value.steps[index]
  if (step.status === 'done') throw new Error(`runbook step ${index + 1} is already done`)
  if (step.status === 'active') return { runbook: value, step, index }
  const steps = value.steps.map((item, itemIndex) => itemIndex === index
    ? { ...item, status: 'active' }
    : item)
  return {
    runbook: { ...value, steps, updatedAt: nowIso() },
    step: steps[index],
    index,
  }
}

export function completeRunbookStep(runbook, index, evidence, checks) {
  const value = requireRunbook(runbook)
  if (value.status === 'done') throw new Error('runbook is already complete')
  if (value.status === 'blocked') throw new Error('runbook is blocked; resolve or replan it first')
  const expected = currentIndex(value)
  if (expected < 0) throw new Error('runbook has no current step')
  const target = Number(index)
  if (!Number.isInteger(target) || target !== expected) {
    throw new Error(`run.complete must finish current step ${expected + 1}; got ${Number.isFinite(target) ? target + 1 : 'none'}`)
  }
  const text = clip(evidence, MAX_EVIDENCE)
  if (text === '') throw new Error('run.complete needs evidence (a command, file, or observed result)')
  const stamp = nowIso()
  const steps = value.steps.map((item, itemIndex) => itemIndex === expected
    ? {
        ...item,
        status: 'done',
        evidence: text,
        checks: stringList(checks, 10, 300),
        completedAt: stamp,
      }
    : item)
  const next = expected + 1
  const done = next >= steps.length
  return {
    runbook: {
      ...value,
      steps,
      current: done ? steps.length : next,
      status: done ? 'done' : 'active',
      updatedAt: stamp,
    },
    done,
  }
}

export function blockRunbook(runbook, reason) {
  const value = requireRunbook(runbook)
  if (value.status === 'done') throw new Error('runbook is already complete')
  const text = clip(reason, MAX_EVIDENCE)
  if (text === '') throw new Error('run.block needs a reason')
  const index = currentIndex(value)
  if (index < 0) throw new Error('runbook has no current step')
  const stamp = nowIso()
  const steps = value.steps.map((item, itemIndex) => itemIndex === index
    ? { ...item, status: 'blocked', evidence: text }
    : item)
  return {
    ...value,
    steps,
    status: 'blocked',
    updatedAt: stamp,
  }
}

export function runbookView(runbook) {
  if (runbook === null || typeof runbook !== 'object' || !Array.isArray(runbook.steps)) return null
  const current = Number(runbook.current)
  return {
    id: String(runbook.id ?? ''),
    title: String(runbook.title ?? ''),
    status: ['active', 'done', 'blocked'].includes(runbook.status) ? runbook.status : 'active',
    current: Number.isInteger(current) ? current : 0,
    total: runbook.steps.length,
    steps: runbook.steps.map((step, index) => ({
      index: index + 1,
      id: String(step.id ?? ''),
      title: String(step.title ?? ''),
      status: ['pending', 'active', 'done', 'blocked'].includes(step.status) ? step.status : 'pending',
      evidence: String(step.evidence ?? ''),
      checks: Array.isArray(step.checks) ? step.checks.map(item => String(item)) : [],
    })),
  }
}

/** Compact prompt block; only injected when a runbook exists. */
export function runbookPromptText(runbook, maxChars = 1200) {
  if (runbook === null || typeof runbook !== 'object' || !Array.isArray(runbook.steps)) return ''
  const view = runbookView(runbook)
  if (view === null) return ''
  const lines = [
    '### Deterministic runbook',
    `Status: ${view.status}; step ${Math.min(view.current + 1, view.total)}/${view.total}: ${view.steps[view.current]?.title ?? 'done'}`,
    'The host accepts only the current step; never skip or reorder steps.',
    ...view.steps.map(step => `${step.index}. [${step.status}] ${step.title}${step.checks.length === 0 ? '' : ` · checks: ${step.checks.join('; ')}`}`),
    view.status === 'active'
      ? 'Call `run.next` for the only allowed step, then `run.complete` with evidence after the checks pass.'
      : view.status === 'blocked'
        ? 'The runbook is blocked; resolve the blocker or replan before continuing.'
        : 'The runbook is complete; save the final result.',
  ]
  let text = lines.join('\n')
  if (text.length > maxChars) text = `${text.slice(0, Math.max(0, maxChars - 60)).trimEnd()}\n[runbook truncated]`
  return text
}

/** Persist the runbook as an audit artifact next to plans/reports. */
export function writeRunbookFile(cwd, taskId, runbook) {
  const base = String(cwd ?? '').trim()
  if (base === '') throw new Error('workspace directory is required for a runbook artifact')
  if (!/^[A-Za-z0-9_-]+$/.test(String(taskId))) throw new Error('invalid task id for a runbook artifact')
  const dir = join(resolve(base), '.aipilot', 'plans')
  mkdirSync(dir, { recursive: true })
  const path = join(dir, `${taskId}.runbook.json`)
  writeFileSync(path, JSON.stringify(runbook, null, 2) + '\n', 'utf8')
  return path
}

export function readRunbookFile(cwd, taskId) {
  const base = String(cwd ?? '').trim()
  if (base === '' || !/^[A-Za-z0-9_-]+$/.test(String(taskId))) return null
  const path = join(resolve(base), '.aipilot', 'plans', `${taskId}.runbook.json`)
  if (!existsSync(path)) return null
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}
