import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/**
 * Project library: a small, versioned set of project-owned markdown files.
 * It complements task memory; it is not a second task database.
 */
export const PROJECT_FILES = [
  'PROJECT_DEFINITION.md',
  'ARCHITECTURE.md',
  'STAGE_PLAN.md',
  'OPERATION_MEMORY.md',
]

export const PROJECT_MAX_FILE_CHARS = 20000
export const PROJECT_MAX_TOTAL_CHARS = 40000
const INDEX_FILE = 'project.json'
const PROJECT_SUBDIR = join('.aipilot', 'project')

const TEMPLATES = {
  'PROJECT_DEFINITION.md': `# Project definition

## Purpose

## Audience

## Requirements

## Boundaries

## Acceptance
`,
  'ARCHITECTURE.md': `# Architecture

## Current state

## Accepted decisions

## Interfaces and data flow

## Constraints

## Risks
`,
  'STAGE_PLAN.md': `# Stage plan

## Current stage

## Stages

## Decision gates

## Done

## Next
`,
  'OPERATION_MEMORY.md': `# Operation memory

## Current focus

## Facts

## Open questions

## Next step
`,
}

function nowIso() {
  return new Date().toISOString()
}

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

/** Resolve the only directory this module may write. */
export function projectRoot(cwd) {
  const base = String(cwd ?? '').trim()
  if (base === '') throw new Error('workspace directory is required for project memory')
  return join(resolve(base), PROJECT_SUBDIR)
}

export function isProjectFile(value) {
  return PROJECT_FILES.includes(String(value ?? ''))
}

function indexPath(root) {
  return join(root, INDEX_FILE)
}

function readIndex(cwd) {
  const root = projectRoot(cwd)
  const path = indexPath(root)
  if (!existsSync(path)) return null
  let value
  try {
    value = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    throw new Error('project.json is not valid JSON')
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('project.json must be an object')
  }
  if (!Number.isInteger(value.version) || value.version < 1) {
    throw new Error('project.json version is invalid')
  }
  const files = value.files !== null && typeof value.files === 'object' && !Array.isArray(value.files)
    ? value.files
    : {}
  return {
    version: value.version,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '',
    files,
  }
}

function atomicWrite(path, text) {
  const temporary = `${path}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(temporary, text, 'utf8')
  renameSync(temporary, path)
}

function writeIndex(root, index) {
  atomicWrite(indexPath(root), JSON.stringify(index, null, 2) + '\n')
}

function fileRecord(text) {
  return { chars: text.length, sha256: sha256(text) }
}

function indexFiles(root, index) {
  const files = {}
  for (const name of PROJECT_FILES) {
    const path = join(root, name)
    if (!existsSync(path)) continue
    const text = readFileSync(path, 'utf8')
    files[name] = fileRecord(text)
  }
  return files
}

export function initProjectLibrary(cwd) {
  const root = projectRoot(cwd)
  mkdirSync(root, { recursive: true })
  const current = readIndex(cwd)
  let version = current?.version ?? 0
  let created = 0
  for (const name of PROJECT_FILES) {
    const path = join(root, name)
    if (existsSync(path)) continue
    atomicWrite(path, TEMPLATES[name])
    created += 1
  }
  const files = indexFiles(root, current)
  if (created > 0 || current === null) version += 1
  const index = { version, updatedAt: nowIso(), files }
  writeIndex(root, index)
  return {
    version: index.version,
    created,
    files: PROJECT_FILES.map(name => ({
      name,
      chars: files[name]?.chars ?? 0,
    })),
  }
}

export function readProjectLibrary(cwd, options = {}) {
  const root = projectRoot(cwd)
  const index = readIndex(cwd)
  if (index === null) {
    return { available: false, version: 0, updatedAt: '', files: [], text: '', truncated: false }
  }
  const requested = typeof options.file === 'string' && options.file !== '' ? options.file : ''
  if (requested !== '' && !isProjectFile(requested)) {
    throw new Error(`project file must be one of ${PROJECT_FILES.join(', ')}`)
  }
  const maxChars = Math.max(200, Math.min(PROJECT_MAX_TOTAL_CHARS, Number(options.maxChars) || 3000))
  const selected = requested === '' ? PROJECT_FILES : [requested]
  const files = []
  const chunks = []
  for (const name of selected) {
    const path = join(root, name)
    const text = existsSync(path) ? readFileSync(path, 'utf8') : ''
    files.push({ name, text, chars: text.length })
    if (text !== '') chunks.push(`## ${name}\n${text.trim()}`)
  }
  let text = chunks.join('\n\n')
  let truncated = false
  if (text.length > maxChars) {
    text = `${text.slice(0, Math.max(0, maxChars - 80)).trimEnd()}\n\n[project library truncated]`
    truncated = true
  }
  return {
    available: true,
    version: index.version,
    updatedAt: index.updatedAt,
    files,
    text,
    truncated,
  }
}

export function saveProjectFile(cwd, file, text, expectedVersion) {
  const name = String(file ?? '')
  if (!isProjectFile(name)) throw new Error(`project file must be one of ${PROJECT_FILES.join(', ')}`)
  const value = String(text ?? '')
  if (value.trim() === '') throw new Error('project file text is empty')
  if (value.length > PROJECT_MAX_FILE_CHARS) {
    throw new Error(`project file is too large (${value.length} > ${PROJECT_MAX_FILE_CHARS} chars)`)
  }
  const root = projectRoot(cwd)
  const index = readIndex(cwd)
  if (index === null) throw new Error('project library is not initialized; call project.init first')
  if (expectedVersion !== undefined && expectedVersion !== null
    && Number(expectedVersion) !== index.version) {
    const error = new Error(`project library changed: expected version ${expectedVersion}, current ${index.version}`)
    error.code = 'PROJECT_VERSION_CONFLICT'
    error.currentVersion = index.version
    throw error
  }
  const path = join(root, name)
  const previous = existsSync(path) ? readFileSync(path, 'utf8') : ''
  const currentTotal = Object.values(index.files).reduce((sum, item) => sum + (Number(item?.chars) || 0), 0)
  const total = currentTotal - previous.length + value.length
  if (total > PROJECT_MAX_TOTAL_CHARS) {
    throw new Error(`project library is too large (${total} > ${PROJECT_MAX_TOTAL_CHARS} chars)`)
  }
  atomicWrite(path, value.endsWith('\n') ? value : `${value}\n`)
  const files = indexFiles(root, index)
  const next = { version: index.version + 1, updatedAt: nowIso(), files }
  writeIndex(root, next)
  return { version: next.version, file: name, chars: files[name]?.chars ?? value.length }
}

/** Compact text for the project-mode prompt; empty when nothing was saved. */
export function projectPromptText(cwd, maxChars = 3000) {
  try {
    const library = readProjectLibrary(cwd, { maxChars })
    return library.available ? library.text : ''
  } catch {
    return ''
  }
}

/** Detail-window data; never throws because it is optional UI data. */
export function projectDetail(cwd) {
  try {
    const library = readProjectLibrary(cwd, { maxChars: PROJECT_MAX_TOTAL_CHARS })
    return {
      available: library.available,
      version: library.version,
      updatedAt: library.updatedAt,
      files: library.files.map(item => ({ name: item.name, chars: item.chars })),
      totalChars: library.files.reduce((sum, item) => sum + item.chars, 0),
    }
  } catch {
    return { available: false, version: 0, updatedAt: '', files: [], totalChars: 0 }
  }
}
