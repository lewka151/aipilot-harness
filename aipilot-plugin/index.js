/**
 * AI Pilot host half.
 *
 * The durable state is a pure fold over the Session log: user chat messages
 * create tasks automatically, `/aipilot` commands control the board, and model
 * actions are `aipilot` tool calls. The resulting `aipilot` projection is
 * rendered by the Client panel and read by the system-prompt section, so
 * resume, fork, and replay restore the board.
 *
 * A board mutation is applied only after its paired `command/done` or
 * `tool/result` reports success. The pending action stays in projection state,
 * so replay reaches the same result without trusting a failed call.
 */

import { createHash, randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { readFile, readdir, realpath, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import {
  archiveTask,
  listChunks,
  projectMemoryInfo,
  projectMemoryPath,
  recallChunks,
} from './project-memory.js'
import {
  initProjectLibrary,
  PROJECT_FILES,
  projectDetail,
  projectPromptText,
  readProjectLibrary,
  saveProjectFile,
} from './project-library.js'
import {
  blockRunbook,
  completeRunbookStep,
  createRunbook,
  nextRunbookStep,
  runbookPromptText,
  runbookView,
  writeRunbookFile,
} from './runbook.js'
import {
  createDepth,
  DEPTH_LEVELS,
  depthPromptText,
  depthView,
  flattenBlueprint,
  inferDepthFromPlan,
  isDepthLevel,
  normalizeBlueprint,
} from './depth.js'
import {
  beginTwoFactorSetup,
  confirmTwoFactorSetup,
  createWebServer,
  DEFAULT_WEB_CONFIG,
  disableTwoFactor,
  generateTotpSecret,
  normalizeWebConfig,
  otpauthUri,
  publicWebConfig,
  webAccessUrls,
} from './web-server.js'
import qrcode from './vendor/qrcode.mjs'
import { stringToBytes } from './vendor/qrcode_UTF8.mjs'

qrcode.stringToBytes = stringToBytes

/** Render an SVG QR code for a short UTF-8 string (otpauth URI). */
export function qrSvg(text, cellSize = 5, margin = 4) {
  const code = qrcode(0, 'M')
  code.addData(String(text), 'Byte')
  code.make()
  return code.createSvgTag({ cellSize, margin })
}

const MODES = ['architecture', 'plan', 'review', 'layout', 'agent', 'project', 'translation']
const STATUSES = ['queued', 'active', 'blocked', 'done']
const STAGES = ['planning', 'review', 'awaiting-approval', 'executing', 'done']
const PROMPT_TEXT_KEYS = ['base', ...['none', ...STAGES].map(stage => `stage:${stage}`)]
const PHASES = [
  'intake', 'planner', 'plan-review', 'team-design', 'clarify', 'acceptance',
  'approval', 'execute', 'verify', 'review', 'report',
]
const MAX_TASKS = 100
const MAX_TITLE = 200
const PROMPT_ORDER = 700
const PHASE_MARKER = '<!-- aipilot:phase -->'
const PLUGIN_DIR = dirname(fileURLToPath(import.meta.url))
const PROMPTS_DIR = join(PLUGIN_DIR, 'prompts')
const UPDATE_REPO = 'lewka151/aipilot-harness'
const UPDATE_BRANCH = 'main'
const UPDATE_RAW_URL = `https://github.com/${UPDATE_REPO}/raw/refs/heads/${UPDATE_BRANCH}/aipilot-plugin/package.json`
const UPDATE_CLONE_URL = `https://github.com/${UPDATE_REPO}.git`
const DATA_DIR = join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'aipilot')
const DB_PATH = join(DATA_DIR, 'aipilot.db')
let webServerManager = null
let webServerOrigin = ''
const DEFAULT_MEMORY = { enabled: true, maxChars: 4000, maxPromptTokens: 6000, chunkLimit: 3 }
const DEFAULT_GIT_SYNC = {
  enabled: false,
  remote: '',
  branch: 'main',
  autoCommit: true,
  autoPush: false,
  lastSyncAt: null,
  lastError: '',
}
const execFileAsync = promisify(execFile)
const WORKFLOW_KINDS = ['recall', 'clarify', 'research', 'plan', 'review', 'execute', 'verify', 'summarize', 'chunk', 'handoff', 'instruction']
const MARKDOWN_EXCLUDES = new Set([
  '.git', 'node_modules', '.aipilot', '.venv', 'venv', 'dist', 'build', 'out',
  'coverage', '.next', '.nuxt', 'target', 'vendor', '.cache',
])
const MARKDOWN_MAX_FILES = 3000
const MARKDOWN_MAX_DEPTH = 16
const MARKDOWN_MAX_BYTES = 1_000_000
const MARKDOWN_ASSET_MAX_BYTES = 5_000_000
const MARKDOWN_IMAGE_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
}
const DEFAULT_FINAL_RESULT_RU = {
  enabled: true,
  title: 'Итоговый результат',
  instructions: 'Перед завершением сохрани итоговый результат: сводку, изменённые файлы, проверки и заметки. '
    + 'Пройденный результат автоматически завершает задачу; не вызывай status done отдельно.',
  criteria: [
    'Запрошенная работа выполнена.',
    'Изменённые файлы или результаты перечислены.',
    'Проверка выполнена и описана.',
  ],
  requireFiles: false,
  requireChecks: true,
}

const DEFAULT_FINAL_RESULT = {
  enabled: true,
  title: 'Final result',
  instructions: 'Before finishing, save a final result with a summary, changed files, checks, and notes. '
    + 'A passing result automatically marks the task done; do not call status done separately.',
  criteria: [
    'The requested work is complete.',
    'Changed files or outputs are listed.',
    'Verification is reported.',
  ],
  requireFiles: false,
  requireChecks: true,
}

/**
 * The durable notes base: `ai pilot` is the agent's root folder inside a
 * NoteDiscovery vault, reached through one MCP server. The vault root itself is
 * never changed; these values only tell the agent where its own notes live.
 */
export const DEFAULT_NOTES = {
  enabled: true,
  server: 'notediscovery',
  root: 'ai pilot',
}

/** The harness whale is on by default and has no web-build surface. */
export const DEFAULT_WHALE = { enabled: true, mode: 'anchor' }

/** Whether a notes base is configured and usable. */
export function notesEnabled(notes) {
  return notes?.enabled === true
    && String(notes.server ?? '').trim() !== ''
    && String(notes.root ?? '').trim() !== ''
}

/** Prompt section describing the NoteDiscovery notes base and its rules. */
export function notesPromptText(notes) {
  if (!notesEnabled(notes)) return ''
  const server = String(notes.server).trim()
  const root = String(notes.root).trim().replace(/^\/+|\/+$/g, '')
  return [
    '### Notes base',
    `Durable notes live in NoteDiscovery, folder \`${root}/\`, reached through the MCP tools \`mcp__${server}__*\` `
      + '(list_notes, get_note, search_notes, create_note, edit_note, append_to_note, move_note, delete_note, ...).',
    `That folder is the agent's root: read anywhere in the vault, but create and edit only inside \`${root}/\`; `
      + 'delete, move, or mass-rewrite notes only after the user confirms.',
    `Start at \`${root}/00_Оглавление.md\`; put a new topic in \`${root}/База знаний/\` and register it in that section's `
      + `Индекс note, and record a significant action in \`${root}/Журнал/\`.`,
    'Link notes as `[[Note name]]`: links by name resolve, `[[Folder/Note]]` does not.',
    `Store durable documentation and long reports as Markdown in \`${root}/Документация/\` (create it when needed), ` +
      'and link the relevant note from the index. Prefer this MCP storage over ad-hoc files for user-facing documentation.',
    'Never write passwords, tokens, or API keys into notes — only credential reference names.',
    'If the MCP tools are missing or a call fails, say so plainly; never invent note content or claim a note was written.',
  ].join('\n')
}

/** Host services this plugin needs before it may activate. */
export const inject = ['tools', 'systemPrompt', 'sessionProjections']

const MODE_LABEL = {
  architecture: 'architecture',
  plan: 'plan',
  review: 'review',
  layout: 'layout',
  agent: 'agent',
  project: 'project',
  translation: 'translation',
}

const MODE_RULES = {
  architecture: [
    'Explore the problem and design the solution before any implementation.',
    'Produce a compact architecture: context, constraints, components, interfaces, data flow, failure modes, and acceptance criteria.',
    'Inspection and preparation commands are allowed; do not implement project changes in this mode.',
  ].join(' '),
  plan: [
    'Do not implement anything in this mode.',
    'Produce an ordered, actionable plan with concrete steps, affected files or subsystems, verification steps, and risks.',
    'Make the plan detailed enough that an execution agent can follow it without redoing the design.',
  ].join(' '),
  review: [
    'Do not implement anything in this mode.',
    'Review the architecture or plan already in the conversation: find gaps, contradictions, hidden risks, missing tests, and unsafe assumptions.',
    'Return actionable findings, ordered by severity, and finish with a clear verdict: approve or revise.',
  ].join(' '),
  layout: [
    'Implement the UI from a Figma frame, screenshot, or design brief.',
    'Before the plan, inspect the source and run the preparation commands you need; do not implement the UI before the plan review.',
    'Save the intake and design spec with the `aipilot` action "design" before planning; a layout plan is rejected without it.',
    'Write real project files, match tokens/components/responsive behavior, and verify with a preview/screenshot or an explicit unavailable reason.',
  ].join(' '),
  agent: [
    'Execute the active task now, one confirmed step at a time.',
    'Decompose a large or stepwise task into numbered plan steps; save the plan with the `aipilot` action "plan".',
    'The plan and every plan step need the user\'s interactive confirmation (actions "review" and "step") before project changes; auto-approve skips the cards.',
    'Make the required changes, run relevant checks, and report concrete results.',
    'Follow an approved plan when one is present; do not redo architecture or planning unless the task is blocked.',
  ].join(' '),
  project: [
    'Run a long-lived project with explicit stages, decisions, and a deterministic runbook.',
    'Read and update the project library only at decisions and stage boundaries; keep it compact.',
    'After the plan is confirmed, execute one runbook step at a time and require evidence before completion.',
  ].join(' '),
  translation: [
    'This is an internal UI translation task. Never translate Russian into Russian and never recraft the Russian source.',
    'Read ui-locale/ru.json and translate every value into the target language from the task title, preserving keys, placeholders, Markdown and HTML.',
    'Write ui-locale/<target>.json atomically; if it exists, copy it to .bak before overwriting; validate JSON and key parity.',
    'Run npm run sync:locales and report the changed files and JSON check.',
  ].join(' '),
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export const AI_PILOT_TOOL_ACTIONS = [
  'add', 'status', 'remove', 'off', 'list', 'design', 'artifact',
  'progress', 'plan', 'review', 'step', 'memory', 'report', 'result',
  'project.init', 'project.get', 'project.save',
  'run.plan', 'run.next', 'run.complete', 'run.block', 'run.status',
  'assess', 'depth',
]

function cleanTitle(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE)
}

/**
 * The plan's major steps: top-level numbered/bulleted lines. Nested sub-bullets
 * are details of the step above them, so they never become separate gates.
 * Falls back to indented bullets and then level-2..4 headings for older plans.
 */
export function majorPlanItems(value) {
  const lines = String(value ?? '').split(/\r?\n/)
  const topLevel = lines
    .filter(line => /^(?:\d+[.)]|[-*+])\s+\S/.test(line))
    .map(line => line.trim())
  if (topLevel.length > 0) return topLevel
  const indented = lines
    .filter(line => /^\s+(?:\d+[.)]|[-*+])\s+\S/.test(line))
    .map(line => line.trim())
  if (indented.length > 0) return indented
  return lines.filter(line => /^#{2,4}\s+\S/.test(line)).map(line => line.trim())
}

function countPlanLines(value) {
  return majorPlanItems(value).length
}

function planItemAt(value, index) {
  const items = majorPlanItems(value)
  return Number.isInteger(index) && index >= 1 && index <= items.length ? items[index - 1] : ''
}

function messageText(message) {
  const blocks = Array.isArray(message?.content) ? message.content : []
  return blocks
    .filter(block => block?.type === 'text' && typeof block.text === 'string')
    .map(block => block.text)
    .join('\n')
    .trim()
}

function messageHasImage(message) {
  const blocks = Array.isArray(message?.content) ? message.content : []
  return blocks.some(block => block?.type === 'image')
}

function taskTitleFromMessage(message) {
  if (message?.source?.kind === 'aipilot-phase') return null
  const text = messageText(message)
  if (text.startsWith(PHASE_MARKER)) return null
  const firstLine = text.split('\n').map(line => line.trim()).find(line => line !== '') ?? ''
  const title = cleanTitle(firstLine)
  if (title !== '') return title
  return messageHasImage(message) ? 'Image / Figma task' : null
}

async function loadPromptFiles() {
  const read = async (path) => {
    try {
      return (await readFile(join(PROMPTS_DIR, path), 'utf8')).trim()
    } catch {
      return ''
    }
  }
  const [base, none, planning, reviewStage, awaiting, executing, done,
    recall, clarify, research, planStep, reviewStep, executeStep, verify, summarize, chunk, handoff,
    ...modeTexts] = await Promise.all([
    read('base.md'),
    read('stages/none.md'),
    read('stages/planning.md'),
    read('stages/review.md'),
    read('stages/awaiting-approval.md'),
    read('stages/executing.md'),
    read('stages/done.md'),
    read('steps/recall.md'),
    read('steps/clarify.md'),
    read('steps/research.md'),
    read('steps/plan.md'),
    read('steps/review.md'),
    read('steps/execute.md'),
    read('steps/verify.md'),
    read('steps/summarize.md'),
    read('steps/chunk.md'),
    read('steps/handoff.md'),
    ...MODES.map(mode => read(`modes/${mode}.md`)),
  ])
  return {
    base,
    stages: {
      none,
      planning,
      review: reviewStage,
      'awaiting-approval': awaiting,
      executing,
      done,
    },
    steps: { recall, clarify, research, plan: planStep, review: reviewStep, execute: executeStep, verify, summarize, chunk, handoff },
    modes: Object.fromEntries(MODES.map((mode, index) => [mode, modeTexts[index] ?? ''])),
  }
}

function isMode(value) {
  return typeof value === 'string' && MODES.includes(value)
}

function nowIso() {
  return new Date().toISOString()
}

function ensureColumn(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all()
  if (!columns.some(row => row.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
}

function openDatabase() {
  mkdirSync(DATA_DIR, { recursive: true })
  const db = new DatabaseSync(DB_PATH)
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS prompts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mode TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      current_revision_id INTEGER,
      content_hash TEXT,
      archived INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS prompt_revisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prompt_id INTEGER NOT NULL,
      revision_no INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      retry_key TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS prompt_revisions_prompt ON prompt_revisions(prompt_id, revision_no DESC);
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS prompt_texts (
      key TEXT PRIMARY KEY,
      body TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS memories (
      session_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      plan TEXT NOT NULL DEFAULT '',
      memory TEXT NOT NULL DEFAULT '',
      design TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (session_id, task_id)
    );
    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      files TEXT NOT NULL,
      checks TEXT NOT NULL,
      criteria TEXT NOT NULL,
      notes TEXT NOT NULL,
      status TEXT NOT NULL,
      errors TEXT NOT NULL,
      created_at TEXT NOT NULL,
      attempt_key TEXT,
      prompt_id INTEGER,
      prompt_revision_id INTEGER
    );
    CREATE INDEX IF NOT EXISTS results_task ON results(session_id, task_id, id DESC);
    CREATE TABLE IF NOT EXISTS task_artifacts (
      session_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'saved',
      updated_at TEXT NOT NULL,
      PRIMARY KEY(session_id, task_id, kind)
    );
    CREATE TABLE IF NOT EXISTS task_reports (
      session_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      full_report TEXT NOT NULL DEFAULT '',
      compressed_report TEXT NOT NULL DEFAULT '',
      files TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      PRIMARY KEY(session_id, task_id)
    );
    CREATE TABLE IF NOT EXISTS workflow_steps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mode TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      kind TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'any',
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      prompt_id INTEGER,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS request_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      request_hash TEXT NOT NULL,
      prompt_id INTEGER,
      prompt_revision_id INTEGER,
      status TEXT NOT NULL,
      error TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      device_id TEXT,
      request_id TEXT,
      kind TEXT,
      mode TEXT,
      language TEXT,
      synced_at TEXT,
      UNIQUE(session_id, task_id, request_hash)
    );
    CREATE TABLE IF NOT EXISTS remote_history (
      request_id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      session_id TEXT,
      task_id TEXT,
      kind TEXT,
      mode TEXT,
      language TEXT,
      status TEXT,
      error TEXT,
      summary TEXT,
      created_at TEXT,
      received_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS session_projects (
      session_id TEXT PRIMARY KEY,
      cwd TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)
  ensureColumn(db, 'prompts', 'current_revision_id', 'INTEGER')
  ensureColumn(db, 'prompts', 'content_hash', 'TEXT')
  ensureColumn(db, 'prompts', 'archived', 'INTEGER NOT NULL DEFAULT 0')
  ensureColumn(db, 'memories', 'design', "TEXT NOT NULL DEFAULT ''")
  ensureColumn(db, 'results', 'attempt_key', 'TEXT')
  ensureColumn(db, 'results', 'prompt_id', 'INTEGER')
  ensureColumn(db, 'results', 'prompt_revision_id', 'INTEGER')
  ensureColumn(db, 'request_log', 'device_id', 'TEXT')
  ensureColumn(db, 'request_log', 'request_id', 'TEXT')
  ensureColumn(db, 'request_log', 'kind', 'TEXT')
  ensureColumn(db, 'request_log', 'mode', 'TEXT')
  ensureColumn(db, 'request_log', 'language', 'TEXT')
  ensureColumn(db, 'request_log', 'synced_at', 'TEXT')
  ensureColumn(db, 'request_log', 'detail', "TEXT NOT NULL DEFAULT ''")
  return db
}

function seedDatabase(db, prompts) {
  const stamp = nowIso()
  for (const mode of MODES) {
    const row = db.prepare('SELECT COUNT(*) AS count FROM prompts WHERE mode = ? AND archived = 0').get(mode)
    if (Number(row?.count ?? 0) === 0) {
      db.prepare(
        'INSERT INTO prompts (mode, position, title, body, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)',
      ).run(mode, 0, 'Mode instructions', prompts.modes[mode] || MODE_RULES[mode] || '', stamp, stamp)
    }
  }
  db.prepare('INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)')
    .run('finalResult', JSON.stringify(DEFAULT_FINAL_RESULT), stamp)
  db.prepare('INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)')
    .run('memory', JSON.stringify(DEFAULT_MEMORY), stamp)
  db.prepare('INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)')
    .run('gitSync', JSON.stringify(DEFAULT_GIT_SYNC), stamp)
  db.prepare('INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)')
    .run('language', JSON.stringify({ mode: 'ru' }), stamp)
  db.prepare('INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)')
    .run('server', JSON.stringify({
      enabled: false,
      host: '',
      port: 8787,
      token: '',
      deviceName: '',
      deviceId: randomUUID(),
      lastSyncAt: null,
      lastError: '',
    }), stamp)
}

function hashText(text) {
  return createHash('sha256').update(String(text ?? '')).digest('hex')
}

function insertRevision(db, promptId, title, body, status = 'active', retryKey = null) {
  const row = db.prepare('SELECT COALESCE(MAX(revision_no), 0) + 1 AS next FROM prompt_revisions WHERE prompt_id = ?')
    .get(promptId)
  const revisionNo = Number(row?.next ?? 1)
  const stamp = nowIso()
  const result = db.prepare(`
    INSERT INTO prompt_revisions (prompt_id, revision_no, title, body, status, retry_key, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(promptId, revisionNo, title, body, status, retryKey, stamp)
  return Number(result.lastInsertRowid)
}

function ensurePromptRevisions(db) {
  const rows = db.prepare('SELECT * FROM prompts WHERE current_revision_id IS NULL').all()
  for (const row of rows) {
    const revisionId = insertRevision(db, row.id, row.title, row.body)
    db.prepare('UPDATE prompts SET current_revision_id = ?, content_hash = ? WHERE id = ?')
      .run(revisionId, hashText(row.body), row.id)
  }
}

/** Shipped defaults for the base prompt and each stage prompt. */
export function defaultPromptTexts(prompts) {
  const texts = { base: String(prompts.base ?? '') }
  for (const stage of ['none', ...STAGES]) {
    texts[`stage:${stage}`] = String(prompts.stages?.[stage] ?? '')
  }
  return texts
}

/**
 * Seed the editable base/stage prompt texts once. Existing rows are left
 * untouched so user edits survive plugin upgrades.
 */
export function ensurePromptTexts(db, prompts) {
  const defaults = defaultPromptTexts(prompts)
  const stamp = nowIso()
  for (const key of PROMPT_TEXT_KEYS) {
    const body = String(defaults[key] ?? '').trim()
    if (body === '') continue
    db.prepare('INSERT OR IGNORE INTO prompt_texts (key, body, updated_at) VALUES (?, ?, ?)')
      .run(key, body, stamp)
  }
}

export function listPromptTexts(db) {
  const rows = db.prepare('SELECT key, body, updated_at FROM prompt_texts').all()
  const byKey = new Map(rows.map(row => [String(row.key), row]))
  return PROMPT_TEXT_KEYS.map((key) => {
    const row = byKey.get(key)
    return {
      key,
      title: key === 'base' ? 'Base prompt' : key.replace(/^stage:/, ''),
      body: row === undefined ? '' : String(row.body),
      updatedAt: row === undefined ? null : String(row.updated_at),
    }
  })
}

export function promptTextValue(db, key, fallback) {
  try {
    const row = db.prepare('SELECT body FROM prompt_texts WHERE key = ?').get(key)
    if (row !== undefined && String(row.body).trim() !== '') return String(row.body)
  } catch {
    // Fall back to the shipped file text on an older schema.
  }
  return String(fallback ?? '')
}

export function savePromptText(db, key, body) {
  if (!PROMPT_TEXT_KEYS.includes(key)) throw new Error(`unknown prompt text key "${key}"`)
  const value = String(body ?? '').trim()
  if (value === '') throw new Error('prompt text is empty')
  db.prepare(`
    INSERT INTO prompt_texts (key, body, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at
  `).run(key, value.slice(0, 50000), nowIso())
  return listPromptTexts(db).find(item => item.key === key)
}

function defaultWorkflowSteps(prompts) {
  return [
    ['recall', 'any', 'Recall project memory', prompts.steps.recall ?? ''],
    ['clarify', 'planning', 'Clarify the request', prompts.steps.clarify ?? ''],
    ['research', 'planning', 'Research the workspace', prompts.steps.research ?? ''],
    ['plan', 'planning', 'Build the plan', prompts.steps.plan ?? ''],
    ['review', 'review', 'Review the plan', prompts.steps.review ?? ''],
    ['execute', 'executing', 'Execute the plan', prompts.steps.execute ?? ''],
    ['verify', 'executing', 'Verification checkpoint', prompts.steps.verify ?? ''],
    ['summarize', 'done', 'Summarize the task', prompts.steps.summarize ?? ''],
    ['chunk', 'done', 'Archive semantic chunks', prompts.steps.chunk ?? ''],
    ['handoff', 'done', 'Hand off the result', prompts.steps.handoff ?? ''],
  ]
}

function seedWorkflowMode(db, mode, prompts) {
  const stamp = nowIso()
  defaultWorkflowSteps(prompts).forEach(([kind, stage, title, body], position) => {
    db.prepare(`
      INSERT INTO workflow_steps (mode, position, kind, stage, title, body, prompt_id, enabled, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, NULL, 1, ?, ?)
    `).run(mode, position, kind, stage, title, body, stamp, stamp)
  })
}

/** Modes that own a user-facing workflow. The internal translation mode has none. */
const WORKFLOW_MODES = MODES.filter(mode => mode !== 'translation')
const WORKFLOW_VERSION = 3

function insertMissingWorkflowSteps(db, mode, prompts) {
  const rows = db.prepare('SELECT kind FROM workflow_steps WHERE mode = ? ORDER BY position, id').all(mode)
  const kinds = new Set(rows.map(row => row.kind))
  let position = Number(db.prepare(
    'SELECT COALESCE(MAX(position), -1) + 1 AS position FROM workflow_steps WHERE mode = ?',
  ).get(mode)?.position ?? 0)
  let added = 0
  for (const [kind, stage, title, body] of defaultWorkflowSteps(prompts)) {
    if (kinds.has(kind)) continue
    db.prepare(`
      INSERT INTO workflow_steps (mode, position, kind, stage, title, body, prompt_id, enabled, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, NULL, 1, ?, ?)
    `).run(mode, position, kind, stage, title, body, nowIso(), nowIso())
    kinds.add(kind)
    position += 1
    added += 1
  }
  return added
}

/**
 * Create the complete default workflow for every user-facing mode. Additive and
 * idempotent: a mode added after the first seed (project in 1.8.0) gets its
 * steps without touching edited or disabled rows of existing modes.
 * @returns the number of inserted rows.
 */
export function ensureWorkflowSteps(db, prompts) {
  const stored = getSetting(db, 'workflowVersion', 1)
  const version = Number(stored?.version ?? stored ?? 1)
  const oldKinds = ['recall', 'instruction', 'verify', 'summarize', 'chunk']
  let changed = 0
  for (const mode of WORKFLOW_MODES) {
    if (version < 2) {
      const rows = db.prepare('SELECT id, kind FROM workflow_steps WHERE mode = ? ORDER BY position, id').all(mode)
      const isOldDefault = rows.length === oldKinds.length && rows.every((row, index) => row.kind === oldKinds[index])
      if (isOldDefault) {
        db.prepare('DELETE FROM workflow_steps WHERE mode = ?').run(mode)
        seedWorkflowMode(db, mode, prompts)
        changed += rows.length
        continue
      }
    }
    changed += insertMissingWorkflowSteps(db, mode, prompts)
  }
  if (version !== WORKFLOW_VERSION) setSetting(db, 'workflowVersion', { version: WORKFLOW_VERSION })
  return changed
}

/**
 * sha256 bodies of the shipped prompt defaults that may still sit in a user's
 * database. Only those bodies are replaced by the current `prompts/*.md`
 * files; anything else is a user edit and stays untouched.
 */
const SHIPPED_PROMPT_HASHES = {
  agent: [
    '639f4a6b8c8e69588429ba512b4bf339152e9122c2c668abac95806561c957f1',
    'aac524d834142dde1c082c6e8383e9fde8004b11088dfb6136fd9bc701ac120a',
    '1698d1dbc8d30df978645d4bc7f8bae49728c8b794fdcb31c8c6634b027d87e2',
  ],
  architecture: ['825d5a4e375c552e36c21addd637cc0d40ea803eaea27d5ba7818d01a84ec11b'],
  plan: [
    '08a904cfcdb3d7f6d5162954ef57f4b17fa5c726ac3b2ee197f47a7efcd7b3c8',
    '3f5ba25a90a2b94ed8cf448089ad859d7d73f816033a00b9ac730d1ca37c2df5',
  ],
  review: ['a92bc499bfc5f465e65fc180e073fd1bdd2716747ab78bf8800572471de80706'],
  layout: [
    '53f99659dcd7a42061cfa4e96f52fa07e1767b4a67340724862410572d1b2773',
    'b8a45e9172ccc145efaa81a2793eaa0a480fa17af33b04971573c46591f0fafc',
  ],
}

const SHIPPED_STEP_HASHES = {
  recall: ['d63cf29ab9c73f7dbf7dee920c4604dac67e53800be62ec015e971bbe7a97072'],
  clarify: [
    'bc6f1cccc2bafeaf7dab0e270c5e67fd355a6c4341fbf7917ef15373c4e2985b',
    '53ceefd65e594d4fe7ac4b58b355dfd2c97d8294a87d0f1d62006bfd0b7e4162',
  ],
  research: ['9d7523453f9ee632ddf91e7d900624d7c3f0d7c7da0be6a4c45ddd596669bd93'],
  plan: [
    '7fe282e309f16018538da92bc9aa85340c6257bbb7625e5e3fa5ba24fe958c23',
    'dc2da4c981807d5133e97556d4473546da859dbc2b387f54ce7b7ae1987f69a1',
    '3ed5dff7480a63b2fc950e3788c8bd122c970b020f880acd5ef9977eaa3e95a8',
  ],
  review: [
    '85c604c825f0a9d440037fbf7ae14ae5fefa63ebd1d7e38e1e2fc1e0884fde63',
    '53a07015604b8ef34f807d9e186574140c8515f8cd72502db1f20b57edf5f80d',
  ],
  execute: [
    'a7a72788c59fd4140e8bf9c9fc6eef4ab86416e5450b2440701be0fe37869b62',
    'b4b4ba4e1a70d6127d9aa9a7f0f3e88c586e9fb6d3eef64683a6d1425f20d049',
    '8c08a10d1e781ebae96c697e66e1b47f532a13b785af9dcd6e067f3c4371a1f6',
  ],
  verify: [
    'bde799d5ef7e6bcce88037a8e7d03720c84ae7681d78fa1939b6932892bc1d9a',
    '3aa1bcd274c7f1d0a590fb6a7b4f3d3c7dcb4f9ed7e39ca780e3f6045a97c900',
  ],
  summarize: ['3011a55326f3ea2ca2cd287a02054b6b083718c69f920cc8d978f4565ef9dd0a'],
  chunk: ['b728eee36e9fc949c0741d5a6b0b0a443e49fc8a90f6225bc7b835558b850d84'],
  handoff: ['43c1583388bb7b0a80d1fa2ccc80de503f42571eae531759a10d0a382779841c'],
}

/**
 * Bring unedited shipped prompts in the database up to the current prompt
 * files. User-edited cells and steps (bodies outside the shipped hash set) are
 * preserved; every replacement still gets a prompt revision.
 */
export function upgradeShippedPrompts(db, prompts) {
  const replaceMode = (mode, body, hashes) => {
    const source = String(body ?? '').trim()
    if (source === '') return
    const rows = db.prepare('SELECT id, body FROM prompts WHERE mode = ? AND archived = 0').all(mode)
    for (const row of rows) {
      const current = String(row.body ?? '')
      if (current.trim() === source) continue
      if (!hashes.includes(hashText(current))) continue
      updatePrompt(db, row.id, { body: source })
    }
  }
  for (const mode of MODES) replaceMode(mode, prompts.modes?.[mode], SHIPPED_PROMPT_HASHES[mode] ?? [])
  const replaceStep = (kind, body) => {
    const source = String(body ?? '').trim()
    if (source === '') return
    const rows = db.prepare('SELECT id, body FROM workflow_steps WHERE kind = ? AND prompt_id IS NULL').all(kind)
    for (const row of rows) {
      const current = String(row.body ?? '')
      if (current.trim() === source) continue
      if (!(SHIPPED_STEP_HASHES[kind] ?? []).includes(hashText(current))) continue
      updateWorkflowStep(db, row.id, { body: source })
    }
  }
  for (const kind of WORKFLOW_KINDS) replaceStep(kind, prompts.steps?.[kind])
}

/** Load the prompt files and apply {@link upgradeShippedPrompts} to a database. */
export async function upgradeShippedPromptsFromFiles(db) {
  const prompts = await loadPromptFiles()
  upgradeShippedPrompts(db, prompts)
  return prompts
}

/**
 * One-time language migration for prompts shipped before 1.13.0. Only untouched
 * English defaults (no Cyrillic) are replaced; user-written Russian/English
 * prompts are left alone.
 */
export function upgradeLanguagePrompts(db, prompts) {
  const english = /^(# AI Pilot operating context|# Agent mode|# Project mode|# Architecture mode|# Layout mode|# Plan mode|# Review mode|# Stage:)/
  const rows = db.prepare('SELECT id, mode, body FROM prompts WHERE archived = 0').all()
  for (const row of rows) {
    const body = String(row.body ?? '')
    if (!english.test(body)) continue
    const source = String(prompts.modes?.[row.mode] ?? '').trim()
    if (source !== '') updatePrompt(db, row.id, { body: source })
  }
  const texts = db.prepare('SELECT key, body FROM prompt_texts').all()
  for (const row of texts) {
    const body = String(row.body ?? '')
    if (!english.test(body)) continue
    const key = String(row.key)
    const source = key === 'base'
      ? String(prompts.base ?? '').trim()
      : String(prompts.stages?.[key.replace(/^stage:/, '')] ?? '').trim()
    if (source !== '') savePromptText(db, key, source)
  }
}

function parseSetting(value, fallback) {
  try {
    const parsed = JSON.parse(value)
    return parsed !== null && typeof parsed === 'object' ? parsed : fallback
  } catch {
    return fallback
  }
}

function getSetting(db, key, fallback) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
  return row === undefined ? fallback : parseSetting(row.value, fallback)
}

function setSetting(db, key, value) {
  db.prepare(`
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(key, JSON.stringify(value), nowIso())
  if (key === 'memory') compressionCache.clear()
}

function getFinalResult(db) {
  const raw = getSetting(db, 'finalResult', DEFAULT_FINAL_RESULT)
  const language = getLanguageSettings(db).mode
  const englishDefault = raw.title === DEFAULT_FINAL_RESULT.title
    && raw.instructions === DEFAULT_FINAL_RESULT.instructions
    && Array.isArray(raw.criteria)
    && raw.criteria.length === DEFAULT_FINAL_RESULT.criteria.length
    && raw.criteria.every((item, index) => item === DEFAULT_FINAL_RESULT.criteria[index])
  const fallback = language === 'ru' ? DEFAULT_FINAL_RESULT_RU : DEFAULT_FINAL_RESULT
  const stored = language === 'ru' && englishDefault ? DEFAULT_FINAL_RESULT_RU : raw
  return {
    enabled: stored.enabled !== false,
    title: String(stored.title ?? fallback.title).slice(0, 200),
    instructions: String(stored.instructions ?? fallback.instructions).slice(0, 20000),
    criteria: Array.isArray(stored.criteria)
      ? stored.criteria.map(item => String(item).trim()).filter(Boolean).slice(0, 50)
      : [...fallback.criteria],
    requireFiles: stored.requireFiles === true,
    requireChecks: stored.requireChecks === true,
  }
}

function getMemorySettings(db) {
  const stored = getSetting(db, 'memory', DEFAULT_MEMORY)
  return {
    enabled: stored.enabled !== false,
    maxChars: Math.max(300, Math.min(50000, Number.isFinite(Number(stored.maxChars)) ? Number(stored.maxChars) : 4000)),
    maxPromptTokens: Math.max(1000, Math.min(32000, Number.isFinite(Number(stored.maxPromptTokens)) ? Number(stored.maxPromptTokens) : 6000)),
    chunkLimit: Math.max(1, Math.min(8, Number.isFinite(Number(stored.chunkLimit)) ? Number(stored.chunkLimit) : 3)),
  }
}

function getNotesSettings(db) {
  const stored = getSetting(db, 'notes', DEFAULT_NOTES)
  const server = String(stored.server ?? DEFAULT_NOTES.server).trim()
  const root = String(stored.root ?? DEFAULT_NOTES.root).trim()
  return {
    enabled: stored.enabled !== false && server !== '' && root !== '',
    server: server === '' ? DEFAULT_NOTES.server : server,
    root: root === '' ? DEFAULT_NOTES.root : root,
  }
}

function setNotesSettings(db, input) {
  const server = String(input?.server ?? DEFAULT_NOTES.server).trim()
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(server)) throw new Error('invalid MCP server name')
  const root = String(input?.root ?? DEFAULT_NOTES.root).replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').trim().slice(0, 200)
  if (root === '' || root.split('/').some(part => part === '' || part === '..')) throw new Error('invalid notes root')
  const next = { enabled: input?.enabled !== false, server, root }
  setSetting(db, 'notes', next)
  return getNotesSettings(db)
}

function getWhaleSettings(db) {
  const stored = getSetting(db, 'whale', DEFAULT_WHALE)
  return {
    enabled: stored.enabled !== false,
    mode: stored.mode === 'roam' ? 'roam' : 'anchor',
  }
}

function setWhaleSettings(db, input) {
  const current = getWhaleSettings(db)
  const next = {
    enabled: typeof input?.enabled === 'boolean' ? input.enabled : current.enabled,
    mode: input?.mode === 'roam' || input?.mode === 'anchor' ? input.mode : current.mode,
  }
  setSetting(db, 'whale', next)
  return getWhaleSettings(db)
}

function getLanguageSettings(db) {
  const stored = getSetting(db, 'language', { mode: 'ru' })
  const mode = ['en', 'auto', 'custom'].includes(stored.mode) ? stored.mode : 'ru'
  const label = String(stored.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 150)
  return { mode, label }
}

function setLanguageSettings(db, input) {
  const mode = ['en', 'auto', 'custom'].includes(input?.mode) ? input.mode : 'ru'
  const label = String(input?.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 150)
  if (mode === 'custom' && label === '') throw new Error('custom language label is required')
  setSetting(db, 'language', { mode, label })
  return getLanguageSettings(db)
}

function detectLanguage(text) {
  const source = String(text ?? '')
  const cyrillic = (source.match(/[А-Яа-яЁё]/g) ?? []).length
  const latin = (source.match(/[A-Za-z]/g) ?? []).length
  if (cyrillic === 0 && latin === 0) return 'ru'
  return cyrillic >= latin * 0.35 ? 'ru' : 'en'
}

function resolveLanguage(settings, text) {
  if (settings.mode === 'ru' || settings.mode === 'en') return settings.mode
  if (settings.mode === 'custom') return settings.label
  return detectLanguage(text)
}

function languageName(language) {
  if (language === 'en') return 'English'
  if (language === 'ru') return 'Russian'
  return String(language ?? 'Russian')
}

function getServerConfig(db, includeToken = true) {
  const stored = getSetting(db, 'server', {})
  const config = {
    enabled: stored.enabled === true,
    host: String(stored.host ?? '').trim().slice(0, 200),
    port: Math.max(1, Math.min(65535, Number.isFinite(Number(stored.port)) ? Number(stored.port) : 8787)),
    token: String(stored.token ?? '').slice(0, 500),
    deviceName: String(stored.deviceName ?? '').trim().slice(0, 120),
    deviceId: String(stored.deviceId ?? '').trim() || randomUUID(),
    lastSyncAt: stored.lastSyncAt === undefined ? null : stored.lastSyncAt,
    lastError: String(stored.lastError ?? '').slice(0, 2000),
  }
  if (stored.deviceId !== config.deviceId) {
    setSetting(db, 'server', config)
  }
  if (!includeToken) config.token = ''
  return config
}

function getWebServerConfig(db) {
  return normalizeWebConfig(getSetting(db, 'web', DEFAULT_WEB_CONFIG))
}

function setWebServerConfig(db, config) {
  const normalized = normalizeWebConfig(config)
  setSetting(db, 'web', normalized)
  return normalized
}

async function probeWebServer(port) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 900)
  try {
    const response = await fetch(`http://127.0.0.1:${port}/__aipilot/health`, {
      signal: controller.signal,
      headers: { 'user-agent': 'aipilot-web-status' },
    })
    if (!response.ok) return false
    const body = await response.json()
    return body?.service === 'aipilot-web'
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Pending setup details for the authenticated DSH settings client. The public
 * web client never reaches this: its web.* actions are rejected earlier.
 */
function twoFactorSetupDetails(config) {
  const secret = String(config?.twoFactorPendingSecret ?? '')
  if (secret === '') return null
  const otpauth = otpauthUri(secret, config.username, 'AI Pilot')
  return { secret, otpauth, qrSvg: qrSvg(otpauth) }
}

export function decorateWebView(db, view) {
  if (view === null || typeof view !== 'object') return view
  const details = twoFactorSetupDetails(getWebServerConfig(db))
  return details === null ? view : { ...view, twoFactorSetup: details }
}

async function webConfigView(db) {
  const stored = getWebServerConfig(db)
  const view = webServerManager !== null
    ? webServerManager.config()
    : publicWebConfig(stored, {
        running: false,
        error: webServerOrigin === '' ? 'webServer service is not ready' : '',
        urls: webAccessUrls(stored),
      })
  const decorated = decorateWebView(db, view)
  // The manager can be stale after a manual start or a DSH restart: always
  // ask the local listener, and let a healthy listener win over "stopped".
  if (!(await probeWebServer(stored.port))) return decorated
  return {
    ...decorated,
    running: true,
    urls: webAccessUrls(stored),
    error: decorated.error === '' && decorated.running !== true
      ? 'обнаружен внешний listener AI Pilot; перезапустите DSH, чтобы управлять им'
      : decorated.error,
  }
}

function requireWebServerManager() {
  if (webServerManager === null) throw new Error('webServer service is not ready')
  return webServerManager
}

async function mintDshBrowserCookie(connection, origin) {
  const tokenized = connection.authenticatedUrl(origin)
  const response = await fetch(tokenized, {
    redirect: 'manual',
    headers: { 'user-agent': 'aipilot-web-auth' },
  })
  const values = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie') ?? '']
  const cookies = values
    .map(value => String(value).split(';')[0].trim())
    .filter(value => value !== '' && value.includes('='))
  if (cookies.length === 0) {
    throw new Error(`DSH Web did not issue a browser cookie (HTTP ${response.status})`)
  }
  return cookies.join('; ')
}

function setServerConfig(db, input) {
  const current = getServerConfig(db)
  const next = {
    ...current,
    enabled: input.enabled === undefined ? current.enabled : input.enabled === true,
    host: input.host === undefined ? current.host : String(input.host).trim().slice(0, 200),
    port: input.port === undefined
      ? current.port
      : Math.max(1, Math.min(65535, Number(input.port) || current.port)),
    token: input.token === undefined || input.token === ''
      ? current.token
      : String(input.token).slice(0, 500),
    deviceName: input.deviceName === undefined ? current.deviceName : String(input.deviceName).trim().slice(0, 120),
  }
  if (next.host !== '' && !/^[A-Za-z0-9._:[\]-]+$/.test(next.host)) {
    throw new Error('server host is invalid')
  }
  setSetting(db, 'server', next)
  return getServerConfig(db)
}

function getGitSyncConfig(db) {
  const stored = getSetting(db, 'gitSync', DEFAULT_GIT_SYNC)
  return {
    enabled: stored.enabled === true,
    remote: String(stored.remote ?? '').trim().slice(0, 1000),
    branch: String(stored.branch ?? 'main').trim().slice(0, 200) || 'main',
    autoCommit: stored.autoCommit !== false,
    autoPush: stored.autoPush === true,
    lastSyncAt: stored.lastSyncAt ?? null,
    lastError: String(stored.lastError ?? '').slice(0, 2000),
  }
}

function setGitSyncConfig(db, input) {
  const current = getGitSyncConfig(db)
  const next = {
    ...current,
    enabled: input.enabled === undefined ? current.enabled : input.enabled === true,
    remote: input.remote === undefined ? current.remote : String(input.remote).trim().slice(0, 1000),
    branch: input.branch === undefined ? current.branch : String(input.branch).trim().slice(0, 200) || 'main',
    autoCommit: input.autoCommit === undefined ? current.autoCommit : input.autoCommit === true,
    autoPush: input.autoPush === undefined ? current.autoPush : input.autoPush === true,
  }
  setSetting(db, 'gitSync', next)
  return getGitSyncConfig(db)
}

function setGitSyncState(db, patch) {
  setSetting(db, 'gitSync', { ...getGitSyncConfig(db), ...patch })
}

async function runGit(cwd, args) {
  try {
    const result = await execFileAsync('git', args, {
      cwd,
      timeout: 20000,
      windowsHide: true,
      maxBuffer: 4_000_000,
    })
    return String(result.stdout ?? '').trim()
  } catch (error) {
    const stderr = String(error?.stderr ?? '').trim()
    throw new Error(stderr || (error instanceof Error ? error.message : String(error)))
  }
}

/** Version of the installed plugin package. */
export function packageVersion() {
  try {
    const parsed = JSON.parse(readFileSync(join(PLUGIN_DIR, 'package.json'), 'utf8'))
    return typeof parsed.version === 'string' ? parsed.version : '0.0.0'
  } catch {
    return '0.0.0'
  }
}

/** Parse a plain or prerelease semantic version; returns null for anything else. */
export function parseSemver(value) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(String(value ?? '').trim())
  if (match === null) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? '',
  }
}

/** Compare two semantic versions: positive when `left` is newer than `right`. */
export function compareSemver(left, right) {
  const a = parseSemver(left)
  const b = parseSemver(right)
  if (a === null || b === null) return 0
  if (a.major !== b.major) return a.major - b.major
  if (a.minor !== b.minor) return a.minor - b.minor
  if (a.patch !== b.patch) return a.patch - b.patch
  if (a.prerelease === b.prerelease) return 0
  if (a.prerelease === '') return 1
  if (b.prerelease === '') return -1
  return a.prerelease.localeCompare(b.prerelease)
}

/** Git checkout state that the updater is allowed to change. */
async function updateGitStatus() {
  try {
    const root = (await runGit(PLUGIN_DIR, ['rev-parse', '--show-toplevel'])).split(/\r?\n/)[0].trim()
    if (root === '') throw new Error('not a git work tree')
    const remote = await runGit(root, ['remote', 'get-url', 'origin'])
    const branch = await runGit(root, ['rev-parse', '--abbrev-ref', 'HEAD'])
    const dirty = (await runGit(root, ['status', '--porcelain'])) !== ''
    const allowed = /github\.com[:/]lewka151\/aipilot-harness(?:\.git)?$/i.test(remote.trim())
    return { available: true, root, remote, branch, dirty, allowed }
  } catch {
    return { available: false, reason: 'not-git' }
  }
}

/** Ask GitHub for the published package version and compare it with the installed one. */
export async function updateCheck() {
  const current = packageVersion()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12000)
  try {
    const response = await fetch(`${UPDATE_RAW_URL}?cache=${Date.now()}`, {
      signal: controller.signal,
      headers: { 'user-agent': 'aipilot-updater', 'cache-control': 'no-cache' },
    })
    if (!response.ok) throw new Error(`GitHub responded ${response.status}`)
    const published = await response.json()
    const latest = typeof published?.version === 'string' ? published.version : ''
    if (parseSemver(latest) === null) throw new Error('published package version is invalid')
    return {
      current,
      latest,
      updateAvailable: compareSemver(latest, current) > 0,
      repo: UPDATE_REPO,
      branch: UPDATE_BRANCH,
      git: await updateGitStatus(),
      checkedAt: nowIso(),
    }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Pull the latest main when the plugin lives in a clean checkout of this repo.
 * The host half reloads only after DSH restart, so the UI reports that explicitly.
 */
export async function updateApply() {
  const before = packageVersion()
  const status = await updateGitStatus()
  const manual = {
    applied: false,
    manual: true,
    current: before,
    cloneUrl: UPDATE_CLONE_URL,
    instructions: `git clone ${UPDATE_CLONE_URL}\n# DSH → Plugins → Add plugin → <clone>/aipilot-plugin`,
  }
  if (!status.available) return manual
  if (!status.allowed) {
    return {
      ...manual,
      instructions: `origin must point to ${UPDATE_CLONE_URL}\n${status.remote}`,
    }
  }
  if (status.branch !== UPDATE_BRANCH) {
    throw new Error(`switch the checkout to ${UPDATE_BRANCH} before updating (now: ${status.branch})`)
  }
  if (status.dirty) {
    throw new Error('the plugin checkout has local changes; commit or stash them before updating')
  }
  await runGit(status.root, ['fetch', '--tags', 'origin'])
  const output = await runGit(status.root, ['pull', '--ff-only', 'origin', UPDATE_BRANCH])
  const after = packageVersion()
  return {
    applied: true,
    from: before,
    to: after,
    updated: compareSemver(after, before) > 0,
    restartRequired: true,
    output,
    git: await updateGitStatus(),
  }
}

async function ensureGitRemote(cwd, remote) {
  if (remote === '') return
  let current = ''
  try {
    current = await runGit(cwd, ['remote', 'get-url', 'origin'])
  } catch {
    current = ''
  }
  if (current === '') await runGit(cwd, ['remote', 'add', 'origin', remote])
  else if (current !== remote) await runGit(cwd, ['remote', 'set-url', 'origin', remote])
}

async function remoteHasBranch(cwd, branch) {
  try {
    const output = await runGit(cwd, ['ls-remote', '--heads', 'origin', branch])
    return output.trim() !== ''
  } catch {
    return false
  }
}

function gitReportText(task, result) {
  return [
    `# ${task.title}`,
    '',
    `Task: ${task.id}`,
    `Status: ${task.status}`,
    `Phase: ${task.phase ?? '—'} (${task.phaseIndex ?? 0}/${task.phaseTotal ?? 0})`,
    `Plan: ${task.planDone ?? 0}/${task.planTotal ?? 0}`,
    `Steps: ${task.stepIndex ?? 0}/${task.stepTotal ?? 0}`,
    `Started: ${task.startedAt ?? '—'}`,
    `Finished: ${task.finishedAt ?? '—'}`,
    '',
    '## Summary',
    result?.summary ?? '',
    '',
    '## Files',
    ...(result?.files ?? []).map(file => `- ${file}`),
    '',
    '## Checks',
    ...(result?.checks ?? []).map(check => `- ${check}`),
    '',
    '## Notes',
    result?.notes ?? '',
    '',
  ].join('\n')
}

/**
 * Write a completed task snapshot + report into a dedicated Git sync repo.
 * Never touches source files or the project's own repository.
 */
export async function syncTaskToGit(ctx, db, task, result, cwd) {
  const config = getGitSyncConfig(db)
  if (!config.enabled || cwd === undefined || cwd === '') return
  const syncRoot = join(cwd, '.aipilot', 'sync')
  mkdirSync(join(syncRoot, 'tasks'), { recursive: true })
  mkdirSync(join(syncRoot, 'reports'), { recursive: true })
  const snapshot = {
    version: 1,
    task: {
      id: task.id,
      title: task.title,
      status: task.status,
      phase: task.phase ?? null,
      phaseIndex: task.phaseIndex ?? 0,
      phaseTotal: task.phaseTotal ?? 0,
      stepIndex: task.stepIndex ?? 0,
      stepTotal: task.stepTotal ?? 0,
      planDone: task.planDone ?? 0,
      planTotal: task.planTotal ?? 0,
      startedAt: task.startedAt ?? null,
      finishedAt: task.finishedAt ?? null,
    },
    result: result === null ? null : {
      summary: result.summary,
      files: result.files,
      checks: result.checks,
      criteria: result.criteria,
      notes: result.notes,
      status: result.status,
    },
    updatedAt: nowIso(),
  }
  await writeFile(join(syncRoot, 'tasks', `${task.id}.json`), `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8')
  await writeFile(join(syncRoot, 'reports', `${task.id}.md`), gitReportText(task, result), 'utf8')
  await writeFile(join(syncRoot, 'meta.json'), `${JSON.stringify({ version: 1, updatedAt: nowIso() }, null, 2)}\n`, 'utf8')
  if (!existsSync(join(syncRoot, '.git'))) {
    await runGit(syncRoot, ['init', '-b', config.branch])
    await runGit(syncRoot, ['config', 'user.name', 'AI Pilot'])
    await runGit(syncRoot, ['config', 'user.email', 'aipilot@local'])
  }
  await runGit(syncRoot, ['add', '-A'])
  if (config.autoCommit) {
    try {
      await runGit(syncRoot, ['commit', '-m', `aipilot: ${task.id} ${task.phase ?? task.status}`])
    } catch (error) {
      if (!/nothing to commit|no changes added/i.test(String(error?.message ?? ''))) throw error
    }
  }
  if (config.remote !== '' && config.autoPush) {
    await ensureGitRemote(syncRoot, config.remote)
    if (await remoteHasBranch(syncRoot, config.branch)) {
      await runGit(syncRoot, ['pull', '--rebase', 'origin', config.branch])
    }
    await runGit(syncRoot, ['push', '-u', 'origin', config.branch])
  }
  setGitSyncState(db, { lastSyncAt: nowIso(), lastError: '' })
  if (ctx?.logger !== undefined) ctx.logger.info('AI Pilot: Git snapshot saved for %s', task.id)
}

function serverUrl(config) {
  const host = config.host.includes(':') && !config.host.startsWith('[')
    ? `[${config.host}]`
    : config.host
  return `http://${host}:${config.port}`
}

function currentLanguage(db) {
  return resolveLanguage(getLanguageSettings(db), '')
}

function localHistoryRows(db, limit = 100) {
  return db.prepare(`
    SELECT id, request_id, device_id, session_id, task_id, kind, mode, language, status, error, summary, detail,
      prompt_id, prompt_revision_id, created_at, updated_at
    FROM request_log ORDER BY updated_at DESC, id DESC LIMIT ?
  `).all(Math.max(1, Math.min(500, limit))).map(row => ({
    source: 'local',
    id: Number(row.id),
    requestId: row.request_id ?? `local-${row.id}`,
    deviceId: row.device_id ?? '',
    sessionId: row.session_id,
    taskId: row.task_id,
    kind: row.kind ?? '',
    mode: row.mode ?? '',
    language: row.language ?? '',
    status: row.status,
    error: row.error,
    summary: row.summary,
    detail: row.detail ?? '',
    promptId: row.prompt_id === null ? null : Number(row.prompt_id),
    promptRevisionId: row.prompt_revision_id === null ? null : Number(row.prompt_revision_id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }))
}

function remoteHistoryRows(db, limit = 100) {
  return db.prepare(`
    SELECT * FROM remote_history ORDER BY created_at DESC, received_at DESC LIMIT ?
  `).all(Math.max(1, Math.min(500, limit))).map(row => ({
    source: 'remote',
    id: null,
    requestId: row.request_id,
    deviceId: row.device_id,
    sessionId: row.session_id,
    taskId: row.task_id,
    kind: row.kind ?? '',
    mode: row.mode ?? '',
    language: row.language ?? '',
    status: row.status,
    error: row.error,
    summary: row.summary,
    promptId: null,
    promptRevisionId: null,
    createdAt: row.created_at,
    updatedAt: row.received_at,
  }))
}

/** Slice one merged history page and report whether older rows remain. */
export function paginateHistory(items, limit = 50, offset = 0) {
  const list = Array.isArray(items) ? items : []
  const size = Math.max(1, Math.min(200, Number(limit) || 50))
  const startIndex = Math.max(0, Math.trunc(Number(offset) || 0))
  const page = list.slice(startIndex, startIndex + size)
  return { items: page, total: list.length, hasMore: startIndex + page.length < list.length }
}

function historyRows(db, limit = 50, offset = 0) {
  const size = Math.max(1, Math.min(200, Number(limit) || 50))
  const startIndex = Math.max(0, Math.trunc(Number(offset) || 0))
  const fetchLimit = Math.min(500, size + startIndex)
  const merged = new Map()
  for (const row of remoteHistoryRows(db, fetchLimit)) merged.set(row.requestId, row)
  for (const row of localHistoryRows(db, fetchLimit)) merged.set(row.requestId, row)
  const sorted = [...merged.values()]
    .sort((left, right) => String(right.updatedAt ?? right.createdAt).localeCompare(String(left.updatedAt ?? left.createdAt)))
  return paginateHistory(sorted, size, startIndex)
}

async function serverFetch(config, path, options = {}) {
  if (!config.enabled || config.host === '') throw new Error('AI Pilot server is not configured')
  const response = await fetch(`${serverUrl(config)}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...(config.token === '' ? {} : { authorization: `Bearer ${config.token}` }),
      ...(options.headers ?? {}),
    },
    signal: AbortSignal.timeout(8000),
  })
  const text = await response.text()
  let body = null
  try { body = text === '' ? null : JSON.parse(text) } catch { body = { error: text } }
  if (!response.ok) {
    const error = new Error(body?.error ?? `server returned ${response.status}`)
    error.status = response.status
    error.body = body
    throw error
  }
  return body
}

function historyItem(row) {
  return {
    requestId: row.request_id ?? `local-${row.id}`,
    deviceId: row.device_id ?? '',
    sessionId: row.session_id,
    taskId: row.task_id,
    kind: row.kind ?? '',
    mode: row.mode ?? '',
    language: row.language ?? '',
    status: row.status,
    error: row.error ?? '',
    summary: row.summary ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function syncServer(db, config = getServerConfig(db)) {
  if (!config.enabled || config.host === '') {
    return { ok: false, error: 'server is disabled' }
  }
  const pending = db.prepare(`
    SELECT * FROM request_log
    WHERE synced_at IS NULL OR synced_at < updated_at
    ORDER BY id LIMIT 200
  `).all()
  if (pending.length > 0) {
    await serverFetch(config, '/v1/history', {
      method: 'POST',
      body: JSON.stringify({ items: pending.map(historyItem) }),
    })
    const stamp = nowIso()
    const mark = db.prepare('UPDATE request_log SET synced_at = ? WHERE id = ?')
    for (const row of pending) mark.run(stamp, row.id)
  }
  const remote = await serverFetch(config, '/v1/history?limit=500')
  const items = Array.isArray(remote?.items) ? remote.items : []
  const insert = db.prepare(`
    INSERT INTO remote_history
      (request_id, device_id, session_id, task_id, kind, mode, language, status, error, summary, created_at, received_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(request_id) DO UPDATE SET
      status = excluded.status, error = excluded.error, summary = excluded.summary,
      language = excluded.language, received_at = excluded.received_at
  `)
  const stamp = nowIso()
  for (const item of items) {
    if (typeof item?.requestId !== 'string') continue
    insert.run(
      item.requestId, String(item.deviceId ?? ''), item.sessionId ?? null, item.taskId ?? null,
      item.kind ?? '', item.mode ?? '', item.language ?? '', item.status ?? '',
      item.error ?? '', item.summary ?? '', item.createdAt ?? null, stamp,
    )
  }
  setSetting(db, 'server', { ...config, lastSyncAt: stamp, lastError: '' })
  return { ok: true, pushed: pending.length, pulled: items.length, syncedAt: stamp }
}

async function testServer(db) {
  const config = getServerConfig(db)
  const health = await serverFetch(config, '/v1/health')
  setSetting(db, 'server', { ...config, lastError: '' })
  return health
}

async function claimServer(db, input) {
  const config = getServerConfig(db)
  if (!config.enabled || config.host === '') return { ok: true, skipped: true }
  const response = await serverFetch(config, '/v1/requests/acquire', {
    method: 'POST',
    body: JSON.stringify({
      requestId: String(input.requestId ?? randomUUID()),
      deviceId: config.deviceId,
      ttlMs: Math.max(10000, Math.min(3600000, Number(input.ttlMs) || 600000)),
      dedupeKey: input.dedupeKey ?? null,
    }),
  })
  return response
}

async function releaseServer(db, requestId) {
  const config = getServerConfig(db)
  if (!config.enabled || config.host === '' || requestId === undefined) return
  try {
    await serverFetch(config, '/v1/requests/release', {
      method: 'POST',
      body: JSON.stringify({ requestId, deviceId: config.deviceId }),
    })
  } catch {
    // release is best effort
  }
}

function runClaimId(sessionId, taskId, mode) {
  return hashText(`aipilot-run:${sessionId}:${taskId}:${mode}`).slice(0, 48)
}

async function claimTask(ctx, db, sessionId, task, mode) {
  const config = getServerConfig(db)
  if (!config.enabled || config.host === '') return true
  const ref = currentInstructionRef(db, mode)
  const requestId = runClaimId(sessionId, task.id, mode)
  try {
    await claimServer(db, {
      requestId,
      dedupeKey: hashText(`${mode}:${task.title}:${ref.promptId ?? ''}:${ref.revisionId ?? ''}`).slice(0, 64),
      ttlMs: 900000,
    })
    return true
  } catch (error) {
    if (error?.status === 409) {
      throw new Error(`Another AI Pilot device is already running this request (${error.body?.deviceId ?? 'unknown device'}).`)
    }
    ctx.logger.warn('AI Pilot: server lease unavailable, continuing locally: %o', error)
    return true
  }
}

function startServerSync(ctx, db) {
  let timer = null
  let running = false
  const tick = () => {
    if (running) return
    const config = getServerConfig(db)
    if (!config.enabled || config.host === '') return
    running = true
    syncServer(db, config).catch((error) => {
      try { setSetting(db, 'server', { ...config, lastError: String(error?.message ?? error).slice(0, 2000) }) } catch { /* ignore */ }
    }).finally(() => { running = false })
  }
  timer = setInterval(tick, 30000)
  if (typeof timer.unref === 'function') timer.unref()
  const initial = setTimeout(tick, 1200)
  if (typeof initial.unref === 'function') initial.unref()
  ctx.effect(() => () => {
    if (timer !== null) clearInterval(timer)
    clearTimeout(initial)
  }, 'aipilot: server sync')
}

function promptRow(row) {
  return {
    id: Number(row.id),
    mode: String(row.mode),
    position: Number(row.position),
    title: String(row.title),
    body: String(row.body),
    enabled: Number(row.enabled) === 1,
    revisionId: row.revision_id === null || row.revision_id === undefined ? null : Number(row.revision_id),
    revision: row.revision_no === undefined || row.revision_no === null ? 1 : Number(row.revision_no),
    revisionStatus: String(row.revision_status ?? 'active'),
    historyCount: Number(row.history_count ?? 1),
  }
}

function listPrompts(db) {
  const rows = db.prepare(`
    SELECT p.*, r.revision_no, r.status AS revision_status, r.id AS revision_id,
      (SELECT COUNT(*) FROM prompt_revisions h WHERE h.prompt_id = p.id) AS history_count
    FROM prompts p
    LEFT JOIN prompt_revisions r ON r.id = p.current_revision_id
    WHERE p.archived = 0
    ORDER BY p.mode, p.position, p.id
  `).all()
  return MODES.map(mode => ({
    id: mode,
    label: MODE_LABEL[mode],
    rows: rows.filter(row => row.mode === mode).map(promptRow),
  }))
}

function getPrompt(db, id, includeArchived = false) {
  const row = db.prepare(`
    SELECT p.*, r.revision_no, r.status AS revision_status, r.id AS revision_id,
      (SELECT COUNT(*) FROM prompt_revisions h WHERE h.prompt_id = p.id) AS history_count
    FROM prompts p
    LEFT JOIN prompt_revisions r ON r.id = p.current_revision_id
    WHERE p.id = ? ${includeArchived ? '' : 'AND p.archived = 0'}
  `).get(id)
  return row === undefined ? undefined : promptRow(row)
}

function nextPromptPosition(db, mode) {
  const row = db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS position FROM prompts WHERE mode = ? AND archived = 0').get(mode)
  return Number(row?.position ?? 0)
}

function addPrompt(db, mode, title, body) {
  if (!isMode(mode)) throw new Error('invalid mode')
  const clean = String(title ?? '').trim().slice(0, 200) || 'Instruction'
  const content = String(body ?? '').trim().slice(0, 50000)
  if (content === '') throw new Error('prompt body is empty')
  const stamp = nowIso()
  const result = db.prepare(
    'INSERT INTO prompts (mode, position, title, body, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)',
  ).run(mode, nextPromptPosition(db, mode), clean, content, stamp, stamp)
  const id = Number(result.lastInsertRowid)
  const revisionId = insertRevision(db, id, clean, content)
  db.prepare('UPDATE prompts SET current_revision_id = ?, content_hash = ? WHERE id = ?')
    .run(revisionId, hashText(content), id)
  return getPrompt(db, id)
}

function updatePrompt(db, id, patch) {
  const current = getPrompt(db, id)
  if (current === undefined) throw new Error('prompt not found')
  const title = patch.title === undefined ? current.title : String(patch.title).trim().slice(0, 200) || current.title
  const body = patch.body === undefined ? current.body : String(patch.body).trim().slice(0, 50000)
  if (body === '') throw new Error('prompt body is empty')
  const enabled = patch.enabled === undefined ? current.enabled : patch.enabled !== false
  const hash = hashText(body)
  const contentChanged = hash !== hashText(current.body) || title !== current.title
  if (!contentChanged) {
    db.prepare('UPDATE prompts SET enabled = ?, updated_at = ? WHERE id = ?').run(enabled ? 1 : 0, nowIso(), id)
    return getPrompt(db, id)
  }
  const retryKey = typeof patch.retryKey === 'string' ? patch.retryKey : ''
  const currentRevision = db.prepare('SELECT * FROM prompt_revisions WHERE id = ?').get(current.revisionId)
  let revisionId
  if (retryKey !== '' && currentRevision !== undefined && currentRevision.status === 'error'
    && currentRevision.retry_key === retryKey) {
    db.prepare(`
      UPDATE prompt_revisions SET title = ?, body = ?, status = 'active', retry_key = NULL WHERE id = ?
    `).run(title, body, currentRevision.id)
    revisionId = Number(currentRevision.id)
  } else {
    revisionId = insertRevision(db, id, title, body)
  }
  db.prepare(`
    UPDATE prompts SET title = ?, body = ?, enabled = ?, current_revision_id = ?, content_hash = ?, updated_at = ? WHERE id = ?
  `).run(title, body, enabled ? 1 : 0, revisionId, hash, nowIso(), id)
  return getPrompt(db, id)
}

function upgradeLayoutPrompt(db, prompts) {
  const source = String(prompts.modes?.layout ?? '').trim()
  if (source === '') return
  const rows = db.prepare("SELECT * FROM prompts WHERE mode = 'layout' AND archived = 0").all()
  for (const row of rows) {
    const body = String(row.body ?? '')
    const legacyDefault = body.includes('A Figma URL or frame may be used through an available Figma/MCP integration')
    const previousIntake = body.includes('## 1. Design intake') && body.includes('Without a token or network')
    if ((legacyDefault || previousIntake)
      && !body.includes('If a Figma MCP/public export is available instead')
      && body.trim() !== source) {
      updatePrompt(db, row.id, { body: source })
    }
  }
}

function normalizePromptPositions(db, mode) {
  const rows = db.prepare('SELECT id FROM prompts WHERE mode = ? AND archived = 0 ORDER BY position, id').all(mode)
  rows.forEach((row, position) => {
    db.prepare('UPDATE prompts SET position = ? WHERE id = ?').run(position, row.id)
  })
}

function removePrompt(db, id) {
  const current = getPrompt(db, id)
  if (current === undefined) throw new Error('prompt not found')
  db.prepare('UPDATE prompts SET archived = 1, enabled = 0, updated_at = ? WHERE id = ?').run(nowIso(), id)
  normalizePromptPositions(db, current.mode)
}

function movePrompt(db, id, direction) {
  const current = getPrompt(db, id)
  if (current === undefined) throw new Error('prompt not found')
  const delta = direction === 'up' ? -1 : 1
  const target = db.prepare(
    'SELECT id, position FROM prompts WHERE mode = ? AND archived = 0 AND position = ?',
  ).get(current.mode, current.position + delta)
  if (target === undefined) return
  db.exec('BEGIN')
  try {
    db.prepare('UPDATE prompts SET position = ? WHERE id = ?').run(target.position, current.id)
    db.prepare('UPDATE prompts SET position = ? WHERE id = ?').run(current.position, target.id)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function modePromptText(db, mode) {
  const rows = db.prepare(
    'SELECT title, body FROM prompts WHERE mode = ? AND archived = 0 AND enabled = 1 ORDER BY position, id',
  ).all(mode)
  if (rows.length === 0) return ''
  return rows.map(row => `## ${row.title}\n${row.body}`).join('\n\n')
}

function promptHistory(db, id) {
  return db.prepare(`
    SELECT id, prompt_id, revision_no, title, body, status, retry_key, created_at
    FROM prompt_revisions WHERE prompt_id = ? ORDER BY revision_no DESC
  `).all(id).map(row => ({
    id: Number(row.id),
    promptId: Number(row.prompt_id),
    revision: Number(row.revision_no),
    title: String(row.title),
    body: String(row.body),
    status: String(row.status),
    retryKey: row.retry_key === null ? null : String(row.retry_key),
    createdAt: String(row.created_at),
  }))
}

function restorePromptRevision(db, id, revisionId) {
  const current = getPrompt(db, id)
  if (current === undefined) throw new Error('prompt not found')
  const revision = db.prepare('SELECT * FROM prompt_revisions WHERE id = ? AND prompt_id = ?').get(revisionId, id)
  if (revision === undefined) throw new Error('revision not found')
  const newRevisionId = insertRevision(db, id, revision.title, revision.body)
  db.prepare(`
    UPDATE prompts SET title = ?, body = ?, current_revision_id = ?, content_hash = ?, updated_at = ? WHERE id = ?
  `).run(revision.title, revision.body, newRevisionId, hashText(revision.body), nowIso(), id)
  return getPrompt(db, id)
}

function markPromptError(db, id, retryKey) {
  const current = getPrompt(db, id)
  if (current === undefined) return
  db.prepare(`
    UPDATE prompt_revisions SET status = 'error', retry_key = ? WHERE id = ?
  `).run(String(retryKey ?? '').slice(0, 200) || null, current.revisionId)
}

function currentInstructionRef(db, mode) {
  const row = db.prepare(`
    SELECT p.id, p.current_revision_id FROM prompts p
    WHERE p.mode = ? AND p.archived = 0 AND p.enabled = 1
    ORDER BY p.position, p.id LIMIT 1
  `).get(mode)
  return row === undefined
    ? { promptId: null, revisionId: null, revision: null }
    : { promptId: Number(row.id), revisionId: Number(row.current_revision_id), revision: null }
}

function workflowRows(db, mode) {
  return db.prepare(`
    SELECT id, mode, position, kind, stage, title, body, prompt_id, enabled
    FROM workflow_steps WHERE mode = ? ORDER BY position, id
  `).all(mode).map(row => ({
    id: Number(row.id),
    mode: String(row.mode),
    position: Number(row.position),
    kind: String(row.kind),
    stage: String(row.stage),
    title: String(row.title),
    body: String(row.body),
    promptId: row.prompt_id === null ? null : Number(row.prompt_id),
    enabled: Number(row.enabled) === 1,
  }))
}

function workflowText(db, mode, stage) {
  const rows = workflowRows(db, mode).filter(row => row.enabled
    && (row.stage === 'any' || row.stage === stage)
    && row.kind !== 'summarize' && row.kind !== 'chunk' && row.kind !== 'handoff'
    && !(row.kind === 'instruction' && row.body.trim() === ''))
  return rows.map(row => `## ${row.title}\n${row.body}`).join('\n\n')
}

function workflowStepByRow(row) {
  return {
    id: Number(row.id),
    mode: String(row.mode),
    position: Number(row.position),
    kind: String(row.kind),
    stage: String(row.stage),
    title: String(row.title),
    body: String(row.body),
    promptId: row.prompt_id === null ? null : Number(row.prompt_id),
    enabled: Number(row.enabled) === 1,
  }
}

function addWorkflowStep(db, input) {
  const mode = String(input.mode ?? '')
  if (!isMode(mode)) throw new Error('invalid mode')
  const kind = WORKFLOW_KINDS.includes(input.kind) ? input.kind : 'instruction'
  const stage = ['any', ...STAGES].includes(input.stage) ? input.stage : 'any'
  const title = String(input.title ?? '').trim().slice(0, 200) || kind
  const body = String(input.body ?? '').slice(0, 50000)
  const promptId = input.promptId === undefined || input.promptId === null ? null : Number(input.promptId)
  const position = Number(db.prepare(
    'SELECT COALESCE(MAX(position), -1) + 1 AS position FROM workflow_steps WHERE mode = ?',
  ).get(mode)?.position ?? 0)
  const stamp = nowIso()
  const result = db.prepare(`
    INSERT INTO workflow_steps (mode, position, kind, stage, title, body, prompt_id, enabled, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(mode, position, kind, stage, title, body, promptId, stamp, stamp)
  return workflowStepByRow(db.prepare('SELECT * FROM workflow_steps WHERE id = ?').get(Number(result.lastInsertRowid)))
}

function updateWorkflowStep(db, id, patch) {
  const current = db.prepare('SELECT * FROM workflow_steps WHERE id = ?').get(id)
  if (current === undefined) throw new Error('workflow step not found')
  const kind = patch.kind === undefined ? current.kind : (WORKFLOW_KINDS.includes(patch.kind) ? patch.kind : current.kind)
  const stage = patch.stage === undefined ? current.stage : (['any', ...STAGES].includes(patch.stage) ? patch.stage : current.stage)
  const title = patch.title === undefined ? current.title : String(patch.title).trim().slice(0, 200) || current.title
  const body = patch.body === undefined ? current.body : String(patch.body).slice(0, 50000)
  const promptId = patch.promptId === undefined
    ? current.prompt_id
    : (patch.promptId === null ? null : Number(patch.promptId))
  const enabled = patch.enabled === undefined ? Number(current.enabled) === 1 : patch.enabled !== false
  db.prepare(`
    UPDATE workflow_steps SET kind = ?, stage = ?, title = ?, body = ?, prompt_id = ?, enabled = ?, updated_at = ? WHERE id = ?
  `).run(kind, stage, title, body, promptId, enabled ? 1 : 0, nowIso(), id)
  return workflowStepByRow(db.prepare('SELECT * FROM workflow_steps WHERE id = ?').get(id))
}

function removeWorkflowStep(db, id) {
  const current = db.prepare('SELECT * FROM workflow_steps WHERE id = ?').get(id)
  if (current === undefined) throw new Error('workflow step not found')
  db.prepare('DELETE FROM workflow_steps WHERE id = ?').run(id)
  const rows = db.prepare('SELECT id FROM workflow_steps WHERE mode = ? ORDER BY position, id').all(current.mode)
  rows.forEach((row, position) => {
    db.prepare('UPDATE workflow_steps SET position = ? WHERE id = ?').run(position, row.id)
  })
}

function moveWorkflowStep(db, id, direction) {
  const current = db.prepare('SELECT * FROM workflow_steps WHERE id = ?').get(id)
  if (current === undefined) throw new Error('workflow step not found')
  const delta = direction === 'up' ? -1 : 1
  const target = db.prepare('SELECT id, position FROM workflow_steps WHERE mode = ? AND position = ?')
    .get(current.mode, Number(current.position) + delta)
  if (target === undefined) return
  db.exec('BEGIN')
  try {
    db.prepare('UPDATE workflow_steps SET position = ? WHERE id = ?').run(target.position, current.id)
    db.prepare('UPDATE workflow_steps SET position = ? WHERE id = ?').run(current.position, target.id)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function projectCwdFor(db, sessionId) {
  const row = db.prepare('SELECT cwd FROM session_projects WHERE session_id = ?').get(String(sessionId))
  return row === undefined ? process.cwd() : String(row.cwd)
}

function tokenStats(db, mode) {
  const rows = mode === undefined
    ? [db.prepare('SELECT COUNT(*) AS count FROM prompts WHERE archived = 0').get()]
    : db.prepare('SELECT COUNT(*) AS count FROM prompts WHERE mode = ? AND archived = 0').all(mode)
  const revisions = db.prepare('SELECT COUNT(*) AS count FROM prompt_revisions').get()
  const settings = getMemorySettings(db)
  return {
    promptCount: Number(rows[0]?.count ?? 0),
    revisions: Number(revisions?.count ?? 0),
    maxPromptTokens: settings.maxPromptTokens,
    maxChars: settings.maxChars,
  }
}

function parseDesignValue(value) {
  if (typeof value !== 'string' || value.trim() === '') return null
  try {
    const parsed = JSON.parse(value)
    if (!isRecord(parsed)) return null
    return {
      source: ['figma', 'image', 'description'].includes(parsed.source) ? parsed.source : 'description',
      spec: String(parsed.spec ?? ''),
      figmaUrl: String(parsed.figmaUrl ?? ''),
      imagePath: String(parsed.imagePath ?? ''),
      viewport: String(parsed.viewport ?? ''),
      resolved: isRecord(parsed.resolved) ? parsed.resolved : null,
      savedAt: String(parsed.savedAt ?? ''),
    }
  } catch {
    return null
  }
}

function designValue(design) {
  if (design === undefined || design === null) return ''
  if (typeof design === 'string') return design.slice(0, 500000)
  return JSON.stringify(design).slice(0, 500000)
}

function designPromptText(design) {
  if (design === null) return ''
  return [
    `Design source: ${design.source}`,
    design.figmaUrl === '' ? '' : `Figma: ${design.figmaUrl}`,
    design.imagePath === '' ? '' : `Reference image: ${design.imagePath}`,
    design.resolved?.framePng === undefined ? '' : `Resolved Figma frame: ${design.resolved.framePng}`,
    design.resolved?.nodeJson === undefined ? '' : `Figma node metadata: ${design.resolved.nodeJson}`,
    design.viewport === '' ? '' : `Target viewport: ${design.viewport}`,
    design.spec.trim() === '' ? '' : `Design spec:\n${design.spec.trim()}`,
  ].filter(Boolean).join('\n')
}

function getTaskMemory(db, sessionId, taskId) {
  const row = db.prepare('SELECT plan, memory, design, updated_at FROM memories WHERE session_id = ? AND task_id = ?')
    .get(String(sessionId), String(taskId))
  const memory = getMemorySettings(db)
  const plan = row?.plan ?? ''
  const notes = row?.memory ?? ''
  const design = parseDesignValue(row?.design)
  const designText = designPromptText(design)
  const combined = [designText, plan, notes].filter(Boolean).join('\n\n')
  let compressed = combined
  if (memory.enabled) {
    const cacheKey = `${sessionId}:${taskId}:${row?.updated_at ?? ''}:${memory.maxChars}`
    const cached = compressionCache.get(cacheKey)
    if (cached !== undefined) {
      compressed = cached
    } else {
      compressed = compressText(combined, memory.maxChars)
      compressionCache.set(cacheKey, compressed)
      if (compressionCache.size > 200) {
        const oldest = compressionCache.keys().next().value
        if (oldest !== undefined) compressionCache.delete(oldest)
      }
    }
  }
  return {
    plan,
    memory: notes,
    design,
    compressed,
    updatedAt: row?.updated_at ?? null,
    stats: {
      planChars: plan.length,
      memoryChars: notes.length,
      designChars: designText.length,
      compressedChars: compressed.length,
    },
  }
}

function saveTaskMemory(db, sessionId, taskId, patch) {
  const current = db.prepare('SELECT plan, memory, design FROM memories WHERE session_id = ? AND task_id = ?')
    .get(String(sessionId), String(taskId))
  const plan = patch.plan === undefined ? (current?.plan ?? '') : String(patch.plan).slice(0, 500000)
  const memory = patch.memory === undefined ? (current?.memory ?? '') : String(patch.memory).slice(0, 500000)
  const design = patch.design === undefined ? (current?.design ?? '') : designValue(patch.design)
  db.prepare(`
    INSERT INTO memories (session_id, task_id, plan, memory, design, updated_at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(session_id, task_id) DO UPDATE SET plan = excluded.plan, memory = excluded.memory, design = excluded.design, updated_at = excluded.updated_at
  `).run(String(sessionId), String(taskId), plan, memory, design, nowIso())
  compressionCache.clear()
}

function compressText(text, maxChars) {
  const source = String(text ?? '').trim()
  if (source === '') return ''
  const limit = Math.max(300, Math.min(50000, Number(maxChars) || 4000))
  if (source.length <= limit) return source
  const lines = source.split(/\r?\n/)
  const selected = []
  const seen = new Set()
  const add = (line) => {
    const value = line.trimEnd()
    if (value === '' || seen.has(value)) return
    seen.add(value)
    selected.push(value)
  }
  lines.slice(0, 40).forEach(add)
  const priority = lines.filter(line => /^\s*(#{1,6}\s|[-*]\s|\d+[.)]\s)/.test(line))
  priority.forEach(add)
  lines.slice(-12).forEach(add)
  let output = selected.join('\n')
  if (output.length > limit) {
    output = `${output.slice(0, Math.floor(limit * 0.75)).trimEnd()}\n…\n${output.slice(-Math.floor(limit * 0.2)).trimStart()}`
  }
  if (output.length > limit) output = output.slice(0, limit)
  return `${output}\n\n[compressed: ${source.length} → ${output.length} chars; full text is stored in the AI Pilot database]`
}

function resultRow(row) {
  if (row === undefined) return null
  return {
    id: Number(row.id),
    summary: String(row.summary ?? ''),
    files: parseList(row.files),
    checks: parseList(row.checks),
    criteria: parseList(row.criteria),
    notes: String(row.notes ?? ''),
    status: row.status === 'passed' ? 'passed' : 'failed',
    errors: parseList(row.errors),
    attemptKey: row.attempt_key === null ? null : String(row.attempt_key),
    promptId: row.prompt_id === null ? null : Number(row.prompt_id),
    promptRevisionId: row.prompt_revision_id === null ? null : Number(row.prompt_revision_id),
    createdAt: String(row.created_at ?? ''),
  }
}

function parseList(value) {
  try {
    const parsed = JSON.parse(String(value ?? '[]'))
    return Array.isArray(parsed) ? parsed.map(item => String(item)) : []
  } catch {
    return []
  }
}

function getTaskResult(db, sessionId, taskId) {
  return resultRow(db.prepare(
    'SELECT * FROM results WHERE session_id = ? AND task_id = ? ORDER BY id DESC LIMIT 1',
  ).get(String(sessionId), String(taskId)))
}

export function saveTaskArtifact(db, sessionId, taskId, kind, body, status = 'saved') {
  const normalized = ['planner', 'team', 'acceptance', 'execution', 'review', 'report'].includes(kind) ? kind : 'planner'
  const stamp = nowIso()
  db.prepare(`
    INSERT INTO task_artifacts (session_id, task_id, kind, body, status, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(session_id, task_id, kind) DO UPDATE SET body=excluded.body, status=excluded.status, updated_at=excluded.updated_at
  `).run(String(sessionId), String(taskId), normalized, String(body).slice(0, 500000), String(status).slice(0, 100), stamp)
  return { kind: normalized, body: String(body), status: String(status), updatedAt: stamp }
}

function listTaskArtifacts(db, sessionId, taskId) {
  return db.prepare('SELECT kind, body, status, updated_at FROM task_artifacts WHERE session_id = ? AND task_id = ? ORDER BY kind')
    .all(String(sessionId), String(taskId))
    .map(row => ({ kind: row.kind, body: row.body, status: row.status, updatedAt: row.updated_at }))
}

export function saveTaskReport(db, sessionId, taskId, input) {
  const full = String(input.full ?? '').slice(0, 500000)
  const compressed = String(input.compressed ?? '').slice(0, 50000)
  const files = Array.isArray(input.files) ? input.files.map(String).slice(0, 200) : []
  const stamp = nowIso()
  db.prepare(`
    INSERT INTO task_reports (session_id, task_id, full_report, compressed_report, files, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(session_id, task_id) DO UPDATE SET full_report=excluded.full_report, compressed_report=excluded.compressed_report, files=excluded.files, created_at=excluded.created_at
  `).run(String(sessionId), String(taskId), full, compressed, JSON.stringify(files), stamp)
  return { fullReport: full, compressedReport: compressed, files, createdAt: stamp }
}

export function getTaskReport(db, sessionId, taskId) {
  const row = db.prepare('SELECT * FROM task_reports WHERE session_id = ? AND task_id = ?')
    .get(String(sessionId), String(taskId))
  if (row === undefined) return null
  return {
    fullReport: String(row.full_report ?? ''),
    compressedReport: String(row.compressed_report ?? ''),
    files: parseList(row.files),
    createdAt: row.created_at,
  }
}

function documentPreview(value, max = 180) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim()
  return text.length <= max ? text : text.slice(0, max - 1) + '…'
}

/**
 * Metadata for every readable artifact of one task. Full texts are loaded by
 * the viewer that opens from a row; the turn tail only needs sizes and a short
 * preview, so this stays one cheap read for the whole materials card.
 */
export function taskDocuments(db, sessionId, taskId) {
  const memory = getTaskMemory(db, sessionId, taskId)
  const report = getTaskReport(db, sessionId, taskId)
  const result = getTaskResult(db, sessionId, taskId)
  const design = memory.design !== null && typeof memory.design === 'object' ? memory.design : null
  const designChars = Number(memory.stats?.designChars) || 0
  return {
    updatedAt: memory.updatedAt,
    plan: {
      chars: String(memory.plan ?? '').length,
      preview: documentPreview(memory.plan),
    },
    report: report === null
      ? { chars: 0, files: 0, preview: '' }
      : {
          chars: String(report.fullReport ?? '').length,
          files: Array.isArray(report.files) ? report.files.length : 0,
          preview: documentPreview(report.compressedReport || report.fullReport),
        },
    result: result === null
      ? { present: false, summaryChars: 0, files: 0, checks: 0, notesChars: 0, preview: '' }
      : {
          present: true,
          status: result.status,
          summaryChars: String(result.summary ?? '').length,
          files: Array.isArray(result.files) ? result.files.length : 0,
          checks: Array.isArray(result.checks) ? result.checks.length : 0,
          notesChars: String(result.notes ?? '').length,
          preview: documentPreview(result.summary),
        },
    memory: {
      chars: String(memory.memory ?? '').length,
      preview: documentPreview(memory.memory),
    },
    design: {
      chars: designChars,
      source: design?.source === undefined ? '' : String(design.source),
      viewport: design?.viewport === undefined ? '' : String(design.viewport),
      preview: documentPreview(design?.spec),
    },
  }
}

const SUMMARY_KINDS = ['plans', 'reports', 'questions']
const SUMMARY_MAX_BYTES = 1_000_000
const SUMMARY_MAX_FILES = 400

function safeTaskFilePart(value) {
  return String(value).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120)
}

export async function writeTaskReportFile(cwd, taskId, fullReport) {
  if (cwd === undefined || cwd === '') return null
  const dir = join(cwd, '.aipilot', 'reports')
  mkdirSync(dir, { recursive: true })
  const path = join(dir, `${safeTaskFilePart(taskId)}.md`)
  await writeFile(path, `${fullReport}\n`, 'utf8')
  return relative(cwd, path).replace(/\\/g, '/')
}

export async function writeTaskPlanFile(cwd, taskId, plan) {
  if (cwd === undefined || cwd === '' || String(plan ?? '').trim() === '') return null
  const dir = join(cwd, '.aipilot', 'plans')
  mkdirSync(dir, { recursive: true })
  const path = join(dir, `${safeTaskFilePart(taskId)}.md`)
  await writeFile(path, `${String(plan).trimEnd()}\n`, 'utf8')
  return relative(cwd, path).replace(/\\/g, '/')
}

export async function writeTaskQuestionFile(cwd, taskId, kind, index, markdown) {
  if (cwd === undefined || cwd === '' || String(markdown ?? '').trim() === '') return null
  const dir = join(cwd, '.aipilot', 'questions')
  mkdirSync(dir, { recursive: true })
  const suffix = kind === 'plan' ? 'plan' : `step-${Math.max(0, Number(index) || 0)}`
  const path = join(dir, `${safeTaskFilePart(taskId)}-${safeTaskFilePart(suffix)}.md`)
  await writeFile(path, `${String(markdown).trimEnd()}\n`, 'utf8')
  return relative(cwd, path).replace(/\\/g, '/')
}

/** Full report markdown generated after a passing final result. */
export function taskReportMarkdown(task, result, plan) {
  const lines = [
    `# ${task?.title ?? 'AI Pilot task'}`,
    '',
    `- Задача: ${task?.id ?? '—'}`,
    `- Режим: ${task?.mode ?? '—'}`,
    `- Статус: ${task?.status ?? '—'}`,
    `- Начато: ${task?.startedAt ?? '—'}`,
    `- Завершено: ${task?.finishedAt ?? '—'}`,
    '',
    '## Итог',
    result?.summary ?? '',
    '',
  ]
  const planText = String(plan ?? '').trim()
  if (planText !== '') lines.push('## План', planText, '')
  const files = Array.isArray(result?.files) ? result.files : []
  if (files.length > 0) lines.push('## Изменённые файлы', ...files.map(file => `- ${file}`), '')
  const checks = Array.isArray(result?.checks) ? result.checks : []
  if (checks.length > 0) lines.push('## Проверки', ...checks.map(check => `- ${check}`), '')
  const criteria = Array.isArray(result?.criteria) ? result.criteria : []
  if (criteria.length > 0) lines.push('## Критерии', ...criteria.map(item => `- ${item}`), '')
  if (String(result?.notes ?? '').trim() !== '') lines.push('## Заметки', String(result.notes).trim(), '')
  return lines.join('\n')
}

/** Markdown of one interactive gate card, saved for the reports/questions viewer. */
export function taskQuestionMarkdown(input) {
  const questions = Array.isArray(input?.questions) ? input.questions.filter(Boolean) : []
  const criteria = Array.isArray(input?.criteria) ? input.criteria.filter(Boolean) : []
  const detail = String(input?.detail ?? '').trim()
  const feedback = String(input?.feedback ?? '').trim()
  return [
    `# ${input?.kind === 'plan' ? 'Вопросы к плану' : 'Вопросы к шагу'} ${input?.index ? `№${input.index}` : ''}`.trim(),
    '',
    `- Задача: ${input?.taskId ?? '—'}`,
    `- Решение: ${input?.gate ?? '—'}`,
    `- Время: ${nowIso()}`,
    '',
    ...(input?.title ? [`## ${input.title}`, ''] : []),
    ...(detail !== '' ? [detail, ''] : []),
    ...(questions.length > 0 ? ['## Вопросы пользователю', ...questions.map(question => `- ${question}`), ''] : []),
    ...(criteria.length > 0 ? ['## Критерии шага', ...criteria.map(item => `- ${item}`), ''] : []),
    ...(feedback !== '' ? ['## Ответ пользователя', feedback, ''] : []),
  ].join('\n')
}

/**
 * Parse a Figma design/frame URL. The node id is required to resolve one frame.
 * @param {string} value
 */
export function parseFigmaUrl(value) {
  let url
  try {
    url = new URL(String(value ?? '').trim())
  } catch {
    return { ok: false, error: 'invalid Figma URL' }
  }
  if (url.protocol !== 'https:' || !/(^|\.)figma\.com$/i.test(url.hostname)) {
    return { ok: false, error: 'Figma URL must use https://www.figma.com' }
  }
  const parts = url.pathname.split('/').filter(Boolean)
  if (!['file', 'design', 'proto'].includes(parts[0]) || parts[1] === undefined) {
    return { ok: false, error: 'Figma URL must contain /file/<key> or /design/<key>' }
  }
  const rawNode = url.searchParams.get('node-id') ?? url.searchParams.get('node_id') ?? ''
  if (rawNode === '') return { ok: false, error: 'Figma URL must contain node-id for one frame' }
  return {
    ok: true,
    fileKey: parts[1],
    nodeId: rawNode.replace('-', ':'),
    rawNode,
  }
}

async function fetchFigmaJson(url, token) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)
  try {
    const response = await fetch(url, {
      headers: { 'X-Figma-Token': token },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`Figma API responded ${response.status}`)
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}

export async function resolveFigmaDesign(cwd, taskId, figmaUrl) {
  const parsed = parseFigmaUrl(figmaUrl)
  if (!parsed.ok) throw new Error(parsed.error)
  const token = String(process.env.FIGMA_TOKEN ?? '').trim()
  if (token === '') {
    throw new Error('FIGMA_TOKEN is not set; export the Figma frame as PNG/SVG or configure a token')
  }
  const key = parsed.fileKey
  const node = parsed.nodeId
  const dir = join(cwd, '.aipilot', 'design', String(taskId).replace(/[^a-zA-Z0-9_-]/g, '_'))
  mkdirSync(dir, { recursive: true })
  const nodeData = await fetchFigmaJson(
    `https://api.figma.com/v1/files/${encodeURIComponent(key)}/nodes?ids=${encodeURIComponent(node)}`,
    token,
  )
  const imageData = await fetchFigmaJson(
    `https://api.figma.com/v1/images/${encodeURIComponent(key)}?ids=${encodeURIComponent(node)}&format=png&scale=2`,
    token,
  )
  const imageUrl = imageData?.images?.[node]
  if (typeof imageUrl !== 'string' || imageUrl === '') {
    throw new Error('Figma did not return a rendered frame image')
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30000)
  let buffer
  try {
    const response = await fetch(imageUrl, { signal: controller.signal })
    if (!response.ok) throw new Error(`Figma image responded ${response.status}`)
    buffer = Buffer.from(await response.arrayBuffer())
  } finally {
    clearTimeout(timer)
  }
  if (buffer.length === 0 || buffer.length > 20_000_000) {
    throw new Error('Figma frame image is empty or larger than 20 MB')
  }
  const nodePath = join(dir, 'figma-node.json')
  const imagePath = join(dir, 'figma-frame.png')
  await writeFile(nodePath, `${JSON.stringify(nodeData, null, 2)}\n`, 'utf8')
  await writeFile(imagePath, buffer)
  return {
    figmaKey: key,
    figmaNodeId: node,
    nodeJson: relative(cwd, nodePath).replace(/\\/g, '/'),
    framePng: relative(cwd, imagePath).replace(/\\/g, '/'),
    bytes: buffer.length,
  }
}

export function layoutPlanErrors(text, design) {
  const errors = []
  const plan = String(text ?? '')
  if (design === null || design.spec.trim() === '') {
    errors.push('Design spec is missing; save it with the `aipilot` action "design" before planning.')
  }
  if (plan.trim().length < 120) errors.push('Layout plan is too short to be actionable.')
  const lower = plan.toLowerCase()
  const checks = [
    [/(source|источник|figma|скриншот|screenshot|бриф|brief)/i, 'source/input inventory'],
    [/(spec|спецификац|token|токен|component|компонент|typography|типографик)/i, 'design spec/tokens/components'],
    [/(responsive|адаптив|breakpoint|viewport|мобил|mobile)/i, 'responsive/viewports'],
    [/(verif|провер|screenshot|скриншот|visual|визуал|preview|предпросмотр|browser|браузер)/i, 'visual verification'],
  ]
  for (const [pattern, label] of checks) {
    if (!pattern.test(lower)) errors.push(`Layout plan must include ${label}.`)
  }
  return errors
}

function layoutResultErrors(result) {
  const errors = []
  const uiFile = /\.(html?|css|scss|sass|less|tsx?|jsx?|vue|svelte|astro|svg|json)$/i
  if (!result.files.some(file => uiFile.test(file))) {
    errors.push('Layout result must report at least one UI file (HTML/CSS/TSX/JSX/Vue/Svelte/etc.).')
  }
  const visual = /(screenshot|скриншот|visual|визуал|preview|предпросмотр|viewport|browser|браузер|playwright|puppeteer|visual verification unavailable|визуальная проверка недоступна)/i
  if (!result.checks.some(check => visual.test(check))) {
    errors.push('Layout result must report a visual check or an explicit "visual verification unavailable" limitation.')
  }
  return errors
}

export function validateResult(result, final, mode = '') {
  const errors = []
  if (String(result.summary ?? '').trim() === '') errors.push('Summary is empty.')
  if (final.requireFiles && result.files.length === 0) errors.push('At least one changed file is required.')
  if (final.requireChecks && result.checks.length === 0) errors.push('At least one verification check is required.')
  for (const criterion of final.criteria) {
    const needle = criterion.trim().toLowerCase()
    const met = result.criteria.some(item => {
      const value = item.trim().toLowerCase()
      return value === needle || value.includes(needle) || needle.includes(value)
    })
    if (!met) errors.push(`Criterion not met: ${criterion}`)
  }
  if (mode === 'layout') {
    for (const error of layoutResultErrors(result)) errors.push(error)
  }
  return { status: errors.length === 0 ? 'passed' : 'failed', errors }
}

function saveTaskResult(db, sessionId, taskId, input) {
  const files = Array.isArray(input.files) ? input.files.map(String).filter(Boolean).slice(0, 200) : []
  const checks = Array.isArray(input.checks) ? input.checks.map(String).filter(Boolean).slice(0, 200) : []
  const criteria = Array.isArray(input.criteria) ? input.criteria.map(String).filter(Boolean).slice(0, 100) : []
  const summary = String(input.summary ?? '').trim().slice(0, 50000)
  const notes = String(input.notes ?? '').slice(0, 50000)
  const final = getFinalResult(db)
  const mode = isMode(input.mode) ? input.mode : ''
  const manual = input.manual === true
  const validation = manual
    ? { status: 'passed', errors: [] }
    : final.enabled
      ? validateResult({ summary, files, checks, criteria }, final, mode)
      : { status: 'passed', errors: [] }
  if (mode === 'layout' && !final.enabled && !manual) {
    const layoutErrors = layoutResultErrors({ summary, files, checks, criteria })
    if (layoutErrors.length > 0) {
      validation.status = 'failed'
      validation.errors.push(...layoutErrors)
    }
  }
  const attemptKey = String(input.attemptKey ?? `task:${taskId}`).slice(0, 200)
  const promptId = input.promptId === undefined ? null : input.promptId
  const promptRevisionId = input.promptRevisionId === undefined ? null : input.promptRevisionId
  const existing = db.prepare(`
    SELECT id, status FROM results WHERE session_id = ? AND task_id = ? AND attempt_key = ? ORDER BY id DESC LIMIT 1
  `).get(String(sessionId), String(taskId), attemptKey)
  const stamp = nowIso()
  if (existing !== undefined && existing.status === 'failed') {
    db.prepare(`
      UPDATE results SET summary = ?, files = ?, checks = ?, criteria = ?, notes = ?, status = ?, errors = ?,
        prompt_id = ?, prompt_revision_id = ?, created_at = ? WHERE id = ?
    `).run(
      summary, JSON.stringify(files), JSON.stringify(checks), JSON.stringify(criteria), notes,
      validation.status, JSON.stringify(validation.errors), promptId, promptRevisionId, stamp,
      Number(existing.id),
    )
  } else {
    db.prepare(`
      INSERT INTO results
        (session_id, task_id, summary, files, checks, criteria, notes, status, errors, created_at,
         attempt_key, prompt_id, prompt_revision_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(sessionId), String(taskId), summary,
      JSON.stringify(files), JSON.stringify(checks), JSON.stringify(criteria), notes,
      validation.status, JSON.stringify(validation.errors), stamp,
      attemptKey, promptId, promptRevisionId,
    )
  }
  return getTaskResult(db, sessionId, taskId)
}

function saveManualResult(db, sessionId, task, mode) {
  const final = getFinalResult(db)
  return saveTaskResult(db, sessionId, task.id, {
    summary: `Задача «${task.title}» отмечена выполненной вручную через AI Pilot.`,
    files: [],
    checks: ['Ручное завершение из AI Pilot UI/command.'],
    criteria: final.enabled ? final.criteria : [],
    notes: 'Manual completion by the user. No agent final result was saved.',
    attemptKey: `manual:${task.id}`,
    mode,
    manual: true,
  })
}

function recordRequest(db, input) {
  const requestHash = input.requestHash ?? hashText([
    input.sessionId, input.taskId, input.kind, input.promptRevisionId ?? '', input.stage ?? '',
  ].join(':'))
  const stamp = nowIso()
  const config = getServerConfig(db)
  const requestId = String(input.requestId ?? randomUUID())
  const language = input.language ?? currentLanguage(db)
  db.prepare(`
    INSERT INTO request_log
      (session_id, task_id, request_hash, prompt_id, prompt_revision_id, status, error, summary, detail,
       created_at, updated_at, device_id, request_id, kind, mode, language)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(session_id, task_id, request_hash) DO UPDATE SET
      status = excluded.status,
      error = excluded.error,
      summary = excluded.summary,
      detail = excluded.detail,
      prompt_id = excluded.prompt_id,
      prompt_revision_id = excluded.prompt_revision_id,
      updated_at = excluded.updated_at,
      device_id = COALESCE(request_log.device_id, excluded.device_id),
      request_id = COALESCE(request_log.request_id, excluded.request_id),
      kind = excluded.kind,
      mode = excluded.mode,
      language = excluded.language
  `).run(
    String(input.sessionId), String(input.taskId), requestHash,
    input.promptId ?? null, input.promptRevisionId ?? null,
    String(input.status ?? 'pending'), String(input.error ?? '').slice(0, 4000),
    String(input.summary ?? '').slice(0, 4000), String(input.detail ?? '').slice(0, 20000), stamp, stamp,
    config.deviceId, requestId, String(input.kind ?? ''), String(input.mode ?? ''), String(language),
  )
  return requestHash
}

function recordTaskRef(db, sessionId, taskId, kind, status, detail = '') {
  const state = detail.state
  const mode = state?.mode
  const ref = mode === undefined ? { promptId: null, revisionId: null } : currentInstructionRef(db, mode)
  return recordRequest(db, {
    sessionId,
    taskId,
    kind,
    stage: detail.stage ?? '',
    promptId: ref.promptId,
    promptRevisionId: ref.revisionId,
    status,
    mode,
    language: detail.language,
    error: status === 'failed' ? detail.error ?? '' : '',
    summary: detail.summary ?? '',
    detail: detail.detail ?? '',
  })
}

function isStatus(value) {
  return typeof value === 'string' && STATUSES.includes(value)
}

function isStage(value) {
  return typeof value === 'string' && STAGES.includes(value)
}

function normalizeMode(value) {
  if (typeof value !== 'string') return undefined
  const mode = value.trim().toLowerCase()
  if (mode === 'arch' || mode === 'architecture') return 'architecture'
  if (mode === 'plan' || mode === 'planning') return 'plan'
  if (mode === 'review' || mode === 'ревью') return 'review'
  if (mode === 'layout' || mode === 'верстка' || mode === 'figma' || mode === 'design') return 'layout'
  if (mode === 'agent' || mode === 'агент') return 'agent'
  if (mode === 'project' || mode === 'проект' || mode === 'long' || mode === 'long-task') return 'project'
  return undefined
}

function normalizeStatus(value) {
  if (typeof value !== 'string') return undefined
  const status = value.trim().toLowerCase()
  if (status === 'queued' || status === 'todo' || status === 'new') return 'queued'
  if (status === 'active' || status === 'in_progress' || status === 'doing') return 'active'
  if (status === 'blocked' || status === 'waiting') return 'blocked'
  if (status === 'done' || status === 'completed' || status === 'complete') return 'done'
  return undefined
}

function emptyState() {
  return {
    version: 8,
    active: false,
    mode: 'agent',
    tasks: [],
    activeTaskId: null,
    nextId: 1,
    pendingCommands: {},
    pendingTools: {},
    autoApprove: false,
    autoAll: false,
  }
}

function newTask(input) {
  return {
    id: input.id,
    title: input.title,
    status: input.status,
    mode: input.mode ?? 'agent',
    stage: 'planning',
    phase: 'intake',
    phaseIndex: input.status === 'active' ? 1 : 0,
    phaseTotal: PHASES.length,
    phaseReached: null,
    phaseReachedName: null,
    stepIndex: 0,
    stepTotal: 0,
    planDone: 0,
    planTotal: 0,
    planConfirmedAt: null,
    confirmedStep: 0,
    runbook: null,
    depth: null,
    blueprint: null,
    gateIndex: 0,
    gateTitle: '',
    gateState: '',
    gateAt: null,
    startedAt: input.startedAt ?? null,
    finishedAt: null,
    lastTurn: null,
    runState: 'idle',
    lastError: '',
    tokensInput: 0,
    tokensOutput: 0,
    tokensTotal: 0,
    tokensCacheRead: 0,
    tokensCacheWrite: 0,
    tokensReasoning: 0,
  }
}

function addTokenUsage(task, usage) {
  if (!isRecord(usage)) return task
  const input = Number(usage.inputTokens) || 0
  const output = Number(usage.outputTokens) || 0
  const total = Number.isFinite(Number(usage.totalTokens))
    ? Number(usage.totalTokens)
    : input + output
  return {
    ...task,
    tokensInput: (Number(task.tokensInput) || 0) + input,
    tokensOutput: (Number(task.tokensOutput) || 0) + output,
    tokensTotal: (Number(task.tokensTotal) || 0) + total,
    tokensCacheRead: (Number(task.tokensCacheRead) || 0) + (Number(usage.cacheReadTokens) || 0),
    tokensCacheWrite: (Number(task.tokensCacheWrite) || 0) + (Number(usage.cacheWriteTokens) || 0),
    tokensReasoning: (Number(task.tokensReasoning) || 0) + (Number(usage.reasoningTokens) || 0),
  }
}

function turnEndPatch(reason) {
  const kind = reason?.kind
  if (kind === 'completed' || kind === 'forked') return { runState: 'idle', lastError: '' }
  if (kind === 'max-tokens') return { runState: 'error', lastError: 'Достигнут лимит токенов' }
  if (kind === 'blocked') return { runState: 'error', lastError: 'Задача заблокирована' }
  if (kind === 'interrupted') return { runState: 'stopped', lastError: 'Выполнение прервано' }
  if (kind === 'aborted') {
    const cause = reason.reason
    if (cause?.kind === 'user') return { runState: 'stopped', lastError: 'Пользователь остановил выполнение' }
    if (cause?.kind === 'parent') return { runState: 'stopped', lastError: 'Остановлено родительским агентом' }
    if (cause?.kind === 'hook') {
      return { runState: 'stopped', lastError: String(cause.reason ?? 'Остановлено') }
    }
    return { runState: 'stopped', lastError: 'Остановлено' }
  }
  if (kind === 'error') {
    const failure = reason.error
    return { runState: 'error', lastError: String(failure?.message ?? failure?.code ?? 'Ошибка выполнения') }
  }
  return { runState: 'idle', lastError: '' }
}

/** Trimmed, bounded string list from a tool argument. */
function toolStringList(value, limit = 20, maxLength = 500) {
  if (!Array.isArray(value)) return []
  return value
    .filter(item => typeof item === 'string' && item.trim() !== '')
    .slice(0, limit)
    .map(item => item.trim().slice(0, maxLength))
}

/**
 * Parse the text after `/aipilot`.
 * @param {unknown} rawInput
 * @returns {{ok: true, action: object} | {ok: false, error: string}}
 */
const COMMAND_ALIASES = {
  off: 'off',
  disable: 'off',
  stop: 'off',
  auto: 'auto',
  'auto-approve': 'auto',
  approve: 'auto',
  force: 'force',
  'auto-all': 'force',
  autoall: 'force',
  everything: 'force',
  '!': 'force',
  mode: 'mode',
  'set-mode': 'mode',
  activate: 'mode',
  translate: 'translate',
  translation: 'translate',
  add: 'add',
  task: 'add',
  new: 'add',
  start: 'start',
  run: 'start',
  status: 'status',
  update: 'status',
  'set-status': 'status',
  remove: 'remove',
  delete: 'remove',
  rm: 'remove',
  execute: 'execute',
  'approve-plan': 'execute',
  go: 'execute',
  revise: 'revise',
  replan: 'revise',
  rework: 'revise',
  clear: 'clear',
  'clear-done': 'clear',
  reset: 'reset',
  depth: 'depth',
  scale: 'depth',
  list: 'list',
  state: 'list',
}

const COMMAND_TASK_ID = /^[A-Za-z0-9_-]+$/
const COMMAND_MODES = MODES.filter(mode => mode !== 'translation')

function commandError(error) {
  return { ok: false, error }
}

function noCommandArgs(args, name) {
  return args.length === 0 ? undefined : commandError(name + ' takes no arguments')
}

function commandOnOff(args, name) {
  if (args.length !== 1) return commandError(name + ' needs "on" or "off"')
  const arg = args[0].toLowerCase()
  if (arg === 'on' || arg === 'enable' || arg === 'true' || arg === '1') return { value: true }
  if (arg === 'off' || arg === 'disable' || arg === 'false' || arg === '0') return { value: false }
  return commandError(name + ' needs "on" or "off"')
}

function commandTaskId(args, name) {
  if (args.length !== 1) return commandError(name + ' needs exactly one task id')
  if (!COMMAND_TASK_ID.test(args[0])) return commandError('invalid task id')
  return { id: args[0] }
}

/**
 * Parse the text after `/aipilot`.
 * @param {unknown} rawInput
 * @returns {{ok: true, action: object} | {ok: false, error: string}}
 */
export function parseCommand(rawInput) {
  const text = String(rawInput ?? '').trim()
  if (text === '') {
    return { ok: true, action: { kind: 'list' } }
  }
  const [verbRaw, ...args] = text.split(/\s+/)
  const verb = COMMAND_ALIASES[verbRaw.toLowerCase()] ?? verbRaw.toLowerCase()
  const tail = args.join(' ').trim()

  if (verb === 'off') {
    return noCommandArgs(args, 'off') ?? { ok: true, action: { kind: 'off' } }
  }
  if (verb === 'auto' || verb === 'force') {
    const parsed = commandOnOff(args, verb)
    if (parsed.ok === false) return parsed
    return { ok: true, action: { kind: verb, enabled: parsed.value } }
  }
  if (verb === 'mode') {
    if (args.length !== 1) return commandError('mode needs exactly one mode name or off')
    const raw = args[0].toLowerCase()
    if (['off', 'none', 'no', 'без', 'нет'].includes(raw)) {
      return { ok: true, action: { kind: 'mode', mode: null } }
    }
    const mode = normalizeMode(raw)
    if (mode === undefined) return commandError(`mode must be one of ${COMMAND_MODES.join(', ')} or off`)
    return { ok: true, action: { kind: 'mode', mode } }
  }
  if (verb === 'translate') {
    const recraft = /(?:^|\s)--recraft(?:\s|$)/i.test(text)
    const label = tail.replace(/(?:^|\s)--recraft(?:\s|$)/i, ' ').replace(/\s+/g, ' ').trim().slice(0, 150)
    if (label === '') return commandError('translate needs a target language')
    if (/^(ru|russian|русский|рус)$/i.test(label)) {
      return commandError('Russian is the source language; recrafting Russian is forbidden')
    }
    return { ok: true, action: { kind: 'translate', label, recraft } }
  }
  if (verb === 'add') {
    const title = cleanTitle(tail)
    if (title === '') return commandError('task title is empty')
    return { ok: true, action: { kind: 'add', title } }
  }
  if (verb === 'start') {
    if (args.length > 1) return commandError('start accepts at most one task id')
    const id = args[0] ?? null
    if (id !== null && !COMMAND_TASK_ID.test(id)) return commandError('invalid task id')
    return { ok: true, action: { kind: 'start', id } }
  }
  if (verb === 'status') {
    if (args.length !== 2) return commandError('status needs a task id and a status')
    const [id, rawStatus] = args
    if (!COMMAND_TASK_ID.test(id)) return commandError('invalid task id')
    if (rawStatus.toLowerCase() === 'active') {
      return commandError('active is reserved for /aipilot start; use queued, blocked, or done')
    }
    const status = normalizeStatus(rawStatus)
    if (status === undefined || status === 'active') {
      return commandError('status must be one of queued, blocked, done')
    }
    return { ok: true, action: { kind: 'status', id, status } }
  }
  if (verb === 'remove') {
    const parsed = commandTaskId(args, 'remove')
    if (parsed.ok === false) return parsed
    return { ok: true, action: { kind: 'remove', id: parsed.id } }
  }
  if (verb === 'execute' || verb === 'revise' || verb === 'clear' || verb === 'reset' || verb === 'list') {
    const extra = noCommandArgs(args, verb)
    if (extra !== undefined) return extra
    return { ok: true, action: { kind: verb } }
  }
  if (verb === 'depth') {
    if (args.length > 1) return commandError('depth accepts at most one level or auto')
    const raw = (args[0] ?? '').trim().toLowerCase()
    if (raw === 'auto' || raw === '') {
      return { ok: true, action: { kind: 'depth', level: null, reason: 'user reset to auto' } }
    }
    if (!isDepthLevel(raw)) return commandError(`depth must be one of ${DEPTH_LEVELS.join(', ')} or auto`)
    return { ok: true, action: { kind: 'depth', level: raw, reason: 'user override' } }
  }
  return commandError(`unknown AI Pilot action "${verbRaw}"`)
}

/**
 * Parse the canonical arguments of the `aipilot` tool.
 * @param {unknown} args
 * @returns {{ok: true, action: object} | {ok: false, error: string}}
 */
export function parseToolArgs(args) {
  if (!isRecord(args)) return { ok: false, error: 'AI Pilot tool needs an object argument' }
  const action = typeof args.action === 'string' ? args.action.trim().toLowerCase() : ''
  if (action === 'list' || action === 'state') return { ok: true, action: { kind: 'list' } }
  if (action === 'off' || action === 'disable') return { ok: true, action: { kind: 'off' } }
  if (action === 'add' || action === 'add_task') {
    const title = cleanTitle(args.title)
    if (title === '') return { ok: false, error: 'title is required for add' }
    return { ok: true, action: { kind: 'add', title } }
  }
  if (action === 'status' || action === 'update' || action === 'update_task') {
    const id = typeof args.taskId === 'string' ? args.taskId.trim() : ''
    const status = normalizeStatus(args.status)
    if (id === '') return { ok: false, error: 'taskId is required for status' }
    if (status === undefined) return { ok: false, error: `status must be one of ${STATUSES.join(', ')}` }
    if (status === 'active') return { ok: false, error: 'active status is reserved for the user start action; use queued, blocked, or done' }
    return { ok: true, action: { kind: 'status', id, status } }
  }
  if (action === 'remove' || action === 'remove_task') {
    const id = typeof args.taskId === 'string' ? args.taskId.trim() : ''
    if (id === '') return { ok: false, error: 'taskId is required for remove' }
    return { ok: true, action: { kind: 'remove', id } }
  }
  if (action === 'design' || action === 'design_spec') {
    const source = typeof args.source === 'string' ? args.source.trim().toLowerCase() : ''
    if (!['figma', 'image', 'description'].includes(source)) {
      return { ok: false, error: 'source must be one of figma, image, description' }
    }
    if (source === 'figma' && (typeof args.figmaUrl !== 'string' || args.figmaUrl.trim() === '')) {
      return { ok: false, error: 'figmaUrl is required for source "figma"' }
    }
    if (source === 'image' && (typeof args.imagePath !== 'string' || args.imagePath.trim() === '')
      && (typeof args.text !== 'string' || args.text.trim() === '')) {
      return { ok: false, error: 'imagePath or text design spec is required for source "image"' }
    }
    if (source === 'description' && (typeof args.text !== 'string' || args.text.trim() === '')) {
      return { ok: false, error: 'text is required for source "description"' }
    }
    return {
      ok: true,
      action: {
        kind: 'design',
        source,
        figmaUrl: typeof args.figmaUrl === 'string' ? args.figmaUrl.trim() : '',
        imagePath: typeof args.imagePath === 'string' ? args.imagePath.trim() : '',
        viewport: typeof args.viewport === 'string' ? args.viewport.trim() : '',
      },
    }
  }
  if (action === 'assess' || action === 'depth_assess') {
    const level = String(args.scale ?? args.depth ?? '').trim().toLowerCase()
    if (!isDepthLevel(level)) return { ok: false, error: `scale must be one of ${DEPTH_LEVELS.join(', ')}` }
    return {
      ok: true,
      action: {
        kind: 'assess',
        level,
        reason: typeof args.reason === 'string' ? args.reason.trim().slice(0, 600) : '',
        stages: Array.isArray(args.blueprint) ? args.blueprint : [],
      },
    }
  }
  if (action === 'depth' || action === 'set_depth') {
    const raw = String(args.scale ?? args.depth ?? args.level ?? '').trim().toLowerCase()
    if (raw === 'auto' || raw === '') {
      return { ok: true, action: { kind: 'depth', level: null, reason: 'user reset to auto' } }
    }
    if (!isDepthLevel(raw)) return { ok: false, error: `depth must be one of ${DEPTH_LEVELS.join(', ')} or auto` }
    return {
      ok: true,
      action: {
        kind: 'depth',
        level: raw,
        reason: typeof args.reason === 'string' ? args.reason.trim().slice(0, 600) : 'user override',
      },
    }
  }
  if (action === 'run.plan' || action === 'run_plan') {
    const fromBlueprint = args.fromBlueprint === true
    if ((!Array.isArray(args.steps) || args.steps.length === 0) && !fromBlueprint) {
      return { ok: false, error: 'steps is required for run.plan (or set fromBlueprint:true)' }
    }
    const steps = Array.isArray(args.steps) ? args.steps : []
    if (steps.length > 48) return { ok: false, error: 'run.plan allows at most 48 steps' }
    return {
      ok: true,
      action: {
        kind: 'run.plan',
        title: cleanTitle(args.runTitle ?? args.title ?? 'Runbook'),
        steps,
        fromBlueprint,
        replace: args.replace === true,
      },
    }
  }
  if (action === 'run.next' || action === 'run_next') {
    return { ok: true, action: { kind: 'run.next' } }
  }
  if (action === 'run.complete' || action === 'run_complete') {
    const runStep = Number(args.runStep)
    if (!Number.isInteger(runStep) || runStep < 1) {
      return { ok: false, error: 'runStep must be a positive integer for run.complete' }
    }
    if (typeof args.evidence !== 'string' || args.evidence.trim() === '') {
      return { ok: false, error: 'evidence is required for run.complete' }
    }
    return {
      ok: true,
      action: {
        kind: 'run.complete',
        index: runStep - 1,
        evidence: args.evidence.trim().slice(0, 4000),
        checks: toolStringList(args.checks),
      },
    }
  }
  if (action === 'run.block' || action === 'run_block') {
    if (typeof args.reason !== 'string' || args.reason.trim() === '') {
      return { ok: false, error: 'reason is required for run.block' }
    }
    return { ok: true, action: { kind: 'run.block', reason: args.reason.trim().slice(0, 4000) } }
  }
  if (action === 'run.status' || action === 'run_status') {
    return { ok: true, action: { kind: 'run.status' } }
  }
  if (action === 'project.init' || action === 'project_init') {
    return { ok: true, action: { kind: 'project.init' } }
  }
  if (action === 'project.get' || action === 'project_get') {
    const file = typeof args.projectFile === 'string' ? args.projectFile.trim() : ''
    if (file !== '' && !PROJECT_FILES.includes(file)) {
      return { ok: false, error: `projectFile must be one of ${PROJECT_FILES.join(', ')}` }
    }
    const maxChars = Number.isFinite(Number(args.maxChars))
      ? Math.max(200, Math.min(20000, Math.floor(Number(args.maxChars))))
      : 3000
    return { ok: true, action: { kind: 'project.get', file, maxChars } }
  }
  if (action === 'project.save' || action === 'project_save') {
    const file = typeof args.projectFile === 'string' ? args.projectFile.trim() : ''
    if (!PROJECT_FILES.includes(file)) {
      return { ok: false, error: `projectFile must be one of ${PROJECT_FILES.join(', ')}` }
    }
    if (typeof args.text !== 'string' || args.text.trim() === '') {
      return { ok: false, error: 'text is required for project.save' }
    }
    const expectedVersion = Number.isFinite(Number(args.expectedVersion))
      ? Math.max(0, Math.floor(Number(args.expectedVersion)))
      : undefined
    return { ok: true, action: { kind: 'project.save', file, text: args.text, expectedVersion } }
  }
  if (action === 'progress') {
    return {
      ok: true,
      action: {
        kind: 'progress',
        stepIndex: Number.isFinite(Number(args.stepIndex)) ? Number(args.stepIndex) : undefined,
        stepTotal: Number.isFinite(Number(args.stepTotal)) ? Number(args.stepTotal) : undefined,
        planDone: Number.isFinite(Number(args.planDone)) ? Number(args.planDone) : undefined,
        planTotal: Number.isFinite(Number(args.planTotal)) ? Number(args.planTotal) : undefined,
        phaseIndex: Number.isFinite(Number(args.phaseIndex)) ? Number(args.phaseIndex) : undefined,
        phaseTotal: Number.isFinite(Number(args.phaseTotal)) ? Number(args.phaseTotal) : undefined,
        phase: typeof args.phase === 'string' && PHASES.includes(args.phase) ? args.phase : undefined,
      },
    }
  }
  if (action === 'artifact') {
    const kind = typeof args.kind === 'string' ? args.kind.trim().toLowerCase() : ''
    if (!['planner', 'team', 'acceptance', 'execution', 'review', 'report'].includes(kind)) {
      return { ok: false, error: 'kind must be planner, team, acceptance, execution, review, or report' }
    }
    if (typeof args.text !== 'string' || args.text.trim() === '') return { ok: false, error: 'text is required for artifact' }
    return { ok: true, action: { kind: 'artifact', artifactKind: kind } }
  }
  if (action === 'report') {
    if (typeof args.text !== 'string' || args.text.trim() === '') return { ok: false, error: 'text is required for report' }
    return { ok: true, action: { kind: 'report' } }
  }
  if (action === 'plan') {
    if (typeof args.text !== 'string' || args.text.trim() === '') {
      return { ok: false, error: 'text is required for plan' }
    }
    return { ok: true, action: { kind: 'plan', text: args.text.trim().slice(0, 50000) } }
  }
  if (action === 'review') {
    if (typeof args.approved !== 'boolean') {
      return { ok: false, error: 'approved must be a boolean for review' }
    }
    return {
      ok: true,
      action: {
        kind: 'review',
        approved: args.approved,
        detail: typeof args.detail === 'string' ? args.detail.trim().slice(0, 20000) : '',
        criteria: toolStringList(args.criteria),
        questions: toolStringList(args.questions),
      },
    }
  }
  if (action === 'step' || action === 'confirm_step' || action === 'step_review') {
    const title = typeof args.title === 'string' ? args.title.trim().slice(0, 200) : ''
    const detail = typeof args.detail === 'string' ? args.detail.trim().slice(0, 20000) : ''
    if (title === '' && detail === '') {
      return { ok: false, error: 'title or detail is required for step' }
    }
    const stepIndex = Number.isFinite(Number(args.stepIndex)) && Number(args.stepIndex) >= 1
      ? Math.floor(Number(args.stepIndex))
      : undefined
    return {
      ok: true,
      action: {
        kind: 'step',
        index: stepIndex,
        title,
        detail,
        criteria: toolStringList(args.criteria),
        questions: toolStringList(args.questions),
      },
    }
  }
  if (action === 'memory') {
    if (typeof args.text !== 'string' || args.text.trim() === '') {
      return { ok: false, error: 'text is required for memory' }
    }
    return { ok: true, action: { kind: 'memory' } }
  }
  if (action === 'result') {
    if (typeof args.summary !== 'string' || args.summary.trim() === '') {
      return { ok: false, error: 'summary is required for result' }
    }
    return { ok: true, action: { kind: 'result' } }
  }
  return { ok: false, error: `unknown AI Pilot tool action "${action}"` }
}

/**
 * Find the task an action addresses. An omitted id means the active task,
 * otherwise the first unfinished task.
 */
export function resolveTask(state, id) {
  if (typeof id === 'string' && id !== '') {
    return state.tasks.find(task => task.id === id)
  }
  if (state.activeTaskId !== null) {
    const active = state.tasks.find(task => task.id === state.activeTaskId)
    if (active !== undefined && active.status !== 'done') return active
  }
  return state.tasks.find(task => task.status === 'queued')
    ?? state.tasks.find(task => task.status !== 'done')
}

/** Select one task, demoting a previously active task back to the queue. */
function activateTask(state, id) {
  let changed = false
  const tasks = state.tasks.map((task) => {
    if (task.id === id) {
      if (task.status === 'active') return task
      changed = true
      return {
        ...task,
        status: 'active',
        mode: state.mode ?? task.mode ?? 'agent',
        stage: 'planning',
        phase: 'intake',
        phaseIndex: 1,
        phaseTotal: PHASES.length,
        planConfirmedAt: null,
        confirmedStep: 0,
        gateIndex: 0,
        gateTitle: '',
        gateState: '',
        gateAt: null,
        finishedAt: null,
        startedAt: task.startedAt ?? nowIso(),
      }
    }
    if (task.id === state.activeTaskId && task.status === 'active') {
      changed = true
      return { ...task, status: 'queued' }
    }
    return task
  })
  if (!changed && state.activeTaskId === id && state.active) return state
  const switched = state.activeTaskId !== null && state.activeTaskId !== id
  const autoApprove = switched ? false : state.autoApprove
  const autoAll = switched ? false : state.autoAll
  const task = tasks.find(item => item.id === id)
  return {
    ...state,
    active: true,
    mode: state.mode ?? task?.mode ?? 'agent',
    tasks,
    activeTaskId: id,
    autoApprove,
    autoAll,
  }
}

function withTask(state, id, patch) {
  let changed = false
  const tasks = state.tasks.map((task) => {
    if (task.id !== id) return task
    changed = true
    return { ...task, ...patch }
  })
  return changed ? { ...state, tasks } : state
}

/**
 * Pure transition for one parsed action.
 * @param {ReturnType<typeof emptyState>} state
 * @param {object} action
 */
export function reduce(state, action) {
  switch (action.kind) {
    case 'mode': {
      if (action.mode === null) {
        if (state.activeTaskId !== null) return state
        return state.active || state.mode !== null
          ? { ...state, active: false, mode: null, autoApprove: false, autoAll: false }
          : state
      }
      if (state.active && state.mode === action.mode) return state
      const tasks = state.activeTaskId === null
        ? state.tasks
        : state.tasks.map(task => task.id === state.activeTaskId
          ? {
              ...task,
              mode: action.mode,
              stage: 'planning',
              planConfirmedAt: null,
              confirmedStep: 0,
              gateIndex: 0,
              gateTitle: '',
              gateState: '',
              gateAt: null,
            }
          : task)
      return { ...state, active: true, mode: action.mode, autoApprove: false, autoAll: false, tasks }
    }
    case 'off':
      return state.active || state.autoApprove || state.autoAll
        ? { ...state, active: false, autoApprove: false, autoAll: false }
        : state
    case 'auto':
      if (state.autoApprove === action.enabled) {
        if (action.enabled || state.autoAll !== true) return state
        return { ...state, autoAll: false }
      }
      return action.enabled
        ? { ...state, autoApprove: true }
        : { ...state, autoApprove: false, autoAll: false }
    case 'force':
      if (action.enabled) {
        if (state.autoAll === true && state.autoApprove === true) return state
        return { ...state, autoAll: true, autoApprove: true }
      }
      if (state.autoAll !== true) return state
      return { ...state, autoAll: false }
    case 'translate': {
      if (state.activeTaskId !== null) return state
      const title = `${action.recraft ? 'Перекрафт перевода' : 'Перевод интерфейса'} на ${action.label}${action.recraft ? ' (рекрафт)' : ''}`
      let next = reduce(state, { kind: 'mode', mode: 'translation' })
      next = reduce(next, { kind: 'add', title })
      const task = next.tasks[next.tasks.length - 1]
      if (task === undefined) return state
      return reduce(next, { kind: 'start', id: task.id })
    }
    case 'add': {
      if (state.tasks.length >= MAX_TASKS) return state
      const task = newTask({ id: `t${state.nextId}`, title: action.title, status: 'queued', mode: state.mode ?? 'agent' })
      return { ...state, tasks: [...state.tasks, task], nextId: state.nextId + 1 }
    }
    case 'start': {
      const task = resolveTask(state, action.id)
      if (task === undefined) return state
      return activateTask(state, task.id)
    }
    case 'status': {
      const task = state.tasks.find(item => item.id === action.id)
      if (task === undefined) return state
      if (action.status === 'active') return activateTask(state, action.id)
      const stage = action.status === 'done' ? 'done' : 'planning'
      const next = withTask(state, action.id, {
        status: action.status,
        stage,
        phase: action.status === 'done' ? 'report' : task.phase ?? 'intake',
        planConfirmedAt: action.status === 'done' ? task.planConfirmedAt ?? null : null,
        confirmedStep: action.status === 'done' ? task.confirmedStep ?? 0 : 0,
        gateIndex: action.status === 'done' ? task.gateIndex ?? 0 : 0,
        gateTitle: action.status === 'done' ? task.gateTitle ?? '' : '',
        gateState: action.status === 'done' ? task.gateState ?? '' : '',
        gateAt: action.status === 'done' ? task.gateAt ?? null : null,
        phaseReached: action.status === 'done' ? Number(task.phaseIndex) || 0 : task.phaseReached ?? null,
        phaseReachedName: action.status === 'done' ? task.phase ?? null : task.phaseReachedName ?? null,
        finishedAt: action.status === 'done' || action.status === 'blocked' ? nowIso() : null,
        runState: action.status === 'done' || action.status === 'blocked' ? 'idle' : task.runState ?? 'idle',
        lastError: action.status === 'done' || action.status === 'blocked' ? '' : task.lastError ?? '',
        phaseIndex: action.status === 'done' ? PHASES.length : task.phaseIndex ?? 0,
        phaseTotal: PHASES.length,
        startedAt: task.startedAt ?? (action.status === 'done' ? nowIso() : null),
        planDone: action.status === 'done' ? Number(task.planTotal) || 0 : task.planDone ?? 0,
        stepIndex: action.status === 'done' ? Number(task.stepTotal) || 0 : task.stepIndex ?? 0,
      })
      if (next.activeTaskId === task.id) {
        return { ...next, activeTaskId: null, autoApprove: false, autoAll: false }
      }
      return next
    }
    case 'plan': {
      if (state.activeTaskId === null) return state
      const stage = state.mode === 'plan'
        ? 'awaiting-approval'
        : state.mode === 'agent' || state.mode === 'layout' || state.mode === 'project' ? 'review' : 'planning'
      const planTotal = typeof action.text === 'string' ? countPlanLines(action.text) : 0
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      const depth = task?.depth ?? (typeof action.text === 'string'
        ? createDepth(inferDepthFromPlan(action.text), 'auto', 'inferred from plan size')
        : null)
      return withTask(state, state.activeTaskId, {
        stage,
        phase: 'plan-review',
        phaseIndex: 3,
        phaseTotal: PHASES.length,
        ...(planTotal > 0 ? { planTotal } : {}),
        ...(depth === null ? {} : { depth }),
        planConfirmedAt: null,
        confirmedStep: 0,
        gateIndex: 0,
        gateTitle: '',
        gateState: '',
        gateAt: null,
      })
    }
    case 'review': {
      if (state.activeTaskId === null) return state
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      if (task === undefined) return state
      // An interactive plan card answers with a gate; a non-interactive review
      // (other modes, auto-approve, or a direct model verdict) uses `approved`.
      const approved = action.gate === undefined ? action.approved === true : action.gate === 'approved'
      const phase = approved
        ? state.mode === 'plan' ? 'approval' : state.mode === 'agent' || state.mode === 'layout' || state.mode === 'project' ? 'execute' : 'planner'
        : 'planner'
      const stage = approved
        ? state.mode === 'plan'
          ? 'awaiting-approval'
          : state.mode === 'agent' || state.mode === 'layout' || state.mode === 'project' ? 'executing' : 'planning'
        : 'planning'
      return withTask(state, state.activeTaskId, {
        stage,
        phase,
        phaseIndex: PHASES.indexOf(phase) + 1,
        phaseTotal: PHASES.length,
        ...(approved
          ? {
              planConfirmedAt: nowIso(),
              // A one-step plan is confirmed by its own approval; it needs no
              // second click for the only step.
              ...(Number(task.planTotal) === 1 ? { confirmedStep: 1 } : {}),
            }
          : {
              planConfirmedAt: null,
              confirmedStep: 0,
              gateIndex: 0,
              gateTitle: '',
              gateState: '',
              gateAt: null,
            }),
      })
    }
    case 'step': {
      if (state.activeTaskId === null) return state
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      if (task === undefined) return state
      const index = Math.max(1, Number(action.index) || Number(task.stepIndex) || 1)
      const confirmed = action.gate === 'confirmed' || (action.gate === undefined && action.confirmed === true)
      const skipped = action.gate === 'skipped'
      return withTask(state, state.activeTaskId, {
        gateIndex: index,
        gateTitle: String(action.title ?? '').slice(0, 200),
        gateState: confirmed ? 'confirmed' : skipped ? 'skipped' : 'revise',
        gateAt: nowIso(),
        ...(confirmed
          ? {
              confirmedStep: Math.max(Number(task.confirmedStep) || 0, index),
              stepIndex: Math.max(Number(task.stepIndex) || 0, index),
            }
          : {}),
      })
    }
    case 'execute': {
      if (state.activeTaskId === null) return state
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      return withTask(state, state.activeTaskId, {
        stage: 'executing',
        phase: 'execute',
        phaseIndex: PHASES.indexOf('execute') + 1,
        phaseTotal: PHASES.length,
        ...(task?.planConfirmedAt === null || task?.planConfirmedAt === undefined
          ? { planConfirmedAt: nowIso() }
          : {}),
      })
    }
    case 'revise':
      if (state.activeTaskId === null) return state
      return withTask(state, state.activeTaskId, {
        stage: 'planning',
        phase: 'planner',
        phaseIndex: PHASES.indexOf('planner') + 1,
        phaseTotal: PHASES.length,
        planConfirmedAt: null,
        confirmedStep: 0,
        gateIndex: 0,
        gateTitle: '',
        gateState: '',
        gateAt: null,
      })
    case 'report':
      if (state.activeTaskId === null) return state
      return withTask(state, state.activeTaskId, {
        phase: 'report',
        phaseIndex: PHASES.length,
        phaseTotal: PHASES.length,
      })
    case 'result': {
      if (state.activeTaskId === null) return state
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      if (task === undefined) return state
      const phaseTotal = PHASES.length
      const tasks = state.tasks.map(item => item.id === task.id
        ? {
            ...item,
            status: 'done',
            stage: 'done',
            phase: 'report',
            phaseIndex: phaseTotal,
            phaseTotal,
            phaseReached: Number(item.phaseIndex) || 0,
            phaseReachedName: item.phase ?? null,
            finishedAt: nowIso(),
            runState: 'idle',
            lastError: '',
            planDone: Number(item.planTotal) || 0,
            stepIndex: Number(item.stepTotal) || 0,
          }
        : item)
      return { ...state, tasks, activeTaskId: null, autoApprove: false, autoAll: false }
    }
    case 'remove': {
      if (!state.tasks.some(task => task.id === action.id)) return state
      return {
        ...state,
        tasks: state.tasks.filter(task => task.id !== action.id),
        activeTaskId: state.activeTaskId === action.id ? null : state.activeTaskId,
        autoApprove: state.activeTaskId === action.id ? false : state.autoApprove,
        autoAll: state.activeTaskId === action.id ? false : state.autoAll,
      }
    }
    case 'clear': {
      const tasks = state.tasks.filter(task => task.status !== 'done')
      if (tasks.length === state.tasks.length) return state
      const activeTaskId = state.activeTaskId !== null && tasks.some(task => task.id === state.activeTaskId)
        ? state.activeTaskId
        : null
      const lostActive = state.activeTaskId !== null && activeTaskId === null
      return {
        ...state,
        tasks,
        activeTaskId,
        autoApprove: lostActive ? false : state.autoApprove,
        autoAll: lostActive ? false : state.autoAll,
      }
    }
    case 'reset':
      return emptyState()
    case 'progress': {
      if (state.activeTaskId === null) return state
      const patch = {}
      if (Number.isFinite(action.stepIndex)) patch.stepIndex = Math.max(0, action.stepIndex)
      if (Number.isFinite(action.stepTotal)) patch.stepTotal = Math.max(0, action.stepTotal)
      if (Number.isFinite(action.planDone)) patch.planDone = Math.max(0, action.planDone)
      if (Number.isFinite(action.planTotal)) patch.planTotal = Math.max(0, action.planTotal)
      if (Number.isFinite(action.phaseIndex)) patch.phaseIndex = Math.max(0, action.phaseIndex)
      if (Number.isFinite(action.phaseTotal)) patch.phaseTotal = Math.max(1, action.phaseTotal)
      if (typeof action.phase === 'string' && PHASES.includes(action.phase)) {
        patch.phase = action.phase
        patch.phaseIndex = PHASES.indexOf(action.phase) + 1
        patch.phaseTotal = PHASES.length
      }
      if (Object.keys(patch).length === 0) return state
      const current = state.tasks.find(task => task.id === state.activeTaskId)
      if (current !== undefined && (current.startedAt === null || current.startedAt === undefined)) {
        patch.startedAt = nowIso()
      }
      if (current !== undefined && Number.isFinite(patch.stepIndex)
        && patch.stepIndex > (Number(current.confirmedStep) || 0)) {
        // The model moved to a step the user has not confirmed yet.
        patch.gateIndex = patch.stepIndex
        patch.gateState = ''
      }
      return withTask(state, state.activeTaskId, patch)
    }
    case 'assess': {
      if (state.activeTaskId === null) return state
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      if (task === undefined) return state
      try {
        const depth = createDepth(action.level, 'auto', action.reason, task.depth)
        const blueprint = normalizeBlueprint(action.stages, depth)
        return withTask(state, state.activeTaskId, { depth, blueprint })
      } catch {
        return state
      }
    }
    case 'depth': {
      if (state.activeTaskId === null) return state
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      if (task === undefined) return state
      if (action.level === null || action.level === undefined) {
        return withTask(state, state.activeTaskId, { depth: null, blueprint: null })
      }
      try {
        const depth = createDepth(action.level, 'user', action.reason, task.depth)
        return withTask(state, state.activeTaskId, { depth, blueprint: task.blueprint ?? null })
      } catch {
        return state
      }
    }
    case 'run.plan': {
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      if (task === undefined || task.planConfirmedAt === null || task.planConfirmedAt === undefined) return state
      if (task.runbook !== null && task.runbook !== undefined && action.replace !== true) return state
      try {
        const steps = action.fromBlueprint === true ? flattenBlueprint(task.blueprint) : action.steps
        if (!Array.isArray(steps) || steps.length === 0) return state
        return withTask(state, state.activeTaskId, { runbook: createRunbook(action.title, steps) })
      } catch {
        return state
      }
    }
    case 'run.next': {
      if (state.activeTaskId === null) return state
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      if (task === undefined) return state
      try {
        return withTask(state, state.activeTaskId, { runbook: nextRunbookStep(task.runbook).runbook })
      } catch {
        return state
      }
    }
    case 'run.complete': {
      if (state.activeTaskId === null) return state
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      if (task === undefined) return state
      try {
        const result = completeRunbookStep(task.runbook, action.index, action.evidence, action.checks)
        return withTask(state, state.activeTaskId, { runbook: result.runbook })
      } catch {
        return state
      }
    }
    case 'run.block': {
      if (state.activeTaskId === null) return state
      const task = state.tasks.find(item => item.id === state.activeTaskId)
      if (task === undefined) return state
      try {
        return withTask(state, state.activeTaskId, { runbook: blockRunbook(task.runbook, action.reason) })
      } catch {
        return state
      }
    }
    case 'run.status':
    case 'list':
    default:
      return state
  }
}

const viewCache = new WeakMap()

function viewOf(state) {
  let view = viewCache.get(state)
  if (view === undefined) {
    view = {
      active: state.active,
      mode: state.mode,
      activeTaskId: state.activeTaskId,
      autoApprove: state.autoApprove,
      autoAll: state.autoAll === true,
      tasks: state.tasks.map(task => ({
        id: task.id,
        title: task.title,
        status: task.status,
        mode: task.mode ?? null,
        stage: task.stage,
        phase: task.phase ?? null,
        phaseIndex: Number(task.phaseIndex) || 0,
        phaseTotal: Number(task.phaseTotal) || PHASES.length,
        phaseReached: task.phaseReached ?? null,
        phaseReachedName: task.phaseReachedName ?? null,
        stepIndex: Number(task.stepIndex) || 0,
        stepTotal: Number(task.stepTotal) || 0,
        planDone: Number(task.planDone) || 0,
        planTotal: Number(task.planTotal) || 0,
        planConfirmedAt: task.planConfirmedAt ?? null,
        confirmedStep: Number(task.confirmedStep) || 0,
        runbook: runbookView(task.runbook),
        depth: task.depth === null || task.depth === undefined
          ? null
          : {
              level: task.depth.level,
              source: task.depth.source === 'user' ? 'user' : 'auto',
              iteration: Number(task.depth.iteration) || 1,
              maxIterations: Number(task.depth.maxIterations) || 1,
              stageCount: Array.isArray(task.blueprint?.stages) ? task.blueprint.stages.length : 0,
            },
        gateIndex: Number(task.gateIndex) || 0,
        gateTitle: task.gateTitle ?? '',
        gateState: task.gateState ?? '',
        gateAt: task.gateAt ?? null,
        blueprint: task.blueprint ?? null,
        startedAt: task.startedAt ?? null,
        finishedAt: task.finishedAt ?? null,
        lastTurn: task.lastTurn ?? null,
        runState: task.runState ?? 'idle',
        lastError: task.lastError ?? '',
        tokensInput: Number(task.tokensInput) || 0,
        tokensOutput: Number(task.tokensOutput) || 0,
        tokensTotal: Number(task.tokensTotal) || 0,
        tokensCacheRead: Number(task.tokensCacheRead) || 0,
        tokensCacheWrite: Number(task.tokensCacheWrite) || 0,
        tokensReasoning: Number(task.tokensReasoning) || 0,
      })),
    }
    viewCache.set(state, view)
  }
  return view
}

function parseState(value) {
  if (!isRecord(value)) throw new Error('AI Pilot state must be an object')
  if (value.version !== 5 && value.version !== 6 && value.version !== 7 && value.version !== 8 && value.version !== 9 && value.version !== 10) {
    throw new Error('unsupported AI Pilot state version')
  }
  value = { ...value, version: 10, autoAll: value.autoAll === true }
  if (typeof value.active !== 'boolean') throw new Error('AI Pilot state.active must be boolean')
  if (typeof value.autoApprove !== 'boolean') throw new Error('AI Pilot state.autoApprove must be boolean')
  if (typeof value.autoAll !== 'boolean') throw new Error('AI Pilot state.autoAll must be boolean')
  if (value.mode !== null && !isMode(value.mode)) throw new Error('AI Pilot state.mode is invalid')
  if (value.mode === null && value.active) throw new Error('AI Pilot state.mode cannot be null while active')
  if (!Number.isInteger(value.nextId) || value.nextId < 1) throw new Error('AI Pilot state.nextId is invalid')
  if (value.activeTaskId !== null && typeof value.activeTaskId !== 'string') {
    throw new Error('AI Pilot state.activeTaskId is invalid')
  }
  if (!Array.isArray(value.tasks)) throw new Error('AI Pilot state.tasks must be an array')
  for (const task of value.tasks) {
    if (!isRecord(task)) throw new Error('AI Pilot task must be an object')
    if (typeof task.id !== 'string' || task.id === '') throw new Error('AI Pilot task.id is invalid')
    if (typeof task.title !== 'string' || task.title === '') throw new Error('AI Pilot task.title is invalid')
    if (!isStatus(task.status)) throw new Error('AI Pilot task.status is invalid')
    if (!isStage(task.stage)) throw new Error('AI Pilot task.stage is invalid')
  }
  if (!isRecord(value.pendingCommands)) throw new Error('AI Pilot state.pendingCommands must be an object')
  for (const pending of Object.values(value.pendingCommands)) {
    if (!isAction(pending)) throw new Error('AI Pilot pending command action is invalid')
  }
  if (!isRecord(value.pendingTools)) throw new Error('AI Pilot state.pendingTools must be an object')
  for (const pending of Object.values(value.pendingTools)) {
    if (!isAction(pending)) throw new Error('AI Pilot pending tool action is invalid')
  }
  return value
}

function parseView(value) {
  if (!isRecord(value)) throw new Error('AI Pilot view must be an object')
  if (typeof value.active !== 'boolean') throw new Error('AI Pilot view.active must be boolean')
  if (typeof value.autoApprove !== 'boolean') throw new Error('AI Pilot view.autoApprove must be boolean')
  if (value.autoAll !== undefined && typeof value.autoAll !== 'boolean') throw new Error('AI Pilot view.autoAll must be boolean')
  value = { ...value, autoAll: value.autoAll === true }
  if (value.mode !== null && !isMode(value.mode)) throw new Error('AI Pilot view.mode is invalid')
  if (value.mode === null && value.active) throw new Error('AI Pilot view.mode cannot be null while active')
  if (value.activeTaskId !== null && typeof value.activeTaskId !== 'string') {
    throw new Error('AI Pilot view.activeTaskId is invalid')
  }
  if (!Array.isArray(value.tasks)) throw new Error('AI Pilot view.tasks must be an array')
  for (const task of value.tasks) {
    if (!isRecord(task)) throw new Error('AI Pilot view task must be an object')
    if (!isStage(task.stage)) throw new Error('AI Pilot view task.stage is invalid')
  }
  return value
}

function isAction(value) {
  return isRecord(value) && typeof value.kind === 'string'
}

const stateSchema = { parse: parseState }
const viewSchema = { parse: parseView }

/**
 * Read the interactive-gate decision out of an `aipilot` tool result. Gate
 * results render as compact JSON; every other result renders as plain text, so
 * a missing or unreadable payload means "no gate" rather than a failure.
 */
function toolResultGate(message) {
  const content = Array.isArray(message?.content) ? message.content : []
  const text = content
    .filter(block => block?.type === 'text' && typeof block.text === 'string')
    .map(block => block.text)
    .join('\n')
    .trim()
  if (text === '' || !text.startsWith('{')) return undefined
  try {
    const value = JSON.parse(text)
    return isRecord(value) && typeof value.gate === 'string' ? value.gate : undefined
  } catch {
    return undefined
  }
}

/** Pure projection unit shared by the prompt section and the Client view. */
export const aipilotProjection = {
  key: 'aipilot',
  stateVersion: 10,
  stateSchema,
  init: emptyState,
  apply: (state, event) => {
    // Tolerate a live cell produced by an earlier state version; a persisted
    // checkpoint is version-checked before it ever seeds this fold.
    if (state.pendingCommands === undefined || state.pendingTools === undefined || state.autoApprove === undefined
      || state.autoAll === undefined
      || state.tasks.some(task => !isStage(task.stage))) {
      const legacy = state.pendingCommand
      const pendingCommands = state.pendingCommands
        ?? (legacy === null || legacy === undefined ? {} : { [legacy.commandId]: legacy.action })
      state = {
        ...state,
        pendingCommands,
        pendingTools: state.pendingTools ?? {},
        autoApprove: state.autoApprove ?? false,
        autoAll: state.autoAll ?? false,
        tasks: state.tasks.map(task => isStage(task.stage) ? task : { ...task, stage: 'planning' }),
      }
    }
    if (state.tasks.some(task => task.confirmedStep === undefined)) {
      state = {
        ...state,
        tasks: state.tasks.map(task => task.confirmedStep === undefined
          ? {
              ...task,
              planConfirmedAt: task.planConfirmedAt ?? null,
              confirmedStep: 0,
              runbook: task.runbook ?? null,
              gateIndex: 0,
              gateTitle: '',
              gateState: '',
              gateAt: null,
            }
          : task),
      }
    }
    if (state.tasks.some(task => task.runbook === undefined)) {
      state = {
        ...state,
        tasks: state.tasks.map(task => task.runbook === undefined ? { ...task, runbook: null } : task),
      }
    }
    if (state.tasks.some(task => task.depth === undefined || task.blueprint === undefined)) {
      state = {
        ...state,
        tasks: state.tasks.map(task => ({
          ...task,
          depth: task.depth ?? null,
          blueprint: task.blueprint ?? null,
        })),
      }
    }
    if (event.type === 'session/end-seed' && event.data?.inherited === true) {
      // A fork inherits the board but never an armed approval grant; resume
      // has no inherited seed and keeps it.
      return { ...state, autoApprove: false, autoAll: false, pendingCommands: {}, pendingTools: {} }
    }
    if (state.activeTaskId !== null && Number.isFinite(event.time)) {
      const active = state.tasks.find(task => task.id === state.activeTaskId)
      if (active !== undefined && (active.startedAt === null || active.startedAt === undefined)) {
        state = withTask(state, active.id, { startedAt: new Date(event.time).toISOString() })
      }
    }
    if (event.type === 'turn/start' && state.activeTaskId !== null) {
      return withTask(state, state.activeTaskId, {
        runState: 'working',
        lastError: '',
        lastTurn: Number.isFinite(Number(event.data?.turn)) ? Number(event.data.turn) : null,
      })
    }
    if (event.type === 'turn/end' && state.activeTaskId !== null) {
      const turn = Number(event.data?.turn)
      return withTask(state, state.activeTaskId, {
        ...turnEndPatch(event.data?.reason),
        ...(Number.isFinite(turn) ? { lastTurn: turn } : {}),
      })
    }
    if (event.type === 'assistant/message' && state.activeTaskId !== null) {
      const active = state.tasks.find(task => task.id === state.activeTaskId)
      if (active !== undefined) {
        let next = active
        if (Number.isFinite(Number(event.data?.turn))) {
          next = { ...next, lastTurn: Number(event.data.turn) }
        }
        if ((next.startedAt === null || next.startedAt === undefined) && Number.isFinite(event.time)) {
          next = { ...next, startedAt: new Date(event.time).toISOString() }
        }
        if (event.data?.usage !== undefined) next = addTokenUsage(next, event.data.usage)
        if (next !== active) return withTask(state, active.id, next)
      }
    }
    if (event.type === 'user/message') {
      // A human chat prompt becomes the task automatically. While one task is
      // active, later messages are follow-ups to it, not new tasks.
      if (!state.active || state.activeTaskId !== null) return state
      if (event.data?.source?.kind !== 'user') return state
      const title = taskTitleFromMessage(event.data)
      if (title === null || state.tasks.length >= MAX_TASKS) return state
      const startedAt = Number.isFinite(event.time) ? new Date(event.time).toISOString() : nowIso()
      const task = newTask({
        id: `t${state.nextId}`,
        title,
        status: 'active',
        startedAt,
        mode: state.mode,
      })
      return {
        ...state,
        tasks: [...state.tasks, task],
        nextId: state.nextId + 1,
        activeTaskId: task.id,
      }
    }
    if (event.type === 'command/run' && event.data?.name === 'aipilot') {
      const parsed = parseCommand(event.data.args)
      if (!parsed.ok) return state
      return {
        ...state,
        pendingCommands: {
          ...state.pendingCommands,
          [event.data.commandId]: parsed.action,
        },
      }
    }
    if (event.type === 'command/done') {
      const pending = state.pendingCommands[event.data.commandId]
      if (pending === undefined) return state
      const pendingCommands = { ...state.pendingCommands }
      delete pendingCommands[event.data.commandId]
      const cleared = { ...state, pendingCommands }
      return event.data.kind === 'success' ? reduce(cleared, pending) : cleared
    }
    if (event.type === 'tool/call' || event.type === 'tool/ptc-dispatch') {
      if (event.data?.name !== 'aipilot') return state
      let args = event.data.arguments
      if (typeof args === 'string') {
        try { args = JSON.parse(args) } catch { return state }
      }
      const parsed = parseToolArgs(args)
      if (!parsed.ok) return state
      if (event.type === 'tool/ptc-dispatch') {
        return event.data.isError === true ? state : reduce(state, parsed.action)
      }
      const callId = event.data.callId
      if (typeof callId !== 'string' || callId === '') return state
      return {
        ...state,
        pendingTools: { ...state.pendingTools, [callId]: parsed.action },
      }
    }
    if (event.type === 'tool/result') {
      const callId = event.data?.message?.toolCallId
      if (typeof callId !== 'string' || callId === '') return state
      const pending = state.pendingTools[callId]
      if (pending === undefined) return state
      const pendingTools = { ...state.pendingTools }
      delete pendingTools[callId]
      const cleared = { ...state, pendingTools }
      if (event.data.message.isError === true) return cleared
      const gate = toolResultGate(event.data.message)
      return reduce(cleared, gate === undefined ? pending : { ...pending, gate })
    }
    if (event.type === 'turn/end' && Object.keys(state.pendingTools).length > 0) {
      return { ...state, pendingTools: {} }
    }
    return state
  },
  wire: {
    viewSchema,
    summary: false,
    view: viewOf,
  },
}

function boardLines(state, limit = state.tasks.length) {
  if (state.tasks.length === 0) return 'The board is empty.'
  const ordered = [
    ...state.tasks.filter(task => task.id === state.activeTaskId),
    ...state.tasks.filter(task => task.id !== state.activeTaskId && task.status !== 'done'),
    ...state.tasks.filter(task => task.id !== state.activeTaskId && task.status === 'done'),
  ].slice(0, limit)
  const lines = ordered.map((task) => {
    return `- ${task.id} [${task.status}] ${task.title}`
  })
  if (state.tasks.length > ordered.length) {
    lines.push(`- … and ${state.tasks.length - ordered.length} more task(s); use the AI Pilot tool to list them.`)
  }
  return lines.join('\n')
}

export function isPlanningMutation(exec) {
  const name = exec?.name
  if (name === 'write' || name === 'edit' || name === 'apply_patch') return true
  if (name !== 'pwsh' && name !== 'bash' && name !== 'terminal' && name !== 'run_code') return false
  // The executor pipeline hands tools a frozen `arguments` value; the `args`
  // spelling is kept for older call sites and tests that build a plain object.
  const args = exec?.arguments ?? exec?.args ?? {}
  const command = String(args?.command ?? args?.input ?? args?.code ?? '').trim()
  if (command === '') return true
  if (/(?:^|[;&|]\s*)(Set-Content|Add-Content|Out-File|New-Item|Remove-Item|Move-Item|Copy-Item|Rename-Item|mkdir|rmdir|del|rm|mv|cp|touch|git\s+(?:add|commit|push|pull|reset|checkout)|npm|pnpm|yarn|pip|python|node\s+(?!-{1,2}check))\b/i.test(command)) return true
  return !/(?:^|[;&|]\s*)(Select-String|Get-Content|Get-ChildItem|Test-Path|Resolve-Path|Get-Item|Get-Process|Get-Command|Get-Location|Write-Output|rg|grep|ls|dir|git\s+(?:status|diff|log|show)|node\s+-{1,2}check)\b/i.test(command)
}

/** Phases before the plan is saved: AI Pilot may prepare its inputs here. */
const PRE_PLAN_PHASES = new Set(['intake', 'planner'])

/**
 * Why the active task's stage must reject a mutation, or null when it may run.
 *
 * Agent mode confirms interactively: after the plan is saved (stage `review`)
 * no project mutation is allowed until the user approves the plan, and in
 * `executing` every plan step needs its own confirmation. Auto-approve, armed
 * by the user, skips both gates. The plan-first modes keep the post-plan guard
 * they already had: preparation before the plan is free, implementation waits
 * for the review.
 */
export function planningGuardReason(state, exec) {
  if (!state?.active) return null
  const task = activeTask(state)
  if (task === undefined || task.stage === 'done') return null
  const mutation = isPlanningMutation(exec)
  if (state.mode === 'agent' || state.mode === 'project') {
    if (!mutation) return null
    if (task.stage === 'review') {
      return 'AI Pilot plan is saved but not confirmed by the user yet. '
        + 'Call the aipilot tool action "review" with approved:true to open the interactive plan review; '
        + 'retry after the user confirms. Do not modify project files before the plan confirmation.'
    }
    if (task.stage === 'executing' && (Number(task.planTotal) || 0) > 0 && !autoApproves(state)) {
      const current = Math.max(1, Number(task.stepIndex) || 1)
      if ((Number(task.confirmedStep) || 0) < current) {
        return `AI Pilot step ${current} is not confirmed by the user yet. `
          + `Call the aipilot tool action "step" with stepIndex:${current}, title, detail, criteria, and questions `
          + 'to open the step review; retry after the user confirms. Do not modify project files before the confirmation.'
      }
    }
    const phase = typeof task.phase === 'string' && task.phase !== '' ? task.phase : 'intake'
    if (task.stage === 'planning' && !PRE_PLAN_PHASES.has(phase)) {
      return 'AI Pilot is past preparation but the plan review is not confirmed yet. '
        + 'Save the plan again with action "plan" and confirm it with action "review" before modifying project files.'
    }
    return null
  }
  if (!mutation) return null
  if (task.stage === 'executing') return null
  const phase = typeof task.phase === 'string' && task.phase !== '' ? task.phase : 'intake'
  if (task.stage === 'planning' && PRE_PLAN_PHASES.has(phase)) return null
  return `AI Pilot plan is not approved yet (stage "${task.stage}", phase "${phase}"). `
    + 'Prepare inputs before the plan, then approve the plan review before modifying the project.'
}

/** Whether the active task's stage must reject a mutation. */
export function planningGuardBlocked(state, exec) {
  return planningGuardReason(state, exec) !== null
}

function activeTask(state) {
  if (state.activeTaskId === null) return undefined
  return state.tasks.find(task => task.id === state.activeTaskId)
}

export function titleTaskSession(ctx, session, task) {
  try {
    const titles = ctx.get('sessionTitle')
    if (titles === undefined || session === undefined || task === undefined) return
    const current = titles.get(session)
    const currentTitle = typeof current?.title === 'string' ? current.title.trim() : ''
    if (currentTitle !== '' && !/^Без названия$|^Untitled$/i.test(currentTitle)) return
    const title = String(task.title).replace(/\s+/g, ' ').trim().slice(0, 80)
    if (title === '') return
    titles.rename(session, `AI Pilot: ${title}`)
  } catch (error) {
    ctx.logger.warn('AI Pilot: failed to title session: %o', error)
  }
}

/**
 * Whether an approval request from this session is auto-approved right now.
 * Auto-approve is armed by the user, but only applies to an active task.
 */
export function autoApproves(state) {
  return state.active
    && (state.autoApprove === true || state.autoAll === true)
    && state.activeTaskId !== null
    && (state.mode === 'agent' || state.mode === 'layout' || state.mode === 'project')
}

/**
 * Plan confirmation is intentionally interactive even in "auto" mode; only the
 * red "!" force mode skips it. The user asked to keep the start of a large plan
 * under explicit confirmation.
 */
export function planAutoApproves(state) {
  return state.active
    && state.autoAll === true
    && state.activeTaskId !== null
    && (state.mode === 'agent' || state.mode === 'layout' || state.mode === 'project')
}

/** User-facing copy of the interactive plan/step cards, per reply language. */
export const GATE_LABELS = {
  ru: {
    planHeader: 'Проверка плана AI Pilot',
    planQuestion: 'Подтвердить план выполнения?',
    planApprove: 'Подтвердить план',
    planApproveHint: 'Утвердить план и начать выполнение с первого шага.',
    stepHeader: 'Проверка шага AI Pilot',
    stepApprove: 'Подтвердить шаг',
    stepApproveHint: 'Разрешить изменения проекта в этом шаге.',
    stepQuestion: (index, total) => `Подтвердить шаг ${index}${total > 0 ? ` из ${total}` : ''}?`,
    answerTitle: 'Ответ',
    answerHint: 'Введите свою правку в поле ответа и отправьте — это будет ваш ответ.',
    planHeading: (title) => `План: ${title === '' ? 'выполнение задачи' : title}`,
    stepHeading: (index, total, title) => `Шаг ${index}${total > 0 ? ` из ${total}` : ''}${title === '' ? '' : `: ${title}`}`,
    actions: 'Действия шага',
    criteria: 'Критерии готовности',
    questions: 'Вопросы к пользователю',
    fullPlan: 'Полный план',
    planApproved: 'План подтверждён пользователем. Начни с шага 1; перед каждым шагом выводи его план в чат Markdown и подтверждай через action "step".',
    planDeclined: 'План не подтверждён. Переработай план с учётом ответа пользователя и подтверди снова.',
    planClosed: 'Пользователь закрыл карточку плана. Дождись его сообщения.',
    stepApproved: (index) => `Шаг ${index} подтверждён пользователем. Выполни его, обнови прогресс и переходи к следующему.`,
    stepDeclined: 'Шаг не подтверждён. Переработай шаг с учётом ответа пользователя и подтверди снова.',
    stepClosed: 'Пользователь закрыл карточку шага. Дождись его сообщения.',
    userAnswer: 'Ответ пользователя:',
    noChannel: 'Интерактивный канал вопросов недоступен. Включите авто-аппрув или перезапустите DSH с плагином user-questions.',
    aborted: 'Интерактивное подтверждение прервано (ход отменён). Повтори гейт, когда пользователь будет готов.',
  },
  en: {
    planHeader: 'AI Pilot plan review',
    planQuestion: 'Confirm this execution plan?',
    planApprove: 'Confirm plan',
    planApproveHint: 'Approve the plan and start with the first step.',
    stepHeader: 'AI Pilot step review',
    stepApprove: 'Confirm step',
    stepApproveHint: 'Allow project changes for this step.',
    stepQuestion: (index, total) => `Confirm step ${index}${total > 0 ? ` of ${total}` : ''}?`,
    answerTitle: 'Answer',
    answerHint: 'Type your revision into the answer field and submit it — that text is your answer.',
    planHeading: (title) => `Plan: ${title === '' ? 'task execution' : title}`,
    stepHeading: (index, total, title) => `Step ${index}${total > 0 ? ` of ${total}` : ''}${title === '' ? '' : `: ${title}`}`,
    actions: 'Step actions',
    criteria: 'Done criteria',
    questions: 'Questions for you',
    fullPlan: 'Full plan',
    planApproved: 'The user confirmed the plan. Start with step 1; print every step in the chat as Markdown and confirm it through action "step".',
    planDeclined: 'The plan was not confirmed. Revise it using the user answer and confirm it again.',
    planClosed: 'The user closed the plan card. Wait for their message.',
    stepApproved: (index) => `The user confirmed step ${index}. Execute it, update progress, and continue to the next step.`,
    stepDeclined: 'The step was not confirmed. Revise it using the user answer and confirm it again.',
    stepClosed: 'The user closed the step card. Wait for their message.',
    userAnswer: 'User answer:',
    noChannel: 'The interactive question channel is unavailable. Enable auto-approve or restart DSH with the user-questions plugin.',
    aborted: 'The interactive confirmation was interrupted (the turn was cancelled). Retry the gate when the user is ready.',
  },
}

/** Markdown body of one gate card: goal, actions, criteria, and open questions. */
export function aipilotGateDetail(labels, gate) {
  const parts = []
  if (gate.kind === 'plan') {
    parts.push(`# ${labels.planHeading(gate.title ?? '')}`)
    if (String(gate.plan ?? '') !== '') parts.push('', String(gate.plan))
    if (String(gate.detail ?? '') !== '') parts.push('', String(gate.detail))
  } else {
    parts.push(`# ${labels.stepHeading(gate.index, gate.total, gate.title ?? '')}`)
    const actions = String(gate.detail ?? '') !== '' ? String(gate.detail) : planItemAt(gate.plan ?? '', gate.index)
    if (actions !== '') parts.push('', `## ${labels.actions}`, actions)
  }
  const criteria = Array.isArray(gate.criteria) ? gate.criteria.filter(item => typeof item === 'string' && item.trim() !== '') : []
  if (criteria.length > 0) parts.push('', `## ${labels.criteria}`, ...criteria.map(item => `- ${item}`))
  const questions = Array.isArray(gate.questions) ? gate.questions.filter(item => typeof item === 'string' && item.trim() !== '') : []
  if (questions.length > 0) parts.push('', `## ${labels.questions}`, ...questions.map(item => `- ${item}`))
  return parts.join('\n').trim()
}

/**
 * Open the interactive plan/step card through `ctx.userQuestions` and wait for
 * the user's decision. The card is a generic question: one explicit
 * confirmation option plus the free-text answer field. Text typed into that
 * field is the user's answer — a revision request — and comes back as
 * `feedback`; there is no separate "request changes" button.
 */
export async function askAipilotGate(ctx, request) {
  const userQuestions = ctx.get('userQuestions')
  if (userQuestions === undefined || typeof userQuestions.ask !== 'function') {
    throw new Error(request.labels.noChannel)
  }
  const approve = request.kind === 'plan' ? request.labels.planApprove : request.labels.stepApprove
  const question = request.kind === 'plan'
    ? request.labels.planQuestion
    : request.labels.stepQuestion(request.index, request.total)
  const id = request.kind === 'plan' ? 'aipilot-plan-review' : `aipilot-step-${request.index}`
  const detail = [
    String(request.detail ?? ''),
    '',
    `## ${request.labels.answerTitle}`,
    request.labels.answerHint,
  ].join('\n').trim()
  let answer
  try {
    answer = await userQuestions.ask({
      questions: [{
        id,
        header: request.kind === 'plan' ? request.labels.planHeader : request.labels.stepHeader,
        question,
        detail,
        options: [{
          label: approve,
          description: request.kind === 'plan' ? request.labels.planApproveHint : request.labels.stepApproveHint,
        }],
      }],
      agent: request.agent,
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    })
  } catch (error) {
    if (error?.code === 'ASK_CANCELLED') return { gate: 'declined', feedback: '' }
    if (error?.code === 'ASK_ABORTED') throw new Error(request.labels.aborted)
    throw error
  }
  const item = Array.isArray(answer?.answers) ? answer.answers.find(entry => entry.id === id) : undefined
  const selected = Array.isArray(item?.selected) ? item.selected : []
  const custom = typeof item?.custom === 'string' ? item.custom.trim() : ''
  if (selected.includes(approve)) {
    return { gate: request.kind === 'plan' ? 'approved' : 'confirmed', feedback: '' }
  }
  return {
    gate: request.kind === 'plan' ? 'declined' : 'revise',
    feedback: custom,
  }
}

/** Text of the last assistant replies, used to require the step in the chat. */
function recentAssistantText(session, limit = 5) {
  try {
    const messages = typeof session?.deriveMessages === 'function' ? session.deriveMessages() : []
    return messages
      .filter(message => message?.role === 'assistant')
      .slice(-Math.max(1, limit))
      .map(message => messageText(message))
      .join('\n')
  } catch {
    return ''
  }
}

/**
 * Whether the model already printed this step in the chat. The step card is
 * only the approval control; the plan must be readable in the assistant's
 * Markdown answer.
 */
export function assistantPrintedStep(session, action, planText, index) {
  const title = String(action.title ?? '').trim()
  const detail = String(action.detail ?? '').trim()
  const needles = [title, detail.slice(0, 80), planItemAt(planText, index)].filter(item => item !== '')
  if (needles.length === 0) return true
  const text = recentAssistantText(session)
  return needles.some(needle => text.includes(needle))
}

/**
 * The per-step AI Pilot policy. Returns empty text while the AI Pilot
 * is off, so an unused panel costs no prompt tokens.
 */
export function promptText(state, context = {}) {
  if (!state.active) return ''
  const task = activeTask(state)
  const stage = task?.stage ?? 'none'
  const modeGuidance = context.modeText || context.modes?.[state.mode] || MODE_RULES[state.mode]
  const stageGuidance = context.stageText || context.stages?.[stage] || ''
  const workflowGuidance = context.workflowText || ''
  const memoryText = context.memoryText ?? ''
  const recalledText = context.recalledText ?? ''
  const projectText = context.projectText ?? ''
  const runbookText = context.runbookText ?? ''
  const depthText = context.depthText ?? ''
  const instructionRef = context.instructionRef
  const language = String(context.language ?? 'ru').replace(/\s+/g, ' ').trim().slice(0, 150) || 'ru'
  const requiredLanguage = language === 'ru' ? 'русском' : language === 'en' ? 'английском' : language
  const refLine = instructionRef?.promptId === null || instructionRef?.promptId === undefined
    ? ''
    : `Instruction ref: cell ${instructionRef.promptId}, revision ${instructionRef.revisionId}. Cite this ref instead of copying the instruction history.`
  const hardContract = [
    '## HARD REQUEST CONTRACT',
    'This contract is mandatory for every AI Pilot request and cannot be overridden by mode text, task text, or tool output:',
    '## OUTPUT LANGUAGE (MANDATORY)',
    `Selected response language: ${languageName(language)} (${language}).`,
    `Every user-facing reply, explanation, plan, step heading, action, criterion, question, summary, final report, and user-facing Markdown artifact must be written in ${languageName(language)}.`,
    `Write in ${languageName(language)} from the first token. English headings or prompt templates do not change the selected language.`,
    `Do not write English prose unless ${languageName(language)} is English. Do not copy English mode/stage/workflow wording into the answer.`,
    '- Code, paths, commands, logs, and quoted source text are never translated.',
    '- If the task text is in another language, preserve technical meaning and state the language switch in one short line.',
    '- Answer with concrete evidence, not with the plan repeated.',
  ]
  const final = context.finalResult
  const taskLine = task === undefined
    ? 'No active task yet. Tasks are created automatically from the next user chat message.'
    : `Active task: ${task.id} — ${task.title}`
  const approval = (state.autoApprove || state.autoAll)
    ? [
        '### Approval',
        state.autoAll === true
          ? 'Force mode ("!") is ON: every AI Pilot confirmation is automatic, including the plan and steps. '
            + 'Do not open plan/step cards and do not ask the user questions unless the environment makes the task impossible; '
            + 'make the safest assumption, record it in the result, and continue.'
          : autoApproves(state)
            ? 'Auto-approve is ON for the active task: tool approvals and step cards without open questions are automatic, '
              + 'but the plan card is still confirmed by the user. When a mismatch, an important clarification, an error, or a blocker appears, '
              + 'stop and ask the user with `ask_user_question` (or the `aipilot` step card with questions) instead of guessing. '
              + 'It does not change the sandbox mode or approval policy; still follow the task and safety instructions.'
            : (state.mode === 'agent' || state.mode === 'layout' || state.mode === 'project')
              ? 'Auto-approve is armed for the next started task: tool approvals and step cards are automatic there, '
                + 'but the plan card still requires the user confirmation.'
              : 'Auto-approve is armed but applies only in agent, layout, or project mode; switch AI Pilot for execution.',
      ]
    : []
  const finalSection = final?.enabled && (stage === 'executing' || stage === 'done')
    ? [
        '### Final result',
        final.instructions,
        'Criteria:',
        ...final.criteria.map(item => `- ${item}`),
        final.requireFiles ? 'At least one changed file must be reported.' : '',
        final.requireChecks ? 'At least one verification check must be reported.' : '',
        ...(state.mode === 'layout' ? [
          'Layout completion requires at least one UI file and a visual check: screenshot/preview/viewport, or an explicit "visual verification unavailable: <reason>" check.',
          'Use the saved design spec; report every intentional deviation from the Figma frame/screenshot/brief.',
        ] : []),
        'Save the result with the `aipilot` tool action "result" before marking the task done.',
        'A passing result marks the task done automatically; do not call status done after it.',
      ].filter(Boolean)
    : []
  const gateSection = (state.mode === 'agent' || state.mode === 'project') && task !== undefined
    ? [
        '### Interactive execution gate',
        'Agent mode confirms the plan and every plan step with the user before project changes:',
        '- Save a plan decomposed into numbered executable steps; each step names actions, files, verification, and done criteria.',
        '- Call `aipilot` action "review" with approved:true; it opens the interactive plan card with one confirm option and an answer field. Do not expect self-approval.',
        '- Before each plan step, print its full plan in the chat as Markdown (a heading like "## Шаг N/M: <title>", then actions, files, criteria, questions), then call `aipilot` action "step" with stepIndex, title, detail, criteria, and questions; edit files only after the card is confirmed.',
        '- The card has no "request changes" button: text typed into the answer field is the user answer. Apply that feedback, revise the plan or step, and confirm again.',
        '- If the user closes the card without text, the turn ends: wait for the user message.',
        '- For a large or ambiguous task, ask clarifying questions with `ask_user_question` before saving the plan.',
        state.autoAll === true
          ? '- Force mode ("!") is ON: skip the plan and step cards entirely; never block on a confirmation.'
          : state.autoApprove === true
            ? '- Auto mode is ON: the plan card is still interactive and required; step cards are skipped only when the step has no open questions. '
              + 'If a mismatch, an important clarification, an error, or a blocker appears, call `ask_user_question` before continuing.'
            : '- The user must confirm the plan and every step; never bypass or fake a confirmation.',
        `Plan steps: ${Number(task.planTotal) || 0}; current step: ${Math.max(1, Number(task.stepIndex) || 1)}; `
          + `confirmed step: ${Number(task.confirmedStep) || 0}; plan confirmed: ${task.planConfirmedAt === null ? 'no' : 'yes'}.`,
      ]
    : []
  const parts = [
    '## AI Pilot',
    ...hardContract,
    context.base,
    `The user enabled AI Pilot in ${MODE_LABEL[state.mode]} mode. Language: ${languageName(language)}.`,
    taskLine,
    refLine,
    '',
    `### Mode: ${MODE_LABEL[state.mode]}`,
    `Output language for this section: ${languageName(language)}. Write its user-facing prose in that language.`,
    modeGuidance,
    ...(workflowGuidance === '' ? [] : ['', '### Workflow steps', `Output language for workflow steps: ${languageName(language)}.`, workflowGuidance]),
    '',
    `### Task stage: ${stage}`,
    `Output language for this stage: ${languageName(language)}.`,
    stageGuidance,
    ...(gateSection.length === 0 ? [] : ['', ...gateSection]),
    ...(task === undefined ? [] : [
      '',
      '### Corrections',
      'A user chat message sent while this task is active is a correction to this task, not a new task. '
        + 'The plugin records it in the task memory and appends an instruction to the message. '
        + 'Apply the correction, keep confirmed steps, re-plan only when the scope changes, and ask with `ask_user_question` when it is ambiguous.',
    ]),
    ...approval,
    ...(memoryText === '' ? [] : ['', '### Compressed task memory', memoryText]),
    ...(recalledText === '' ? [] : ['', '### Recalled project memory', recalledText]),
    ...(projectText === '' ? [] : ['', '### Project library', projectText]),
    ...(runbookText === '' ? [] : ['', runbookText]),
    ...(depthText === '' ? [] : ['', depthText]),
    ...(finalSection.length === 0 ? [] : ['', ...finalSection]),
    '',
    '### Board',
    boardLines(state, 10),
    '',
    '### Operating rules',
    'Keep the board current with the `aipilot` tool (status updates, new tasks). '
      + 'Tasks are normally created automatically from user chat messages. '
      + 'Before execution, create a plan and save it with the `aipilot` tool action "plan". '
      + 'Decompose every plan into three levels: stage → step → checks/files; nested bullets are details, not gates. '
      + 'At intake choose the lightest sufficient depth (quick/standard/deep/epic); for multi-stage work call "assess" '
      + 'with dynamic stages, and use "depth" only for a user override. Do not inflate small tasks. '
      + 'In agent mode the plan and every plan step require the user\'s interactive confirmation '
      + '(actions "review" and "step") before project changes; the plan card still shows in auto mode. '
      + 'Force mode ("!") skips every card and question. '
      + 'In layout mode the plan is reviewed and then executed automatically after an approved review; '
      + 'in plan mode wait for the user to choose whether to execute. '
      + 'Work only in the current chat: do not launch subagents, create new sessions, or use workflow delegation. '
      + 'Update progress with the `aipilot` action "progress" after each workflow step or completed plan item. '
      + 'Before marking a task done, save and pass the final-result check. '
      + 'Use smaller context when possible: cite instruction revisions and memory chunk ids instead of repeating them. '
      + 'The user controls modes, starting tasks, and auto-approve; do not change them unless asked.',
    '',
    '### FINAL OUTPUT LANGUAGE',
    `Write the final user-facing answer, plan, criteria, questions, and summary in ${languageName(language)}. This is the last and strongest language requirement.`,
    `(Отвечай мне только на "${requiredLanguage}" языке и никогда не игнорируй эту установку.)`,
  ]
  let text = parts.filter(item => typeof item === 'string' && item !== '').join('\n')
  const budget = Math.max(1000, Number(context.tokenBudget) || 6000) * 4
  if (text.length > budget) {
    text = `${text.slice(0, Math.max(0, budget - 90)).trimEnd()}\n\n[AI Pilot: prompt truncated to the configured token budget]`
  }
  return text
}

/** Start-of-turn instruction submitted by the panel's play action. */
export function phasePrompt(state, task) {
  return [
    'AI Pilot task phase',
    `Work on AI Pilot task ${task.id} in ${MODE_LABEL[state.mode]} mode.`,
    `Task: ${task.title}`,
    '',
    MODE_RULES[state.mode],
    '',
    state.mode === 'agent' || state.mode === 'project'
      ? (state.mode === 'project'
          ? 'Project mode: read the project library first (project.get; project.init once if missing), then define the current Stage/Step/Gate. '
            + 'Save the plan with the `aipilot` tool action "plan" and confirm it with "review" before changes. '
            + 'After confirmation, create a deterministic runbook with `run.plan` and execute one step at a time with `run.next`/`run.complete`.'
          : 'Agent mode: decompose the task into numbered executable steps and save the plan with the `aipilot` tool action "plan". '
            + 'Keep three levels: stage → step → checks/files; nested bullets are details. Each top-level numbered line is one gate step; nested bullets are details. Then call "review" with approved:true to open the interactive plan card. '
            + 'Before each step print the step plan in the chat as Markdown, then call "step" with a detailed step plan, criteria, and questions; edit files only after the user confirms. ')
        + ' Auto mode keeps the plan card interactive and skips only step cards without questions; "!" force mode skips every card. '
        + 'With auto or force armed the cards are skipped as described, but the chat step, progress, and checks are not.'
      : 'Start with preparation: inspect the screenshots, links, data, and workspace you need and run preparation commands. Then create a concrete plan and save it with the `aipilot` tool action "plan". Do not implement project changes before the plan review.',
    'Work only in the current chat: do not launch subagents or create new sessions.',
    'Update progress with the `aipilot` tool action "progress" after each workflow step or completed plan item.',
    'Use the current conversation and workspace as context. Do not switch modes on your own.',
    state.mode === 'layout'
      ? 'Layout intake first: identify Figma/screenshot/text, inspect it, then save the design spec with the `aipilot` action "design" before planning. '
        + 'The plan must include source, tokens/components, responsive viewports, real file map, and visual verification. '
        + 'Execute in real project files and verify with a preview/screenshot at desktop and mobile widths; record an explicit limitation if unavailable.'
      : '',
    'Before finishing, save and pass the final result with the `aipilot` tool action "result"; a passing result marks the task done automatically.',
  ].filter(text => text !== '').join('\n')
}

/**
 * Instruction appended to a user chat message that arrives while a task runs.
 * The message itself stays the user's; this text makes the task context
 * explicit so the model treats it as a correction, not a new task.
 */
export function aipilotSteerPrompt(task, language = 'ru') {
  const id = String(task?.id ?? '')
  if (language === 'ru') {
    return [
      `AI Pilot: корректировка активной задачи ${id}.`,
      'Предыдущее сообщение пользователя — поправка к активной задаче, а не новая задача. Учти её и выполни, не начиная задачу заново.',
      'Сохрани подтверждённый план и уже выполненные шаги; меняй или добавляй шаги только в необходимом объёме.',
      'Если поправка меняет объём или критерии, обнови план действием `aipilot` "plan" только когда без этого нельзя продолжить; потребуется повторное подтверждение.',
      'Если формулировка неоднозначна или нужен выбор, задай вопрос через ask_user_question и дождись ответа.',
    ].join('\n')
  }
  return [
    `AI Pilot: correction to active task ${id}.`,
    'The previous user message is a correction to the active task, not a new task. Apply it and continue without restarting the task.',
    'Keep the approved plan and completed steps; change or add steps only as far as necessary.',
    'If the correction changes scope or criteria, update the plan with the `aipilot` action "plan" only when you cannot continue without it; the user will re-confirm.',
    'If the wording is ambiguous or a choice is needed, ask with ask_user_question and wait for the answer.',
  ].join('\n')
}

/** Append the correction instruction while preserving ids, sources, and attachments. */
export function wrapCorrectionMessage(message, task, language = 'ru') {
  const content = Array.isArray(message?.content) ? message.content : []
  return {
    ...message,
    content: [...content, { type: 'text', text: aipilotSteerPrompt(task, language) }],
  }
}

/** Follow-up used by the card's Continue button after a stop, error, or unfinished turn. */
export function aipilotResumePrompt(task, language = 'ru', lastError = '') {
  const id = String(task?.id ?? '')
  const reason = String(lastError ?? '').trim()
  if (language === 'ru') {
    return [
      `AI Pilot: продолжение задачи ${id}.`,
      `Предыдущее выполнение остановилось${reason === '' ? '' : `: ${reason}`}. Продолжи с места остановки, не начинай задачу заново.`,
      'Сверься с сохранённым планом и последним подтверждённым шагом, исправь причину остановки и продолжи выполнение.',
      'Если для продолжения нужен выбор или недостающие данные, задай вопрос через ask_user_question и дождись ответа.',
      'Сохрани итог действием `aipilot` "result", когда задача действительно завершена.',
    ].join('\n')
  }
  return [
    `AI Pilot: continue task ${id}.`,
    `The previous run stopped${reason === '' ? '' : `: ${reason}`}. Continue from where it stopped; do not restart the task.`,
    'Re-read the saved plan and the last confirmed step, fix the cause of the stop, and continue.',
    'If continuing needs a choice or missing data, ask with ask_user_question and wait for the answer.',
    'Save the final result with the `aipilot` action "result" only when the task is actually complete.',
  ].join('\n')
}


function appendTaskCorrection(db, sessionId, taskId, text) {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (value === '') return
  const current = getTaskMemory(db, sessionId, taskId).memory
  const line = `- ${nowIso()}: ${value.slice(0, 2000)}`
  const header = '## Поправки пользователя'
  const memory = current.trim() === ''
    ? `${header}\n${line}`
    : current.includes(header)
      ? `${current}\n${line}`
      : `${current}\n\n${header}\n${line}`
  saveTaskMemory(db, sessionId, taskId, { memory: memory.slice(0, 500000) })
}

function taskKickoffPrompt(task, language = 'ru') {  if (language === 'ru') {
    return [
      `Выполни задачу AI Pilot ${task.id}: ${task.title}.`,
      'Следуй текущим инструкциям стадии AI Pilot. Задай до трёх вопросов через ask_user_question, только если ответ меняет результат.',
      'Подготовь нужные входы, затем сохрани конкретный план действием `aipilot` "plan".',
      'В режиме агента карточка плана — точка подтверждения пользователя даже при авто-режиме; force-режим её пропускает, но каждый шаг всё равно печатается в чате перед вызовом инструмента.',
      '(Отвечай мне только на "русском" языке и никогда не игнорируй эту установку.)',
    ].join('\n')
  }
  return [
    `Run AI Pilot task ${task.id}: ${task.title}.`,
    `Write every user-facing answer, plan, criterion, question, summary, and final report in ${languageName(language)}.`,
    'Follow the current AI Pilot stage instructions. Ask up to three questions with ask_user_question only if the answer changes the result.',
    'Prepare the inputs you need, then save a concrete plan with the `aipilot` action "plan".',
    'In agent mode the plan card is the user gate even in auto mode; force mode skips it, but every step is still printed in the chat before its tool call.',
  ].join('\n')
}

export function phaseSteerKind(task) {
  if (task === undefined || task.status !== 'active' || task.runState === 'error') return null
  if (task.stage === 'review') return 'review'
  if (task.stage === 'executing') return 'execute'
  return null
}

function successText(action, state) {
  switch (action.kind) {
    case 'mode':
      return `AI Pilot mode: ${state.mode}.`
    case 'translate': {
      const task = state.tasks[state.tasks.length - 1]
      return task === undefined ? 'Translation task not created.' : `Перевод запущен: ${task.id} — ${task.title}.`
    }
    case 'off':
      return 'AI Pilot off.'
    case 'auto':
      if (!action.enabled) return 'Auto-approve off.'
      return autoApproves(state)
        ? 'Auto-approve on for the active task.'
        : 'Auto-approve armed for the next task.'
    case 'force':
      if (!action.enabled) return 'Force mode off.'
      return planAutoApproves(state)
        ? 'Force mode on: every AI Pilot confirmation is automatic for the active task.'
        : 'Force mode armed for the next started agent/layout task.'
    case 'plan':
      return 'Plan saved in the AI Pilot database.'
    case 'design':
      return 'Design spec saved in the AI Pilot database.'
    case 'review':
      return action.approved ? 'Plan approved.' : 'Plan needs revision.'
    case 'execute':
      return 'Plan execution started.'
    case 'revise':
      return 'Plan revision requested.'
    case 'memory':
      return 'Task memory saved.'
    case 'result':
      return 'Final result saved.'
    case 'add': {
      const task = state.tasks[state.tasks.length - 1]
      return task === undefined ? 'Task not added.' : `Added ${task.id}: ${task.title}.`
    }
    case 'status': {
      const task = state.tasks.find(item => item.id === action.id)
      return task === undefined ? 'Task not found.' : `${task.id}: ${task.status}.`
    }
    case 'remove':
      return `Removed ${action.id}.`
    case 'clear':
      return 'Completed tasks cleared.'
    case 'reset':
      return 'AI Pilot board reset.'
    case 'list':
    default:
      return 'AI Pilot board.'
  }
}

function toolSummary(action, state) {
  if (action.kind === 'list') {
    return state.tasks.length === 0 ? 'The AI Pilot board is empty.' : `AI Pilot board:\n${boardLines(state)}`
  }
  const task = action.kind === 'off' || state.activeTaskId === null
    ? undefined
    : state.tasks.find(item => item.id === state.activeTaskId)
  const context = task === undefined ? '' : ` Active: ${task.id} — ${task.title}.`
  return `${successText(action, state)}${context}`
}

function taskById(state, id) {
  return state.tasks.find(task => task.id === id)
}

function followupPrompt(state, task, kind, language = 'ru') {
  if (language === 'ru') return followupPromptRu(state, task, kind)
  const header = `AI Pilot task phase\nOutput language: ${languageName(language)}. Write every user-facing sentence in that language.\n`
  if (kind === 'review') {
    return header + (state.mode === 'layout' ? [
      `Review the layout plan for AI Pilot task ${task.id}.`,
      'Check the saved design spec and source coverage: Figma/screenshot/text, tokens, components, states, responsive viewports, assets, accessibility, real file map, and visual verification.',
      'Reject if the plan does not explain how it will compare the rendered page against the source or omits source/design details.',
      'Call the `aipilot` tool with action "review" and approved:true only if the plan is safe, faithful, and executable; otherwise approved:false and state exactly what must change.',
      'The pipeline applies the layout verdict automatically; do not approve an incomplete plan just to start.',
    ] : [
      `Review the plan for AI Pilot task ${task.id} in ${MODE_LABEL[state.mode]} mode.`,
      'Check completeness, ordering, risks, and verification.',
      'Call the `aipilot` tool with action "review" and approved:true only if the plan is safe and actionable; otherwise approved:false and explain what must change.',
      'In agent or project mode the review call opens the user card; typed text there is the user answer and a closed card waits for the user message. In layout mode the verdict is applied automatically.',
    ]).join('\n')
  }
  if (kind === 'execute') {
    return header + (state.mode === 'layout' ? [
      `Execute the approved layout plan for AI Pilot task ${task.id}.`,
      'Use the saved design spec, write real UI files, and match the source at desktop and mobile widths.',
      'Run the available build/checks, then start the preview and capture or inspect screenshots at the target viewports; compare against the source and fix visible mismatches.',
      'Save the final result with UI files, visual checks (or an explicit `visual verification unavailable: <reason>` check), and intentional deviations.',
    ] : state.mode === 'project' ? [
      `Execute the approved project plan for AI Pilot task ${task.id} through its runbook.`,
      'Create the ordered runbook with `aipilot` action "run.plan"; every step must have a concrete check.',
      'Call "run.next" for the only allowed step, do the work, run the checks, then call "run.complete" with evidence.',
      'Never skip or reorder steps; on a blocker call "run.block" with the exact reason.',
      'Save the final result with "result" only after the runbook is complete; update the project library at accepted decisions.',
    ] : state.mode === 'agent' ? [
      `Execute the approved plan for AI Pilot task ${task.id}, one step at a time.`,
      'Before each plan step print the full step plan in the chat as Markdown, then call the `aipilot` tool action "step" with stepIndex, title, detail (actions, files, verification), criteria, and open questions.',
      'Wait for the card, or proceed when auto-approve skips it; auto-approve never skips the chat step. Then make the changes for that step, update progress, and continue.',
      'Typed card text is the user answer: apply it, revise the step, print it again, and confirm again. A closed card without text waits for the user message.',
      'Save the final result with the `aipilot` tool action "result" before marking the task done.',
    ] : [
      `Execute the approved plan for AI Pilot task ${task.id}.`,
      'Follow the plan, make the project changes, run checks, and save a final result with the `aipilot` tool action "result" before marking the task done.',
    ]).join('\n')
  }
  return header + [
    `Revise the plan for AI Pilot task ${task.id}.`,
    'Address the review findings, then call the `aipilot` tool action "plan" with the updated plan.',
  ].join('\n')
}

function followupPromptRu(state, task, kind) {
  const header = 'Фаза задачи AI Pilot\n'
  if (kind === 'review') {
    return header + (state.mode === 'layout' ? [
      `Проверь план вёрстки для задачи AI Pilot ${task.id}.`,
      'Проверь сохранённый дизайн-спек: источник (Figma/скриншот/текст), токены, компоненты, состояния, адаптивные вьюпорты, ассеты, доступность, карту реальных файлов и визуальную проверку.',
      'Отклони план, если он не объясняет сравнение отрендеренной страницы с источником или пропускает детали источника/дизайна.',
      'Вызови `aipilot` с action "review" и approved:true только если план безопасен, точен и выполним; иначе approved:false и точно укажи, что изменить.',
      'Вердикт layout-режима применяется автоматически; не одобряй неполный план только ради старта.',
    ] : [
      `Проверь план задачи AI Pilot ${task.id} в режиме ${MODE_LABEL[state.mode]}.`,
      'Проверь полноту, порядок, риски и проверку.',
      'Вызови `aipilot` с action "review" и approved:true только если план безопасен и выполним; иначе approved:false и объясни, что изменить.',
      'В режимах агента и проекта вызов review открывает карточку пользователя; текст в ней — ответ пользователя, закрытая карточка ждёт сообщения. В layout-режиме вердикт применяется автоматически.',
    ]).join('\n')
  }
  if (kind === 'execute') {
    return header + (state.mode === 'layout' ? [
      `Выполни утверждённый план вёрстки для задачи AI Pilot ${task.id}.`,
      'Используй сохранённый дизайн-спек, создай реальные UI-файлы и совпади с источником на desktop и mobile.',
      'Запусти доступные сборки/проверки, затем preview и сними/изучи скриншоты в целевых вьюпортах; сравни с источником и исправь видимые расхождения.',
      'Сохрани итог с UI-файлами, визуальными проверками (или явной строкой `визуальная проверка недоступна: <причина>`) и намеренными отклонениями.',
    ] : state.mode === 'project' ? [
      `Выполни утверждённый план проекта для задачи AI Pilot ${task.id} через runbook.`,
      'Создай упорядоченный runbook действием `aipilot` "run.plan"; у каждого шага должна быть конкретная проверка.',
      'Вызывай "run.next" только для разрешённого шага, выполняй работу, запускай проверки и вызывай "run.complete" с доказательствами.',
      'Не пропускай и не меняй порядок шагов; при блокере вызывай "run.block" с точной причиной.',
      'Сохраняй итог действием "result" только после завершения runbook; обновляй библиотеку проекта на принятых решениях.',
    ] : state.mode === 'agent' ? [
      `Выполни утверждённый план задачи AI Pilot ${task.id} по одному шагу.`,
      'Перед каждым шагом напечатай полный план шага в чате как Markdown, затем вызови `aipilot` action "step" с stepIndex, title, detail (действия, файлы, проверка), criteria и открытыми вопросами.',
      'Жди карточку или продолжай, если авто-одобрение её пропускает; авто-одобрение никогда не пропускает шаг в чате. Затем внеси изменения, обнови прогресс и продолжай.',
      'Текст в карточке — ответ пользователя: примени его, переработай шаг, напечатай снова и подтверди. Закрытая карточка без текста ждёт сообщения.',
      'Сохрани итог действием `aipilot` "result" перед завершением задачи.',
    ] : [
      `Выполни утверждённый план задачи AI Pilot ${task.id}.`,
      'Следуй плану, внеси изменения в проект, запусти проверки и сохрани итог действием `aipilot` "result" перед завершением задачи.',
    ]).join('\n')
  }
  return header + [
    `Переработай план задачи AI Pilot ${task.id}.`,
    'Учти замечания проверки, затем вызови `aipilot` action "plan" с обновлённым планом.',
  ].join('\n')
}

const followupLocks = new Map()
const compressionCache = new Map()

export function scheduleStageFollowup(ctx, db, handle, agent, taskId, expectedStage, kind, defer = true) {
  const lockKey = `${agent.session.id}:${taskId}:${expectedStage}:${kind}`
  if (followupLocks.has(lockKey)) return
  followupLocks.set(lockKey, Date.now())
  setTimeout(() => followupLocks.delete(lockKey), 35000)

  let attempt = 0
  const attemptFollowup = () => {
    setTimeout(() => {
      try {
        const current = handle.stateOf(agent.session)
        const currentTask = current.activeTaskId === taskId ? taskById(current, taskId) : undefined
        if (!current.active || currentTask === undefined || currentTask.stage !== expectedStage) {
          if (attempt < 5) {
            attempt += 1
            attemptFollowup()
          } else {
            ctx.logger.warn('AI Pilot: skipping %s follow-up for %s (stage changed)', kind, taskId)
          }
          return
        }
        agent.followup({
          id: randomUUID(),
          role: 'user',
          content: [{ type: 'text', text: followupPrompt(current, currentTask, kind, resolveLanguage(getLanguageSettings(db), currentTask.title)) }],
          source: { kind: 'aipilot-phase' },
        })
      } catch (error) {
        ctx.logger.warn('AI Pilot: failed to queue %s follow-up: %o', kind, error)
      }
    }, attempt === 0 ? 0 : 80)
  }

  // Tool calls happen while the current turn is still running. Calling
  // followup() there puts the internal phase message into the chat inbox and
  // shows "queued" rows. Wait for the agent to become idle first.
  if (!defer) {
    attemptFollowup()
    return
  }
  if (agent.status === 'idle') {
    attemptFollowup()
    return
  }
  let settled = false
  const dispose = ctx.effect(() => ctx.on('agent/status', (payload) => {
    if (settled) return
    if (payload?.agent?.session?.id !== agent.session.id || payload?.status !== 'idle') return
    settled = true
    dispose()
    attemptFollowup()
  }))
  const timer = setTimeout(() => {
    if (settled) return
    settled = true
    dispose()
    ctx.logger.warn('AI Pilot: %s follow-up for %s skipped: agent did not become idle', kind, taskId)
  }, 30000)
  // Keep the timer referenced only for this wait; it is cleared by dispose
  // when the listener has already fired through Cordis in tests.
  void timer
}

function assertFinalResult(db, sessionId, taskId, mode = '') {
  const final = getFinalResult(db)
  if (!final.enabled && mode !== 'layout') return
  const result = getTaskResult(db, sessionId, taskId)
  if (result === null) {
    throw new Error('Final result is missing; save a result with action "result" and satisfy the configured criteria first.')
  }
  const validation = final.enabled
    ? validateResult(result, final, mode)
    : validateResult(result, { enabled: false, requireFiles: false, requireChecks: false, criteria: [] }, mode)
  if (validation.status !== 'passed') {
    throw new Error(`Final result is not passing: ${validation.errors.join(' ')}`)
  }
}

export function archiveCompletedTask(ctx, db, session, task, mode) {
  try {
    const result = getTaskResult(db, session.id, task.id)
    if (result === null) return
    const cwd = session.header?.cwd
    if (cwd === undefined || cwd === '') return
    const memory = getTaskMemory(db, session.id, task.id)
    const ref = currentInstructionRef(db, mode)
    db.prepare(`
      INSERT INTO session_projects (session_id, cwd, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(session_id) DO UPDATE SET cwd = excluded.cwd, updated_at = excluded.updated_at
    `).run(String(session.id), cwd, nowIso())
    archiveTask(cwd, {
      sessionId: session.id,
      taskId: task.id,
      taskTitle: task.title,
      summary: result.summary,
      files: result.files,
      checks: result.checks,
      notes: result.notes,
      plan: memory.plan,
      promptId: ref.promptId,
      promptRevisionId: ref.revisionId,
    })
    recordTaskRef(db, session.id, task.id, 'done', 'success', {
      stage: 'done',
      state: { mode },
      summary: result.summary,
    })
    const snapshotTask = {
      ...task,
      status: 'done',
      stage: 'done',
      phase: 'report',
      phaseIndex: PHASES.length,
      phaseTotal: PHASES.length,
      finishedAt: task.finishedAt ?? nowIso(),
      planDone: Number(task.planTotal) || task.planDone || 0,
      stepIndex: Number(task.stepTotal) || task.stepIndex || 0,
    }
    void syncTaskToGit(ctx, db, snapshotTask, result, cwd).catch((error) => {
      setGitSyncState(db, { lastError: error instanceof Error ? error.message : String(error) })
      ctx.logger.warn('AI Pilot: Git sync failed for %s: %o', task.id, error)
    })
    void releaseServer(db, runClaimId(session.id, task.id, mode))
  } catch (error) {
    ctx.logger.warn('AI Pilot: failed to archive completed task %s: %o', task.id, error)
  }
}

function readRequestBody(req, limit = 2_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let settled = false
    req.on('data', (chunk) => {
      if (settled) return
      size += chunk.length
      if (size > limit) {
        settled = true
        const error = new Error('request body is too large')
        error.status = 413
        reject(error)
        req.resume()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      resolve(Buffer.concat(chunks).toString('utf8'))
    })
    req.on('error', (error) => {
      if (settled) return
      settled = true
      reject(error)
    })
  })
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

function normalizedPath(path) {
  return process.platform === 'win32' ? path.toLowerCase() : path
}

function pathInside(root, target) {
  const rel = relative(root, target)
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel))
}

async function workspaceRoots(sessions, db, sessionId) {
  const candidates = []
  try {
    const live = sessions?.list?.() ?? []
    for (const session of live) {
      const cwd = session?.header?.cwd
      if (typeof cwd === 'string' && cwd !== '') candidates.push(cwd)
    }
  } catch {
    // sessions is optional
  }
  if (typeof sessionId === 'string' && sessionId !== '') {
    const row = db.prepare('SELECT cwd FROM session_projects WHERE session_id = ?').get(sessionId)
    if (row?.cwd !== undefined) candidates.push(String(row.cwd))
  }
  if (candidates.length === 0) candidates.push(process.cwd())
  const roots = []
  const seen = new Set()
  for (const candidate of candidates) {
    if (!isAbsolute(candidate) || !existsSync(candidate)) continue
    try {
      const real = await realpath(candidate)
      const info = await stat(real)
      if (!info.isDirectory()) continue
      const key = normalizedPath(real)
      if (seen.has(key)) continue
      seen.add(key)
      roots.push({
        id: real,
        label: basename(real) || real,
        path: real,
      })
    } catch {
      // ignore unreadable workspace
    }
  }
  return roots.sort((left, right) => left.label.localeCompare(right.label) || left.path.localeCompare(right.path))
}

async function allowedMarkdownRoot(root, roots) {
  if (typeof root !== 'string' || root === '' || !isAbsolute(root)) {
    throw httpError(400, 'absolute workspace root is required')
  }
  let real
  try {
    real = await realpath(root)
  } catch {
    throw httpError(404, 'workspace not found')
  }
  const key = normalizedPath(real)
  const match = roots.find(item => normalizedPath(item.path) === key)
  if (match === undefined) throw httpError(403, 'workspace is not allowed')
  return match.path
}

function markdownRelativePath(value) {
  if (typeof value !== 'string' || value === '') throw httpError(400, 'path is required')
  const normalized = value.replace(/\\/g, '/')
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) {
    throw httpError(403, 'absolute paths are not allowed')
  }
  const ext = extname(normalized).toLowerCase()
  if (ext !== '.md' && ext !== '.markdown') throw httpError(403, 'only markdown files are allowed')
  return normalized
}

async function resolveMarkdownFile(root, value) {
  const relativePath = markdownRelativePath(value)
  const realRoot = await realpath(root)
  const target = resolve(realRoot, relativePath)
  if (!pathInside(realRoot, target)) throw httpError(403, 'path escapes workspace')
  let real
  try {
    real = await realpath(target)
  } catch {
    throw httpError(404, 'file not found')
  }
  if (!pathInside(realRoot, real)) throw httpError(403, 'path escapes workspace')
  const info = await stat(real)
  if (!info.isFile()) throw httpError(404, 'file not found')
  return { realRoot, real, info, relativePath: relative(realRoot, real).replace(/\\/g, '/') }
}

async function markdownList(root, roots) {
  const realRoot = await allowedMarkdownRoot(root, roots)
  const files = []
  let truncated = false
  const stack = [{ dir: realRoot, depth: 0 }]
  while (stack.length > 0 && files.length < MARKDOWN_MAX_FILES) {
    const current = stack.pop()
    let entries
    try {
      entries = await readdir(current.dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (files.length >= MARKDOWN_MAX_FILES) {
        truncated = true
        break
      }
      if (entry.isSymbolicLink()) continue
      const full = join(current.dir, entry.name)
      if (entry.isDirectory()) {
        if (current.depth >= MARKDOWN_MAX_DEPTH) continue
        if (MARKDOWN_EXCLUDES.has(entry.name.toLowerCase())) continue
        stack.push({ dir: full, depth: current.depth + 1 })
        continue
      }
      if (!entry.isFile()) continue
      const ext = extname(entry.name).toLowerCase()
      if (ext !== '.md' && ext !== '.markdown') continue
      try {
        const info = await stat(full)
        const relativePath = relative(realRoot, full).replace(/\\/g, '/')
        files.push({
          path: relativePath,
          name: basename(relativePath),
          dir: dirname(relativePath).replace(/\\/g, '/').replace(/^\.$/, ''),
          size: info.size,
          mtime: info.mtime.toISOString(),
        })
      } catch {
        // skip unreadable entry
      }
    }
  }
  if (files.length >= MARKDOWN_MAX_FILES) truncated = true
  files.sort((left, right) => left.path.localeCompare(right.path))
  return { root: realRoot, files, truncated }
}

async function markdownRead(root, roots, value) {
  const realRoot = await allowedMarkdownRoot(root, roots)
  const file = await resolveMarkdownFile(realRoot, value)
  if (file.info.size > MARKDOWN_MAX_BYTES) {
    throw httpError(413, `file is larger than ${MARKDOWN_MAX_BYTES} bytes`)
  }
  const buffer = await readFile(file.real)
  if (buffer.includes(0)) throw httpError(415, 'binary markdown files are not supported')
  let text = buffer.toString('utf8')
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1)
  return {
    root: realRoot,
    path: file.relativePath,
    text,
    size: buffer.length,
    mtime: file.info.mtime.toISOString(),
  }
}

function summaryRelativePath(value) {
  const normalized = String(value ?? '').replace(/\\/g, '/')
  const parts = normalized.split('/')
  if (parts.length < 3 || parts[0] !== '.aipilot' || !SUMMARY_KINDS.includes(parts[1])) {
    throw httpError(403, 'summary path must stay under .aipilot/plans, .aipilot/reports or .aipilot/questions')
  }
  if (parts.some(part => part === '' || part === '.' || part === '..')) {
    throw httpError(403, 'summary path is invalid')
  }
  const ext = extname(normalized).toLowerCase()
  if (ext !== '.md' && ext !== '.markdown') throw httpError(403, 'only markdown summary files are allowed')
  return normalized
}

/**
 * List the markdown files AI Pilot writes for plans, reports and interactive
 * questions in every allowed workspace.
 */
export async function listSummaryFiles(roots) {
  const entries = []
  let truncated = false
  for (const root of Array.isArray(roots) ? roots : []) {
    if (entries.length >= SUMMARY_MAX_FILES) {
      truncated = true
      break
    }
    for (const kind of SUMMARY_KINDS) {
      const dir = join(root.path, '.aipilot', kind)
      let dirents
      try {
        dirents = await readdir(dir, { withFileTypes: true })
      } catch {
        continue
      }
      for (const entry of dirents) {
        if (entries.length >= SUMMARY_MAX_FILES) {
          truncated = true
          break
        }
        if (!entry.isFile() || entry.isSymbolicLink()) continue
        const ext = extname(entry.name).toLowerCase()
        if (ext !== '.md' && ext !== '.markdown') continue
        try {
          const info = await stat(join(dir, entry.name))
          const stem = basename(entry.name, extname(entry.name))
          const taskId = stem.split('-')[0] || stem
          entries.push({
            root: root.path,
            workspace: root.label,
            kind,
            path: `.aipilot/${kind}/${entry.name}`,
            name: entry.name,
            taskId,
            size: info.size,
            mtime: info.mtime.toISOString(),
          })
        } catch {
          // skip an unreadable file
        }
      }
    }
  }
  entries.sort((left, right) => String(right.mtime).localeCompare(String(left.mtime)) || left.path.localeCompare(right.path))
  return { entries, truncated }
}

export async function readSummaryFile(root, roots, value) {
  const relativePath = summaryRelativePath(value)
  const realRoot = await allowedMarkdownRoot(root, roots)
  const target = resolve(realRoot, relativePath)
  if (!pathInside(realRoot, target)) throw httpError(403, 'summary path escapes workspace')
  let real
  try {
    real = await realpath(target)
  } catch {
    throw httpError(404, 'summary file not found')
  }
  if (!pathInside(realRoot, real)) throw httpError(403, 'summary path escapes workspace')
  const info = await stat(real)
  if (!info.isFile()) throw httpError(404, 'summary file not found')
  if (info.size > SUMMARY_MAX_BYTES) throw httpError(413, `file is larger than ${SUMMARY_MAX_BYTES} bytes`)
  const buffer = await readFile(real)
  if (buffer.includes(0)) throw httpError(415, 'binary markdown files are not supported')
  let text = buffer.toString('utf8')
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1)
  return {
    root: realRoot,
    path: relativePath,
    text,
    size: buffer.length,
    mtime: info.mtime.toISOString(),
  }
}

async function markdownAsset(root, roots, value) {
  const realRoot = await allowedMarkdownRoot(root, roots)
  const relativePath = String(value ?? '').replace(/\\/g, '/')
  if (relativePath === '' || relativePath.startsWith('/') || /^[A-Za-z]:/.test(relativePath)) {
    throw httpError(403, 'asset path is invalid')
  }
  const ext = extname(relativePath).toLowerCase()
  const type = MARKDOWN_IMAGE_TYPES[ext]
  if (type === undefined) throw httpError(403, 'asset type is not allowed')
  const target = resolve(realRoot, relativePath)
  if (!pathInside(realRoot, target)) throw httpError(403, 'asset path escapes workspace')
  let real
  try {
    real = await realpath(target)
  } catch {
    throw httpError(404, 'asset not found')
  }
  if (!pathInside(realRoot, real)) throw httpError(403, 'asset path escapes workspace')
  const info = await stat(real)
  if (!info.isFile()) throw httpError(404, 'asset not found')
  if (info.size > MARKDOWN_ASSET_MAX_BYTES) throw httpError(413, 'asset is too large')
  return { buffer: await readFile(real), type, size: info.size }
}

async function serveMarkdownAsset(req, res, sessions, db) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { ok: false, error: 'GET required' })
    return
  }
  try {
    const url = new URL(req.url ?? '/', 'http://aipilot.local')
    const roots = await workspaceRoots(sessions, db, url.searchParams.get('sessionId') ?? '')
    const asset = await markdownAsset(url.searchParams.get('root') ?? '', roots, url.searchParams.get('path') ?? '')
    res.writeHead(200, {
      'content-type': asset.type,
      'content-length': asset.size,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    })
    res.end(asset.buffer)
  } catch (error) {
    sendJson(res, Number(error?.status) || 400, {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    })
  }
}

/**
 * The task's user prompts and assistant answers from the live Session log.
 * The window is the task's turns: it starts at the first turn after
 * `startedAt` and ends with the last turn's close, so neighbouring tasks do
 * not leak into the transcript. Long texts are clipped with a flag.
 */
export function taskResponseEntries(events, task, options = {}) {
  const maxRows = Math.max(1, Number(options.maxRows) || 80)
  const maxChars = Math.max(200, Number(options.maxChars) || 20000)
  const list = Array.isArray(events) ? events : []
  const startMs = Date.parse(String(task?.startedAt ?? ''))
  const lastTurn = Number(task?.lastTurn)
  let lastTurnEnd = Number.NaN
  for (const event of list) {
    if (event?.type === 'turn/end' && Number.isFinite(lastTurn) && Number(event.data?.turn) === lastTurn) {
      lastTurnEnd = event.time
    }
  }
  const windowStart = Number.isFinite(startMs) ? startMs - 5000 : Number.NEGATIVE_INFINITY
  const windowEnd = Number.isFinite(lastTurnEnd) ? lastTurnEnd + 5000 : Number.POSITIVE_INFINITY
  const rows = []
  for (const event of list) {
    if (event === null || typeof event !== 'object' || !Number.isFinite(event.time)) continue
    if (event.time < windowStart || event.time > windowEnd) continue
    if (event.type === 'user/message') {
      if (event.data?.source?.kind !== 'user') continue
      const text = messageText(event.data)
      if (text === '') continue
      rows.push({
        role: 'user',
        text: text.slice(0, maxChars),
        clipped: text.length > maxChars,
        time: event.time,
        turn: null,
        step: null,
        provider: '',
        model: '',
      })
    } else if (event.type === 'assistant/message') {
      const turn = Number(event.data?.turn)
      if (Number.isFinite(lastTurn) && Number.isFinite(turn) && turn > lastTurn) continue
      const text = messageText(event.data?.message)
      if (text === '') continue
      const source = event.data?.message?.source
      rows.push({
        role: 'assistant',
        text: text.slice(0, maxChars),
        clipped: text.length > maxChars,
        time: event.time,
        turn: Number.isFinite(turn) ? turn : null,
        step: Number.isFinite(Number(event.data?.step)) ? Number(event.data.step) : null,
        provider: typeof source?.provider === 'string' ? source.provider : '',
        model: typeof source?.model === 'string' ? source.model : '',
      })
    }
  }
  rows.sort((left, right) => left.time - right.time)
  const entries = rows.slice(-maxRows)
  return {
    entries,
    total: rows.length,
    dropped: rows.length - entries.length,
    truncated: rows.length > entries.length || rows.some(row => row.clipped),
  }
}

/** Root agent facts and direct subagent sessions of one Session. */
export function taskAgentFacts(session, sessions) {
  const header = session?.header ?? {}
  const context = typeof session?.requestContext === 'function' ? session.requestContext() : undefined
  const root = {
    sessionId: String(session?.id ?? ''),
    preset: typeof header.agentPreset === 'string' ? header.agentPreset : '',
    cwd: typeof header.cwd === 'string' ? header.cwd : '',
    origin: typeof header.origin === 'string' ? header.origin : 'root',
    delegationDepth: Number(header.delegationDepth) || 0,
    provider: typeof context?.provider === 'string' ? context.provider : '',
    model: typeof context?.model === 'string' ? context.model : '',
    createdAt: Number(header.createdAt) || null,
  }
  const subagents = []
  const live = typeof sessions?.list === 'function' ? sessions.list() : []
  for (const item of live) {
    if (item === session || item?.header?.parentSession !== session?.id) continue
    const childContext = typeof item.requestContext === 'function' ? item.requestContext() : undefined
    subagents.push({
      sessionId: String(item.id ?? ''),
      preset: typeof item.header?.agentPreset === 'string' ? item.header.agentPreset : '',
      origin: typeof item.header?.origin === 'string' ? item.header.origin : 'subagent',
      delegationDepth: Number(item.header?.delegationDepth) || 1,
      provider: typeof childContext?.provider === 'string' ? childContext.provider : '',
      model: typeof childContext?.model === 'string' ? childContext.model : '',
    })
  }
  return { root, subagents }
}

/**
 * Full data for the task's **Details** window: major steps, orchestrator
 * prompts, agents, request responses, and the action log.
 */
export function buildTaskDetail(input) {
  const { db, session, state, task, prompts, sessions } = input
  const mode = isMode(task.mode) ? task.mode : isMode(state?.mode) ? state.mode : 'agent'
  const memory = getTaskMemory(db, session.id, task.id)
  const planText = String(memory.plan ?? '')
  const items = majorPlanItems(planText)
  const planDone = task.status === 'done'
    ? items.length
    : Math.min(Math.max(0, Number(task.planDone) || 0), items.length)
  const stepIndex = Math.max(1, Number(task.stepIndex) || 1)
  const confirmedStep = Number(task.confirmedStep) || 0
  const plan = items.map((text, index) => {
    const order = index + 1
    return {
      index: order,
      text,
      state: order <= planDone ? 'done' : order === stepIndex ? 'current' : 'pending',
      confirmed: order <= confirmedStep,
    }
  })
  const workflowRowsList = workflowRows(db, mode)
  const workflowStep = Math.max(0, Number(task.stepIndex) || 0)
  let enabledOrder = 0
  const workflow = workflowRowsList.map((row) => {
    const enabled = row.enabled !== false
    if (enabled) enabledOrder += 1
    const order = enabled ? enabledOrder : 0
    return {
      id: Number(row.id),
      kind: String(row.kind),
      stage: String(row.stage),
      title: String(row.title),
      body: String(row.body),
      enabled,
      state: !enabled
        ? 'disabled'
        : task.status === 'done'
          ? 'done'
          : order < workflowStep ? 'done' : order === workflowStep ? 'current' : 'pending',
    }
  })
  const settings = getMemorySettings(db)
  const language = resolveLanguage(getLanguageSettings(db), task.title)
  const cwd = session.header?.cwd
  const project = cwd === undefined || cwd === '' ? { available: false, version: 0, updatedAt: '', files: [], totalChars: 0 } : projectDetail(cwd)
  const projectText = mode === 'project' && cwd !== undefined && cwd !== '' ? projectPromptText(cwd, 3000) : ''
  const runbookText = task.runbook === null || task.runbook === undefined ? '' : runbookPromptText(task.runbook, 1200)
  const depth = depthView(task.depth, task.blueprint)
  const depthText = depth === null ? '' : depthPromptText(task.depth, task.blueprint, 1800)
  let recalled = { text: '' }
  if (cwd !== undefined && cwd !== '') {
    try {
      recalled = recallChunks(cwd, `${task.title}\n${planText}`, {
        limit: settings.chunkLimit,
        maxChars: 1200,
      })
    } catch {
      recalled = { text: '' }
    }
  }
  const instructionRef = currentInstructionRef(db, mode)
  const detailState = { ...state, active: true, mode, activeTaskId: task.id }
  const assembled = promptText(detailState, {
    base: promptTextValue(db, 'base', prompts.base),
    modeText: modePromptText(db, mode),
    workflowText: workflowText(db, mode, task.stage),
    stageText: promptTextValue(db, `stage:${task.stage}`, prompts.stages[task.stage] ?? ''),
    memoryText: memory.compressed ?? '',
    recalledText: recalled.text,
    projectText,
    runbookText,
    depthText,
    instructionRef,
    language,
    tokenBudget: settings.maxPromptTokens,
    finalResult: getFinalResult(db),
  })
  const modeRows = listPrompts(db).find(group => group.id === mode)?.rows ?? []
  const events = typeof session.snapshotEvents === 'function' ? session.snapshotEvents() : []
  const responses = taskResponseEntries(events, task)
  const agents = taskAgentFacts(session, sessions)
  if (agents.root.provider === '' || agents.root.model === '') {
    const last = [...responses.entries].reverse().find(entry => entry.provider !== '' || entry.model !== '')
    if (last !== undefined) {
      if (agents.root.provider === '') agents.root.provider = last.provider
      if (agents.root.model === '') agents.root.model = last.model
    }
  }
  const log = db.prepare(`
    SELECT kind, status, summary, error, created_at FROM request_log
    WHERE session_id = ? AND task_id = ? ORDER BY id DESC LIMIT 100
  `).all(session.id, task.id).map(row => ({
    kind: row.kind ?? '',
    status: row.status,
    summary: String(row.summary ?? '').slice(0, 1000),
    error: String(row.error ?? '').slice(0, 1000),
    at: row.created_at,
  })).reverse()
  return {
    task: {
      id: task.id,
      title: task.title,
      mode,
      status: task.status,
      stage: task.stage,
      phase: task.phase ?? null,
      planTotal: items.length,
      planDone,
      stepIndex,
      stepTotal: workflow.filter(row => row.enabled).length,
      confirmedStep,
      planConfirmedAt: task.planConfirmedAt ?? null,
      gateIndex: Number(task.gateIndex) || 0,
      gateTitle: task.gateTitle ?? '',
      gateState: task.gateState ?? '',
      runState: task.runState ?? 'idle',
      lastError: task.lastError ?? '',
      startedAt: task.startedAt ?? null,
      finishedAt: task.finishedAt ?? null,
      lastTurn: task.lastTurn ?? null,
    },
    steps: { plan, workflow },
    project,
    runbook: runbookView(task.runbook),
    depth,
    prompts: {
      assembled,
      base: String(prompts.base ?? ''),
      modeRows,
      stage: { name: task.stage, text: promptTextValue(db, `stage:${task.stage}`, prompts.stages[task.stage] ?? '') },
      workflowText: workflowText(db, mode, task.stage),
      memory: String(memory.compressed ?? ''),
      storedMemory: String(memory.memory ?? ''),
      recalled: String(recalled.text ?? ''),
      instructionRef,
      language,
      finalResult: getFinalResult(db),
    },
    agents,
    responses,
    events: log,
  }
}

function liveSessionForMemory(options, sessionId) {
  const sessions = options?.sessions
  if (typeof sessions?.get === 'function' && sessionId !== '') {
    return sessions.get(sessionId)
  }
  if (typeof sessions?.list !== 'function') return undefined
  const list = sessions.list()
  if (!Array.isArray(list)) return undefined
  return list.find(session => session?.header?.cwd !== undefined && session.header.cwd !== '') ?? list[0]
}

function handleAipilotApi(db, req, res, options = {}) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'POST required' })
    return
  }
  if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) {
    sendJson(res, 415, { ok: false, error: 'application/json required' })
    return
  }
  readRequestBody(req).then(async (body) => {
    let input
    try {
      input = JSON.parse(body)
    } catch {
      sendJson(res, 400, { ok: false, error: 'invalid JSON body' })
      return
    }
    if (input === null || typeof input !== 'object' || typeof input.action !== 'string') {
      sendJson(res, 400, { ok: false, error: 'action is required' })
      return
    }
    const action = input.action
    const webClient = req.headers['x-aipilot-web'] === '1'
    if (webClient && (
      action === 'web.get'
      || action === 'web.status'
      || action === 'web.save'
      || action === 'web.setEnabled'
      || action === 'web.twoFactor.setup'
      || action === 'web.twoFactor.enable'
      || action === 'web.twoFactor.disable'
      || action === 'notes.save'
      || action === 'whale.save'
      || action === 'project.save'
      || action === 'project.init'
    )) {
      sendJson(res, 403, { ok: false, error: 'this action is not available in the web version' })
      return
    }
    const sessionId = String(input.sessionId ?? '')
    const taskId = String(input.taskId ?? '')
    try {
      if (action === 'markdown.workspaces') {
        const roots = await workspaceRoots(options.sessions, db, sessionId)
        sendJson(res, 200, { ok: true, workspaces: roots })
        return
      }
      if (action === 'markdown.list') {
        const roots = await workspaceRoots(options.sessions, db, sessionId)
        sendJson(res, 200, { ok: true, ...await markdownList(String(input.root ?? ''), roots) })
        return
      }
      if (action === 'markdown.read') {
        const roots = await workspaceRoots(options.sessions, db, sessionId)
        sendJson(res, 200, { ok: true, ...await markdownRead(String(input.root ?? ''), roots, input.path) })
        return
      }
      if (action === 'summary.list') {
        const roots = await workspaceRoots(options.sessions, db, sessionId)
        const listed = await listSummaryFiles(roots)
        sendJson(res, 200, {
          ok: true,
          workspaces: roots,
          entries: listed.entries,
          truncated: listed.truncated,
        })
        return
      }
      if (action === 'summary.read') {
        const roots = await workspaceRoots(options.sessions, db, sessionId)
        sendJson(res, 200, {
          ok: true,
          ...await readSummaryFile(String(input.root ?? ''), roots, input.path),
        })
        return
      }
      if (action === 'config.get') {
        const cwd = projectCwdFor(db, sessionId)
        sendJson(res, 200, {
          ok: true,
          modes: listPrompts(db),
          texts: listPromptTexts(db),
          workflow: MODES.map(mode => ({ id: mode, rows: workflowRows(db, mode) })),
          stepKinds: WORKFLOW_KINDS,
          finalResult: getFinalResult(db),
          memory: getMemorySettings(db),
          gitSync: getGitSyncConfig(db),
          language: getLanguageSettings(db),
          notes: getNotesSettings(db),
          whale: getWhaleSettings(db),
          server: getServerConfig(db),
          ...(webClient ? {} : { web: await webConfigView(db) }),
          tokenStats: tokenStats(db),
          project: { path: projectMemoryPath(cwd), ...projectMemoryInfo(cwd) },
          version: packageVersion(),
          dbPath: DB_PATH,
        })
        return
      }
      if (action === 'web.get' || action === 'web.status') {
        sendJson(res, 200, { ok: true, web: await webConfigView(db) })
        return
      }
      if (action === 'web.save') {
        const manager = requireWebServerManager()
        const current = getWebServerConfig(db)
        const next = { ...current }
        if (typeof input.username === 'string') next.username = input.username
        if (input.port !== undefined) next.port = input.port
        if (typeof input.access === 'string') next.access = input.access
        if (typeof input.publicUrl === 'string') next.publicUrl = input.publicUrl
        if (typeof input.trustProxy === 'boolean') next.trustProxy = input.trustProxy
        if (input.sessionHours !== undefined) next.sessionHours = input.sessionHours
        if (typeof input.password === 'string' && input.password !== '') next.password = input.password
        const view = await manager.save(next)
        sendJson(res, 200, { ok: true, web: decorateWebView(db, view) })
        return
      }
      if (action === 'web.setEnabled') {
        if (typeof input.enabled !== 'boolean') throw new Error('enabled is required')
        const manager = requireWebServerManager()
        const next = await manager.setEnabled(input.enabled)
        sendJson(res, 200, { ok: true, web: decorateWebView(db, next) })
        return
      }
      if (action === 'web.twoFactor.setup') {
        const manager = requireWebServerManager()
        const current = getWebServerConfig(db)
        // Keep the pending secret idempotent: reopening the window must show
        // the same QR the user may already have scanned. A new secret is only
        // generated on the first setup or an explicit reset.
        const existing = String(current.twoFactorPendingSecret ?? '')
        const secret = input.reset === true || existing === '' ? generateTotpSecret() : existing
        const view = await manager.save(beginTwoFactorSetup(current, secret))
        const otpauth = otpauthUri(secret, current.username, 'AI Pilot')
        sendJson(res, 200, {
          ok: true,
          web: decorateWebView(db, view),
          secret,
          otpauth,
          qrSvg: qrSvg(otpauth),
        })
        return
      }
      if (action === 'web.twoFactor.enable') {
        const manager = requireWebServerManager()
        const next = confirmTwoFactorSetup(getWebServerConfig(db), String(input.code ?? ''))
        const view = await manager.save(next)
        sendJson(res, 200, { ok: true, web: decorateWebView(db, view) })
        return
      }
      if (action === 'web.twoFactor.disable') {
        const manager = requireWebServerManager()
        const view = await manager.save(disableTwoFactor(getWebServerConfig(db)))
        sendJson(res, 200, { ok: true, web: decorateWebView(db, view) })
        return
      }
      if (action === 'update.check') {
        sendJson(res, 200, { ok: true, ...await updateCheck() })
        return
      }
      if (action === 'update.apply') {
        sendJson(res, 200, { ok: true, ...await updateApply() })
        return
      }
      if (action === 'texts.save') {
        if (typeof input.key !== 'string' || input.key === '') throw new Error('key is required')
        const text = savePromptText(db, input.key, input.body)
        sendJson(res, 200, { ok: true, text, texts: listPromptTexts(db) })
        return
      }
      if (action === 'language.save') {
        sendJson(res, 200, { ok: true, language: setLanguageSettings(db, input) })
        return
      }
      if (action === 'notes.save') {
        sendJson(res, 200, { ok: true, notes: setNotesSettings(db, input) })
        return
      }
      if (action === 'whale.get') {
        sendJson(res, 200, { ok: true, whale: getWhaleSettings(db) })
        return
      }
      if (action === 'whale.save') {
        sendJson(res, 200, { ok: true, whale: setWhaleSettings(db, input) })
        return
      }
      if (action === 'server.get') {
        sendJson(res, 200, { ok: true, server: getServerConfig(db) })
        return
      }
      if (action === 'git.get') {
        sendJson(res, 200, { ok: true, gitSync: getGitSyncConfig(db), root: join(projectCwdFor(db, sessionId), '.aipilot', 'sync') })
        return
      }
      if (action === 'git.save') {
        if (input.gitSync === null || typeof input.gitSync !== 'object') throw new Error('gitSync is required')
        sendJson(res, 200, { ok: true, gitSync: setGitSyncConfig(db, input.gitSync) })
        return
      }
      if (action === 'git.sync') {
        const root = join(projectCwdFor(db, sessionId), '.aipilot', 'sync')
        if (!existsSync(root)) throw new Error('Git sync repository does not exist; finish a task first')
        if (!existsSync(join(root, '.git'))) throw new Error('Git sync repository is not initialized')
        const config = getGitSyncConfig(db)
        if (config.remote !== '') {
          await ensureGitRemote(root, config.remote)
          if (await remoteHasBranch(root, config.branch)) {
            await runGit(root, ['pull', '--rebase', 'origin', config.branch])
          }
          await runGit(root, ['push', '-u', 'origin', config.branch])
        }
        setGitSyncState(db, { lastSyncAt: nowIso(), lastError: '' })
        sendJson(res, 200, { ok: true, lastSyncAt: nowIso() })
        return
      }
      if (action === 'server.save') {
        if (input.server === null || typeof input.server !== 'object') throw new Error('server is required')
        const server = setServerConfig(db, input.server)
        sendJson(res, 200, { ok: true, server })
        if (server.enabled && server.host !== '') {
          syncServer(db, server).catch(() => undefined)
        }
        return
      }
      if (action === 'server.test') {
        sendJson(res, 200, { ok: true, health: await testServer(db) })
        return
      }
      if (action === 'server.sync') {
        sendJson(res, 200, { ok: true, result: await syncServer(db) })
        return
      }
      if (action === 'history.list') {
        const page = historyRows(db, Number(input.limit) || 50, Number(input.offset) || 0)
        sendJson(res, 200, {
          ok: true,
          items: page.items,
          total: page.total,
          hasMore: page.hasMore,
          deviceId: getServerConfig(db).deviceId,
        })
        return
      }
      if (action === 'prompts.history') {
        sendJson(res, 200, { ok: true, revisions: promptHistory(db, Number(input.id)) })
        return
      }
      if (action === 'prompts.restore') {
        sendJson(res, 200, {
          ok: true,
          row: restorePromptRevision(db, Number(input.id), Number(input.revisionId)),
        })
        return
      }
      if (action === 'prompts.add') {
        sendJson(res, 200, { ok: true, row: addPrompt(db, String(input.mode ?? ''), input.title, input.body) })
        return
      }
      if (action === 'prompts.update') {
        sendJson(res, 200, { ok: true, row: updatePrompt(db, Number(input.id), input) })
        return
      }
      if (action === 'prompts.markError') {
        markPromptError(db, Number(input.id), input.retryKey)
        sendJson(res, 200, { ok: true, revisions: promptHistory(db, Number(input.id)) })
        return
      }
      if (action === 'prompts.remove') {
        removePrompt(db, Number(input.id))
        sendJson(res, 200, { ok: true })
        return
      }
      if (action === 'prompts.move') {
        movePrompt(db, Number(input.id), String(input.direction ?? 'down'))
        sendJson(res, 200, { ok: true })
        return
      }
      if (action === 'workflow.add') {
        sendJson(res, 200, { ok: true, row: addWorkflowStep(db, input) })
        return
      }
      if (action === 'workflow.update') {
        sendJson(res, 200, { ok: true, row: updateWorkflowStep(db, Number(input.id), input) })
        return
      }
      if (action === 'workflow.remove') {
        removeWorkflowStep(db, Number(input.id))
        sendJson(res, 200, { ok: true })
        return
      }
      if (action === 'workflow.move') {
        moveWorkflowStep(db, Number(input.id), String(input.direction ?? 'down'))
        sendJson(res, 200, { ok: true })
        return
      }
      if (action === 'project.info') {
        const cwd = projectCwdFor(db, sessionId)
        sendJson(res, 200, {
          ok: true,
          path: projectMemoryPath(cwd),
          ...projectMemoryInfo(cwd),
          chunks: listChunks(cwd, Number(input.limit) || 20),
        })
        return
      }
      if (action === 'project.chunks') {
        const cwd = projectCwdFor(db, sessionId)
        sendJson(res, 200, {
          ok: true,
          path: projectMemoryPath(cwd),
          chunks: listChunks(cwd, Number(input.limit) || 20),
        })
        return
      }
      if (action === 'tokens.stats') {
        sendJson(res, 200, { ok: true, ...tokenStats(db, isMode(input.mode) ? input.mode : undefined) })
        return
      }
      if (action === 'final.save') {
        if (input.finalResult === null || typeof input.finalResult !== 'object') {
          throw new Error('finalResult is required')
        }
        setSetting(db, 'finalResult', input.finalResult)
        sendJson(res, 200, { ok: true, finalResult: getFinalResult(db) })
        return
      }
      if (action === 'memory.saveSettings') {
        if (input.memory === null || typeof input.memory !== 'object') {
          throw new Error('memory is required')
        }
        setSetting(db, 'memory', { ...getMemorySettings(db), ...input.memory })
        sendJson(res, 200, { ok: true, memory: getMemorySettings(db) })
        return
      }
      if (action === 'task.memory.get') {
        sendJson(res, 200, { ok: true, ...getTaskMemory(db, sessionId, taskId) })
        return
      }
      if (action === 'task.documents.get') {
        if (sessionId === '' || taskId === '') throw new Error('sessionId and taskId are required')
        sendJson(res, 200, { ok: true, documents: taskDocuments(db, sessionId, taskId) })
        return
      }
      if (action === 'task.memory.save') {
        if (sessionId === '' || taskId === '') throw new Error('sessionId and taskId are required')
        saveTaskMemory(db, sessionId, taskId, { plan: input.plan, memory: input.memory })
        sendJson(res, 200, { ok: true, ...getTaskMemory(db, sessionId, taskId) })
        return
      }
      if (action === 'task.artifact.get') {
        if (sessionId === '' || taskId === '') throw new Error('sessionId and taskId are required')
        sendJson(res, 200, { ok: true, artifacts: listTaskArtifacts(db, sessionId, taskId) })
        return
      }
      if (action === 'task.artifact.save') {
        if (sessionId === '' || taskId === '') throw new Error('sessionId and taskId are required')
        const artifact = saveTaskArtifact(db, sessionId, taskId, String(input.kind ?? ''), String(input.body ?? ''), String(input.status ?? 'saved'))
        sendJson(res, 200, { ok: true, artifact })
        return
      }
      if (action === 'task.report.get') {
        if (sessionId === '' || taskId === '') throw new Error('sessionId and taskId are required')
        sendJson(res, 200, { ok: true, report: getTaskReport(db, sessionId, taskId) })
        return
      }
      if (action === 'task.report.save') {
        if (sessionId === '' || taskId === '') throw new Error('sessionId and taskId are required')
        const report = saveTaskReport(db, sessionId, taskId, { full: input.fullReport, compressed: input.compressedReport, files: input.files })
        sendJson(res, 200, { ok: true, report })
        return
      }
      if (action === 'project.init') {
        const session = liveSessionForMemory(options, sessionId)
        if (session === undefined) throw new Error('no live session with a workspace; open a chat first')
        const cwd = session.header?.cwd
        if (cwd === undefined || cwd === '') throw new Error('the active session has no workspace directory')
        sendJson(res, 200, { ok: true, project: initProjectLibrary(cwd) })
        return
      }
      if (action === 'project.get') {
        const session = liveSessionForMemory(options, sessionId)
        if (session === undefined) throw new Error('no live session with a workspace; open a chat first')
        const cwd = session.header?.cwd
        if (cwd === undefined || cwd === '') throw new Error('the active session has no workspace directory')
        const library = readProjectLibrary(cwd, {
          file: typeof input.file === 'string' ? input.file : '',
          maxChars: Number.isFinite(Number(input.maxChars)) ? Number(input.maxChars) : 40000,
        })
        sendJson(res, 200, {
          ok: true,
          project: {
            available: library.available,
            version: library.version,
            updatedAt: library.updatedAt,
            files: library.files.map(file => ({ name: file.name, text: file.text, chars: file.chars })),
            totalChars: library.files.reduce((sum, file) => sum + file.chars, 0),
            text: library.text,
            truncated: library.truncated,
          },
        })
        return
      }
      if (action === 'project.save') {
        const session = liveSessionForMemory(options, sessionId)
        if (session === undefined) throw new Error('no live session with a workspace; open a chat first')
        const cwd = session.header?.cwd
        if (cwd === undefined || cwd === '') throw new Error('the active session has no workspace directory')
        const saved = saveProjectFile(
          cwd,
          String(input.file ?? ''),
          String(input.text ?? ''),
          input.expectedVersion === undefined ? undefined : Number(input.expectedVersion),
        )
        sendJson(res, 200, { ok: true, version: saved.version, file: saved.file, chars: saved.chars })
        return
      }
      if (action === 'task.detail.get') {
        if (sessionId === '' || taskId === '') throw new Error('sessionId and taskId are required')
        const session = typeof options.sessions?.get === 'function' ? options.sessions.get(sessionId) : undefined
        if (session === undefined) throw new Error('the session is not live; open it again to inspect its details')
        if (options.handle === undefined || options.prompts === undefined) throw new Error('AI Pilot is not ready')
        const state = options.handle.stateOf(session)
        const task = state.tasks.find(item => item.id === taskId)
        if (task === undefined) throw new Error('task not found in the live session')
        sendJson(res, 200, {
          ok: true,
          detail: buildTaskDetail({
            db,
            session,
            state,
            task,
            prompts: options.prompts,
            sessions: options.sessions,
          }),
        })
        return
      }
      if (action === 'task.resume') {
        if (sessionId === '' || taskId === '') throw new Error('sessionId and taskId are required')
        const session = typeof options.sessions?.get === 'function' ? options.sessions.get(sessionId) : undefined
        if (session === undefined) throw new Error('the session is not live; open it again to resume the task')
        if (options.handle === undefined) throw new Error('AI Pilot is not ready')
        const state = options.handle.stateOf(session)
        if (state.activeTaskId !== taskId) throw new Error('the task is not active')
        const task = state.tasks.find(item => item.id === taskId)
        if (task === undefined || task.status !== 'active') throw new Error('the task is not active')
        const agent = options.agents?.get?.(sessionId)
        if (agent === undefined) throw new Error('the session agent is not live')
        if (agent.status === 'running') throw new Error('the task is already running; stop it or wait for the turn to finish')
        const language = resolveLanguage(getLanguageSettings(db), task.title)
        agent.followup({
          id: randomUUID(),
          role: 'user',
          content: [{ type: 'text', text: aipilotResumePrompt(task, language, task.lastError) }],
          source: { kind: 'aipilot-phase' },
        })
        sendJson(res, 200, { ok: true, resumed: true, taskId })
        return
      }
      if (action === 'task.result.get') {
        sendJson(res, 200, {
          ok: true,
          result: getTaskResult(db, sessionId, taskId),
          finalResult: getFinalResult(db),
        })
        return
      }
      if (action === 'task.result.save') {
        if (sessionId === '' || taskId === '') throw new Error('sessionId and taskId are required')
        const result = saveTaskResult(db, sessionId, taskId, {
          summary: input.summary,
          files: input.files,
          checks: input.checks,
          criteria: input.criteria,
          notes: input.notes,
          mode: input.mode,
        })
        sendJson(res, 200, { ok: true, result })
        return
      }
      if (action === 'task.result.validate') {
        const result = getTaskResult(db, sessionId, taskId)
        if (result === null) throw new Error('no saved final result')
        const validation = validateResult(result, getFinalResult(db), isMode(input.mode) ? input.mode : '')
        sendJson(res, 200, { ok: true, result: { ...result, ...validation } })
        return
      }
      sendJson(res, 400, { ok: false, error: `unknown action "${action}"` })
    } catch (error) {
      sendJson(res, Number(error?.status) || 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
    }
  }, (error) => {
    sendJson(res, Number(error?.status) || 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
  })
}

/**
 * Host plugin entry.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export async function apply(ctx) {
  const [handle, prompts] = await Promise.all([
    ctx.sessionProjections.register(aipilotProjection),
    loadPromptFiles(),
  ])
  const db = openDatabase()
  const sessions = ctx.get('sessions')
  const agents = ctx.get('agents')
  seedDatabase(db, prompts)
  upgradeLanguagePrompts(db, prompts)
  ensurePromptRevisions(db)
  upgradeLayoutPrompt(db, prompts)
  ensureWorkflowSteps(db, prompts)
  upgradeShippedPrompts(db, prompts)
  ensurePromptTexts(db, prompts)
  ctx.effect(() => () => db.close(), 'aipilot: database')
  startServerSync(ctx, db)

  // Keep automatic phase transitions inside the current turn. A follow-up
  // creates a new user request, which is what users see as a stray
  // "AI Pilot task phase" turn; steer() is consumed at the next step of the
  // same turn instead.
  const phaseSteers = new Map()
  ctx.on('agent/turn-stopping', (payload) => {
    try {
      const agent = payload?.agent
      if (agent === undefined) return
      const state = handle.stateOf(agent.session)
      if (!state.active || state.activeTaskId === null) return
      const task = activeTask(state)
      if (task === undefined) return
      const kind = phaseSteerKind(task)
      if (kind === null) return
      const key = `${agent.session.id}:${payload.turn}`
      const stages = phaseSteers.get(key) ?? new Set()
      if (stages.has(task.stage) || stages.size >= 3) return
      stages.add(task.stage)
      phaseSteers.set(key, stages)
      const timer = setTimeout(() => phaseSteers.delete(key), 60000)
      timer.unref?.()
      agent.steer({
        id: randomUUID(),
        role: 'user',
        content: [{ type: 'text', text: followupPrompt(state, task, kind, resolveLanguage(getLanguageSettings(db), task.title)) }],
        source: { kind: 'aipilot-phase' },
      })
    } catch (error) {
      ctx.logger.warn('AI Pilot: failed to steer phase: %o', error)
    }
  })

  // A user message that arrives while a task is active is a correction, not a
  // new task. Record it in the task memory and append the correction contract
  // so the model keeps the approved plan instead of restarting the work.
  const correctionMessages = new Set()
  ctx.on('agent/inbox/inserted', (payload) => {
    try {
      const agent = payload?.agent
      const message = payload?.message
      if (agent === undefined || message === undefined) return
      if (message.source?.kind !== 'user') return
      if (correctionMessages.has(message.id)) return
      const state = handle.stateOf(agent.session)
      if (!state.active || state.activeTaskId === null) return
      const task = taskById(state, state.activeTaskId)
      if (task === undefined || task.stage === 'done') return
      correctionMessages.add(message.id)
      if (correctionMessages.size > 500) correctionMessages.delete(correctionMessages.values().next().value)
      const text = messageText(message)
      if (text !== '') appendTaskCorrection(db, agent.session.id, task.id, text)
      const language = resolveLanguage(getLanguageSettings(db), task.title)
      if (agent.inbox.replace(message.id, wrapCorrectionMessage(message, task, language))) {
        ctx.logger.info('AI Pilot: registered correction for %s', task.id)
      }
    } catch (error) {
      ctx.logger.warn('AI Pilot: failed to register a chat correction: %o', error)
    }
  })

  ctx.systemPrompt.section({
    name: 'aipilot:policy',
    order: PROMPT_ORDER,
    interpolate: false,
    text: (context) => {
      const agent = context.agent
      if (agent === undefined) return ''
      const state = handle.stateOf(agent.session)
      if (!state.active) return ''
      try {
        const task = activeTask(state)
        if (task !== undefined) titleTaskSession(ctx, agent.session, task)
        const stage = task?.stage ?? 'none'
        const memory = task === undefined ? null : getTaskMemory(db, agent.session.id, task.id)
        const settings = getMemorySettings(db)
        const language = resolveLanguage(getLanguageSettings(db), task?.title ?? '')
        const cwd = agent.session.header?.cwd
        const recalled = task === undefined || cwd === undefined
          ? { text: '' }
          : recallChunks(cwd, `${task.title}\n${memory?.plan ?? ''}`, {
              limit: settings.chunkLimit,
              maxChars: 1200,
            })
        const projectText = state.mode === 'project' && cwd !== undefined && cwd !== ''
          ? projectPromptText(cwd, 3000)
          : ''
        const runbookText = task?.runbook === null || task?.runbook === undefined
          ? ''
          : runbookPromptText(task.runbook, 1200)
        const depthText = task?.depth === null || task?.depth === undefined
          ? ''
          : depthPromptText(task.depth, task.blueprint, 1800)
        return promptText(state, {
          base: promptTextValue(db, 'base', prompts.base),
          modeText: modePromptText(db, state.mode),
          workflowText: workflowText(db, state.mode, stage),
          stageText: promptTextValue(db, `stage:${stage}`, prompts.stages[stage] ?? ''),
          memoryText: memory?.compressed ?? '',
          recalledText: recalled.text,
          projectText,
          runbookText,
          depthText,
          instructionRef: currentInstructionRef(db, state.mode),
          language,
          tokenBudget: settings.maxPromptTokens,
          finalResult: getFinalResult(db),
        })
      } catch (error) {
        ctx.logger.warn('AI Pilot: prompt assembly skipped after a database error: %o', error)
        return promptText(state, { base: prompts.base })
      }
    },
  })

  // The notes base is part of the AI Pilot contract: it is advertised only
  // while AI Pilot is on, so an idle profile costs no prompt tokens.
  ctx.systemPrompt.section({
    name: 'aipilot:notes',
    order: PROMPT_ORDER + 1,
    interpolate: false,
    text: (context) => {
      const agent = context.agent
      if (agent === undefined) return ''
      try {
        const state = handle.stateOf(agent.session)
        if (!state.active) return ''
        return notesPromptText(getNotesSettings(db))
      } catch (error) {
        ctx.logger.warn('AI Pilot: notes prompt skipped after a database error: %o', error)
        return ''
      }
    },
  })

  // User-only auto-approve. This claims approval requests for the active task
  // only; no model tool can enable it.
  ctx.on('approval/request', (request, next) => {
    try {
      if (autoApproves(handle.stateOf(request.agent.session))) return 'allowed-once'
    } catch (error) {
      ctx.logger.warn('AI Pilot: failed to read auto-approve state: %o', error)
    }
    return next()
  }, { prepend: true })

  ctx.tools.register({
    name: 'aipilot',
    description: 'Manage the user-visible AI Pilot task board and the planning pipeline. '
      + 'Use "design" to save the intake/spec for a layout task, "plan" with the full plan text, '
      + '"review" with approved true/false (in agent mode it opens the interactive plan confirmation), '
      + '"step" with the detailed plan of one step to open its interactive confirmation, '
      + '"result" with the final summary, '
      + '"memory" to store durable task memory, and "status"/"list"/"remove"/"off" for the board. '
      + '"project.init"/"project.get"/"project.save" manage the versioned project library '
      + '(.aipilot/project: definition, architecture, stage plan, operation memory). '
      + '"run.plan"/"run.next"/"run.complete"/"run.block"/"run.status" drive the deterministic '
      + 'long-task runbook (one current step, evidence required). '
      + '"assess" records task depth and dynamic stages; "depth" applies a user override. '
      + 'The user controls modes, starting tasks, and auto-approve.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: AI_PILOT_TOOL_ACTIONS,
          description: 'Operation to perform.',
        },
        title: { type: 'string', description: 'Task title for action "add", or the short step title for action "step".' },
        taskId: { type: 'string', description: 'Task id (for example t1) for status or remove.' },
        status: {
          type: 'string',
          enum: ['queued', 'blocked', 'done'],
          description: 'New status for action "status". The active status is reserved for the user start action.',
        },
        source: {
          type: 'string',
          enum: ['figma', 'image', 'description'],
          description: 'Design source for action "design".',
        },
        figmaUrl: { type: 'string', description: 'Figma file/frame URL for source "figma"; node-id is required.' },
        imagePath: { type: 'string', description: 'Reference screenshot/image path for source "image".' },
        viewport: { type: 'string', description: 'Target viewport for action "design", for example "1440x900".' },
        kind: {
          type: 'string',
          enum: ['planner', 'team', 'acceptance', 'execution', 'review', 'report'],
          description: 'Artifact kind for action "artifact".',
        },
        stepIndex: { type: 'number', description: 'Current workflow step index for "progress", or the plan step number for "step".' },
        stepTotal: { type: 'number', description: 'Total workflow steps for action "progress".' },
        planDone: { type: 'number', description: 'Completed plan items for action "progress".' },
        planTotal: { type: 'number', description: 'Total plan items for action "progress".' },
        phaseIndex: { type: 'number', description: 'Current orchestrator phase index for action "progress".' },
        phaseTotal: { type: 'number', description: 'Total orchestrator phases for action "progress".' },
        phase: {
          type: 'string',
          enum: PHASES,
          description: 'Current orchestrator phase for action "progress".',
        },
        projectFile: {
          type: 'string',
          enum: PROJECT_FILES,
          description: 'Project library file for project.get/project.save.',
        },
        expectedVersion: {
          type: 'number',
          description: 'Expected project library version for project.save (optimistic lock).',
        },
        maxChars: {
          type: 'number',
          description: 'Maximum project text characters returned by project.get (default 3000).',
        },
        runTitle: { type: 'string', description: 'Runbook title for run.plan.' },
        steps: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              detail: { type: 'string' },
              checks: { type: 'array', items: { type: 'string' } },
            },
            required: ['title'],
            additionalProperties: false,
          },
          description: 'Ordered runbook steps for run.plan (max 48).',
        },
        replace: { type: 'boolean', description: 'Replace an existing runbook in run.plan.' },
        fromBlueprint: {
          type: 'boolean',
          description: 'Build run.plan steps from the assessed dynamic blueprint.',
        },
        scale: {
          type: 'string',
          enum: DEPTH_LEVELS,
          description: 'Depth level for assess (or depth).',
        },
        blueprint: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              goal: { type: 'string' },
              steps: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    detail: { type: 'string' },
                    checks: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['title'],
                  additionalProperties: false,
                },
              },
            },
            required: ['title'],
            additionalProperties: false,
          },
          description: 'Dynamic stages for assess (max depends on depth).',
        },
        runStep: { type: 'number', description: '1-based current runbook step for run.complete.' },
        evidence: { type: 'string', description: 'Concrete evidence for run.complete.' },
        reason: { type: 'string', description: 'Blocker reason for run.block.' },
        text: { type: 'string', description: 'Full plan text for "plan", design spec for "design", durable task memory for "memory", or project file body for project.save.' },
        detail: {
          type: 'string',
          description: 'Detailed markdown for the interactive card: extra plan notes for "review", or the step actions/files/verification for "step".',
        },
        criteria: { type: 'array', items: { type: 'string' }, description: 'Done criteria for "review"/"step", or satisfied final-result criteria for "result".' },
        questions: { type: 'array', items: { type: 'string' }, description: 'Open questions for the user in the "review"/"step" card.' },
        approved: { type: 'boolean', description: 'Review verdict for action "review".' },
        summary: { type: 'string', description: 'Final result summary for action "result".' },
        files: { type: 'array', items: { type: 'string' }, description: 'Changed files for action "result".' },
        checks: { type: 'array', items: { type: 'string' }, description: 'Verification checks for action "result".' },
        notes: { type: 'string', description: 'Optional notes for action "result".' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          gate: { type: 'string' },
        },
        required: ['summary'],
        additionalProperties: false,
      },
      render: (_args, value) => [{
        type: 'text',
        text: typeof value?.gate === 'string'
          ? JSON.stringify({ summary: value.summary, gate: value.gate })
          : value?.summary ?? '',
      }],
    },
    async execute(args, exec) {
      const parsed = parseToolArgs(args)
      if (!parsed.ok) throw new Error(parsed.error)
      const agent = exec.agent
      if (agent === undefined) throw new Error('the AI Pilot tool needs an active agent')
      const before = handle.stateOf(agent.session)
      if (!before.active) throw new Error('AI Pilot is off; ask the user to choose a mode first')
      const active = activeTask(before)
      if (parsed.action.kind === 'list') return { summary: toolSummary(parsed.action, before) }

      if (parsed.action.kind === 'assess' || parsed.action.kind === 'depth') {
        if (active === undefined) throw new Error('there is no active task for depth assessment')
        if (parsed.action.kind === 'depth' && (parsed.action.level === null || parsed.action.level === undefined)) {
          return { summary: `Depth reset to auto for ${active.id}; the next plan will infer it from task size.` }
        }
        const depth = createDepth(parsed.action.level, parsed.action.kind === 'depth' ? 'user' : 'auto', parsed.action.reason, null)
        if (parsed.action.kind === 'assess') {
          if (parsed.action.stages.length > depth.maxStages) {
            throw new Error(`assess allows at most ${depth.maxStages} stages for ${depth.level}`)
          }
          const blueprint = normalizeBlueprint(parsed.action.stages, depth)
          const stageCount = blueprint?.stages.length ?? 0
          return {
            summary: `Depth recorded: ${depth.level} (${depth.maxStages} stages, ${depth.maxSteps} steps, `
              + `up to ${depth.maxIterations} iterations); dynamic stages: ${stageCount}.`,
          }
        }
        return { summary: `Depth set to ${depth.level} by user (${depth.maxStages} stages, ${depth.maxSteps} steps).` }
      }

      if (parsed.action.kind.startsWith('project.')) {
        if (active === undefined) throw new Error('there is no active task for project memory')
        const cwd = agent.session.header?.cwd
        if (cwd === undefined || cwd === '') throw new Error('the active session has no workspace directory')
        if (parsed.action.kind === 'project.init') {
          const result = initProjectLibrary(cwd)
          return {
            summary: `Project library initialized at .aipilot/project (v${result.version}, `
              + `${result.created} file(s) created: ${PROJECT_FILES.join(', ')}).`,
          }
        }
        if (parsed.action.kind === 'project.get') {
          const library = readProjectLibrary(cwd, { file: parsed.action.file, maxChars: parsed.action.maxChars })
          if (!library.available) {
            return { summary: 'Project library is not initialized. Call project.init before reading it.' }
          }
          const header = `Project library v${library.version}${parsed.action.file === '' ? '' : ` · ${parsed.action.file}`}`
            + `${library.truncated ? ' (truncated)' : ''}`
          return { summary: `${header}\n\n${library.text}` }
        }
        if (parsed.action.kind === 'project.save') {
          try {
            const result = saveProjectFile(
              cwd,
              parsed.action.file,
              parsed.action.text,
              parsed.action.expectedVersion,
            )
            return {
              summary: `Project file ${result.file} saved (v${result.version}, ${result.chars} chars).`,
            }
          } catch (error) {
            if (error?.code === 'PROJECT_VERSION_CONFLICT') {
              throw new Error(`${error.message}. Read project.get again and retry with the current version.`)
            }
            throw error
          }
        }
      }

      if (parsed.action.kind.startsWith('run.')) {
        if (active === undefined) throw new Error('there is no active task for a runbook')
        const cwd = agent.session.header?.cwd
        if (cwd === undefined || cwd === '') throw new Error('the active session has no workspace directory')
        if (parsed.action.kind === 'run.status') {
          const view = runbookView(active.runbook)
          return {
            summary: view === null
              ? 'No runbook planned. Call run.plan after the plan is confirmed.'
              : `Runbook ${view.status}: step ${Math.min(view.current + 1, view.total)}/${view.total}; `
                + `${view.steps.filter(step => step.status === 'done').length} done.`,
          }
        }
        if (parsed.action.kind === 'run.plan') {
          if (active.planConfirmedAt === null || active.planConfirmedAt === undefined) {
            throw new Error('the plan is not confirmed yet; call review approved:true first')
          }
          if (active.runbook !== null && active.runbook !== undefined && parsed.action.replace !== true) {
            throw new Error('a runbook already exists; pass replace:true only after an approved replan')
          }
          const steps = parsed.action.fromBlueprint === true
            ? flattenBlueprint(active.blueprint)
            : parsed.action.steps
          if (!Array.isArray(steps) || steps.length === 0) {
            throw new Error(parsed.action.fromBlueprint === true
              ? 'the blueprint has no steps; call assess with stages/steps first'
              : 'run.plan needs at least one step')
          }
          const runbook = createRunbook(parsed.action.title, steps)
          const path = writeRunbookFile(cwd, active.id, runbook)
          return {
            summary: `Runbook planned for ${active.id}: ${runbook.steps.length} steps; saved at ${path}. `
              + 'Call run.next for the only allowed step.',
          }
        }
        if (active.runbook === null || active.runbook === undefined) {
          throw new Error('runbook is not planned; call run.plan first')
        }
        if (parsed.action.kind === 'run.next') {
          const result = nextRunbookStep(active.runbook)
          writeRunbookFile(cwd, active.id, result.runbook)
          return {
            summary: `Current runbook step ${result.index + 1}/${result.runbook.steps.length}: ${result.step.title}`
              + (result.step.detail === '' ? '' : `\n${result.step.detail}`)
              + (result.step.checks.length === 0 ? '' : `\nChecks: ${result.step.checks.join('; ')}`)
              + '\nDo the work, run checks, then call run.complete with evidence.',
          }
        }
        if (parsed.action.kind === 'run.complete') {
          const result = completeRunbookStep(
            active.runbook,
            parsed.action.index,
            parsed.action.evidence,
            parsed.action.checks,
          )
          writeRunbookFile(cwd, active.id, result.runbook)
          return {
            summary: result.done
              ? `Runbook complete for ${active.id}; save the final result.`
              : `Runbook step ${parsed.action.index + 1} completed; next step ${result.runbook.current + 1}/${result.runbook.steps.length}.`,
          }
        }
        if (parsed.action.kind === 'run.block') {
          const runbook = blockRunbook(active.runbook, parsed.action.reason)
          writeRunbookFile(cwd, active.id, runbook)
          return { summary: `Runbook blocked for ${active.id}: ${parsed.action.reason}` }
        }
      }

      if (parsed.action.kind === 'memory') {
        if (active === undefined) throw new Error('there is no active task for memory')
        saveTaskMemory(db, agent.session.id, active.id, { memory: String(args.text) })
        return { summary: `Task memory saved for ${active.id} (${String(args.text).length} chars).` }
      }

      if (parsed.action.kind === 'design') {
        if (active === undefined) throw new Error('there is no active task for a design spec')
        const cwd = agent.session.header?.cwd
        if (cwd === undefined || cwd === '') throw new Error('the active session has no workspace directory')
        const previous = getTaskMemory(db, agent.session.id, active.id)
        const spec = typeof args.text === 'string' && args.text.trim() !== ''
          ? args.text.trim()
          : (previous.design?.spec ?? '')
        let resolved = previous.design?.resolved ?? null
        let figmaUrl = String(args.figmaUrl ?? previous.design?.figmaUrl ?? '')
        let imagePath = String(args.imagePath ?? previous.design?.imagePath ?? '')
        if (parsed.action.source === 'description' && spec === '') {
          throw new Error('text design spec is required for source "description"')
        }
        if (parsed.action.source === 'figma') {
          if (figmaUrl === '') throw new Error('figmaUrl is required for source "figma"')
          resolved = await resolveFigmaDesign(cwd, active.id, figmaUrl)
        }
        if (parsed.action.source === 'image' && imagePath === '' && spec === '') {
          throw new Error('imagePath or text design spec is required for source "image"')
        }
        const design = {
          source: parsed.action.source,
          spec,
          figmaUrl,
          imagePath,
          viewport: String(args.viewport ?? previous.design?.viewport ?? ''),
          resolved,
          savedAt: nowIso(),
        }
        saveTaskMemory(db, agent.session.id, active.id, { design })
        return {
          summary: `Design spec saved for ${active.id}: source=${design.source}, spec=${spec.length} chars`
            + (resolved?.framePng === undefined ? '' : `, frame=${resolved.framePng}`)
            + (resolved?.nodeJson === undefined ? '' : `, node=${resolved.nodeJson}`),
        }
      }

      if (parsed.action.kind === 'progress') {
        if (active === undefined) throw new Error('there is no active task for progress')
        const after = reduce(before, parsed.action)
        if (after === before) throw new Error('progress did not change')
        return { summary: `Progress saved for ${active.id}.` }
      }

      if (parsed.action.kind === 'artifact') {
        if (active === undefined) throw new Error('there is no active task for an artifact')
        saveTaskArtifact(db, agent.session.id, active.id, parsed.action.artifactKind, String(args.text))
        recordTaskRef(db, agent.session.id, active.id, `artifact:${parsed.action.artifactKind}`, 'success', {
          stage: active.stage,
          state: before,
          summary: String(args.text).slice(0, 200),
          detail: String(args.text),
        })
        return { summary: `${parsed.action.artifactKind} artifact saved for ${active.id}.` }
      }

      if (parsed.action.kind === 'report') {
        if (active === undefined) throw new Error('there is no active task for a report')
        const full = String(args.text ?? '').trim()
        if (full === '') throw new Error('report text is empty')
        const cwd = agent.session.header?.cwd
        const reportPath = await writeTaskReportFile(cwd, active.id, full)
        const compressed = String(args.summary ?? full).slice(0, 5000)
        const report = saveTaskReport(db, agent.session.id, active.id, {
          full,
          compressed,
          files: args.files,
        })
        const after = reduce(before, { kind: 'report' })
        recordTaskRef(db, agent.session.id, active.id, 'report', 'success', {
          stage: after.tasks.find(task => task.id === active.id)?.stage ?? active.stage,
          state: after,
          summary: compressed.slice(0, 400),
          detail: full,
        })
        return { summary: `Report saved for ${active.id}${reportPath === null ? '' : ` at ${reportPath}`}.` }
      }

      if (parsed.action.kind === 'plan') {
        if (active === undefined) throw new Error('there is no active task for the plan')
        const text = String(args.text ?? '').trim()
        if (text === '') throw new Error('plan text is empty')
        if (before.mode === 'layout') {
          const design = getTaskMemory(db, agent.session.id, active.id).design
          const errors = layoutPlanErrors(text, design)
          if (errors.length > 0) throw new Error(`Layout plan rejected: ${errors.join(' ')}`)
        }
        await claimTask(ctx, db, agent.session.id, active, before.mode)
        saveTaskMemory(db, agent.session.id, active.id, { plan: text })
        const planPath = await writeTaskPlanFile(agent.session.header?.cwd, active.id, text)
        const planTotal = countPlanLines(text)
        const stepTotal = workflowRows(db, before.mode).filter(row => row.enabled).length
        const after = reduce(reduce(before, parsed.action), {
          kind: 'progress',
          planDone: 0,
          planTotal,
          stepIndex: 1,
          stepTotal,
          phaseIndex: 3,
          phaseTotal: PHASES.length,
        })
        recordTaskRef(db, agent.session.id, active.id, 'plan', 'success', {
          stage: after.tasks.find(task => task.id === active.id)?.stage ?? '',
          state: after,
          summary: text.slice(0, 400),
          detail: text,
        })
        return { summary: `${successText(parsed.action, after)} (${text.length} chars, compressed for context)${planPath === null ? '' : `; saved at ${planPath}`}.` }
      }

      if (parsed.action.kind === 'step') {
        if (active === undefined) throw new Error('there is no active task for a step confirmation')
        if (before.mode !== 'agent') {
          throw new Error('step confirmation is available in agent mode only; other modes keep their review pipeline')
        }
        if (active.stage !== 'executing') {
          throw new Error(`the plan is not approved yet (stage "${active.stage}"); confirm the plan first`)
        }
        const plan = getTaskMemory(db, agent.session.id, active.id).plan
        const total = Number(active.planTotal) || countPlanLines(plan)
        if (total <= 0) throw new Error('there is no saved plan; save it with action "plan" before confirming steps')
        const index = Math.max(1, Number(parsed.action.index) || Number(active.stepIndex) || 1)
        if (index > total) throw new Error(`step ${index} is outside the plan (${total} steps)`)
        const stepTitle = parsed.action.title || planItemAt(plan, index)
        if (!assistantPrintedStep(agent.session, { ...parsed.action, title: stepTitle }, plan, index)) {
          throw new Error('AI Pilot: before confirming a step, print its full plan in the chat as Markdown: '
            + 'a heading like "## Шаг N/M: <title>", then actions, files, criteria, and open questions. '
            + 'The card is only the approval control; do not rely on the side panel. Then call action "step" again.')
        }
        const language = resolveLanguage(getLanguageSettings(db), active.title)
        const labels = GATE_LABELS[language] ?? GATE_LABELS.ru
        let gate = 'confirmed'
        const hasQuestions = Array.isArray(parsed.action.questions)
          && parsed.action.questions.some(question => typeof question === 'string' && question.trim() !== '')
        const autoStep = autoApproves(before)
        if (!autoStep || hasQuestions) {
          const detail = aipilotGateDetail(labels, {
            kind: 'step',
            index,
            total,
            title: stepTitle,
            detail: parsed.action.detail,
            plan,
            criteria: parsed.action.criteria,
            questions: parsed.action.questions,
          })
          const answer = await askAipilotGate(ctx, {
            kind: 'step',
            index,
            total,
            labels,
            detail,
            agent,
            signal: exec.signal,
          })
          const feedback = answer.feedback
          gate = answer.gate === 'confirmed' ? 'confirmed' : 'revise'
          if (hasQuestions || feedback !== '') {
            try {
              await writeTaskQuestionFile(agent.session.header?.cwd, active.id, 'step', index, taskQuestionMarkdown({
                taskId: active.id,
                kind: 'step',
                index,
                title: stepTitle,
                detail: parsed.action.detail,
                questions: parsed.action.questions,
                criteria: parsed.action.criteria,
                gate,
                feedback,
              }))
            } catch (error) {
              ctx.logger.warn('AI Pilot: failed to write the step questions markdown: %o', error)
            }
          }
          recordTaskRef(db, agent.session.id, active.id, 'step', gate === 'confirmed' ? 'success' : 'failed', {
            stage: active.stage,
            state: before,
            summary: `step ${index}: ${gate}${feedback === '' ? '' : ` (${feedback.slice(0, 200)})`}`,
            detail: JSON.stringify({ index, title: stepTitle, gate, feedback }),
          })
          if (gate !== 'confirmed') {
            if (feedback === '' && typeof exec.concludeTurn === 'function') exec.concludeTurn()
            return {
              summary: feedback === ''
                ? labels.stepClosed
                : `${labels.stepDeclined}\n${labels.userAnswer} ${feedback}`,
              gate,
            }
          }
        }
        return { summary: labels.stepApproved(index), gate: 'confirmed' }
      }

      if (parsed.action.kind === 'review') {
        if (active === undefined) throw new Error('there is no active task to review')
        let gate
        let approvedText = ''
        if (parsed.action.approved && (before.mode === 'agent' || before.mode === 'project') && active.stage === 'review' && !planAutoApproves(before)) {
          const language = resolveLanguage(getLanguageSettings(db), active.title)
          const labels = GATE_LABELS[language] ?? GATE_LABELS.ru
          const plan = getTaskMemory(db, agent.session.id, active.id).plan
          if (String(plan).trim() === '') {
            throw new Error('the plan text is missing; save it with action "plan" before the interactive review')
          }
          const detail = aipilotGateDetail(labels, {
            kind: 'plan',
            title: active.title,
            plan,
            detail: parsed.action.detail,
            criteria: parsed.action.criteria,
            questions: parsed.action.questions,
          })
          const answer = await askAipilotGate(ctx, { kind: 'plan', labels, detail, agent, signal: exec.signal })
          gate = answer.gate
          approvedText = labels.planApproved
          const planQuestions = Array.isArray(parsed.action.questions) ? parsed.action.questions.filter(Boolean) : []
          if (planQuestions.length > 0 || answer.feedback !== '') {
            try {
              await writeTaskQuestionFile(agent.session.header?.cwd, active.id, 'plan', 0, taskQuestionMarkdown({
                taskId: active.id,
                kind: 'plan',
                index: 0,
                title: active.title,
                detail: parsed.action.detail,
                questions: planQuestions,
                criteria: parsed.action.criteria,
                gate,
                feedback: answer.feedback,
              }))
            } catch (error) {
              ctx.logger.warn('AI Pilot: failed to write the plan questions markdown: %o', error)
            }
          }
          recordTaskRef(db, agent.session.id, active.id, 'review', gate === 'approved' ? 'success' : 'failed', {
            stage: active.stage,
            state: before,
            summary: gate === 'approved' ? 'approved by user' : 'changes requested by user',
            detail: JSON.stringify({ gate, feedback: answer.feedback }),
          })
          if (gate !== 'approved') {
            if (answer.feedback === '' && typeof exec.concludeTurn === 'function') exec.concludeTurn()
            return {
              summary: answer.feedback === ''
                ? labels.planClosed
                : `${labels.planDeclined}\n${labels.userAnswer} ${answer.feedback}`,
              gate,
            }
          }
        }
        const action = gate === undefined ? parsed.action : { ...parsed.action, gate }
        const after = reduce(before, action)
        recordTaskRef(db, agent.session.id, active.id, 'review', 'success', {
          stage: after.tasks.find(task => task.id === active.id)?.stage ?? '',
          state: after,
          summary: gate === 'approved' || parsed.action.approved ? 'approved' : 'revise',
          detail: JSON.stringify({
            approved: parsed.action.approved,
            gate: gate ?? null,
            stage: after.tasks.find(task => task.id === active.id)?.stage ?? '',
          }),
        })
        return {
          summary: gate === 'approved' ? approvedText : successText(parsed.action, after),
          ...(gate === undefined ? {} : { gate }),
        }
      }

      if (parsed.action.kind === 'result') {
        if (active === undefined) throw new Error('there is no active task for a final result')
        if (active.runbook !== null && active.runbook !== undefined && active.runbook.status !== 'done') {
          const view = runbookView(active.runbook)
          throw new Error(`Runbook is ${view?.status ?? 'incomplete'}; finish all steps with run.complete before a final result.`)
        }
        const ref = currentInstructionRef(db, before.mode)
        const result = saveTaskResult(db, agent.session.id, active.id, {
          summary: args.summary,
          files: args.files,
          checks: args.checks,
          criteria: args.criteria,
          notes: args.notes,
          mode: before.mode,
          promptId: ref.promptId,
          promptRevisionId: ref.revisionId,
        })
        recordTaskRef(db, agent.session.id, active.id, 'result', result.status === 'passed' ? 'success' : 'failed', {
          stage: active.stage,
          state: before,
          error: result.errors.join(' '),
          summary: result.summary,
          detail: JSON.stringify({
            files: result.files,
            checks: result.checks,
            criteria: result.criteria,
            notes: result.notes,
            status: result.status,
            errors: result.errors,
          }),
        })
        if (result.status !== 'passed') {
          throw new Error(`Final result is not passing: ${result.errors.join(' ')}`)
        }
        const plan = getTaskMemory(db, agent.session.id, active.id).plan
        const reportText = taskReportMarkdown(
          { ...active, status: 'done', finishedAt: active.finishedAt ?? nowIso() },
          result,
          plan,
        )
        const reportPath = await writeTaskReportFile(agent.session.header?.cwd, active.id, reportText)
        saveTaskReport(db, agent.session.id, active.id, {
          full: reportText,
          compressed: result.summary,
          files: result.files,
        })
        archiveCompletedTask(ctx, db, agent.session, active, before.mode)
        return { summary: `Final result passed for ${active.id}; task marked done${reportPath === null ? '' : `; report saved at ${reportPath}`}.` }
      }

      const after = reduce(before, parsed.action)
      const doneTask = parsed.action.kind === 'status' && parsed.action.status === 'done'
        ? before.tasks.find(task => task.id === parsed.action.id)
        : undefined
      if (after === before && parsed.action.kind !== 'off') {
        if (doneTask !== undefined) assertFinalResult(db, agent.session.id, doneTask.id, before.mode)
        throw new Error('the AI Pilot board did not change; check the task id and status')
      }
      if (doneTask !== undefined) {
        assertFinalResult(db, agent.session.id, doneTask.id, before.mode)
        archiveCompletedTask(ctx, db, agent.session, doneTask, before.mode)
      }
      if (parsed.action.kind === 'status' && parsed.action.status === 'blocked' && active !== undefined) {
        recordTaskRef(db, agent.session.id, active.id, 'status', 'failed', {
          stage: active.stage,
          state: before,
          error: 'task blocked',
          detail: 'Task blocked by the agent.',
        })
      }
      return { summary: toolSummary(parsed.action, after) }
    },
  }, {
    when: ({ agent }) => handle.stateOf(agent.session).active,
  })

  ctx.effect(() => ctx.tools.guard((exec) => {
    const agent = exec.agent
    if (agent === undefined) return undefined
    const state = handle.stateOf(agent.session)
    if (!state.active) return undefined
    const task = activeTask(state)
    if (new Set(['subagent', 'subagent_fork', 'workflow']).has(exec.name)) {
      return 'AI Pilot works only in the current chat; subagents, new sessions, and workflow delegation are disabled for the active task.'
    }
    if (task === undefined || task.stage === 'done') return undefined
    return planningGuardReason(state, exec) ?? undefined
  }), 'aipilot: planning guard')

  ctx.inject(['commands'], (commandCtx) => {
    commandCtx.commands.register({
      name: 'aipilot',
      description: 'Control the task AI Pilot: modes, tasks, and the active task',
      input: {
        hint: `[mode <${COMMAND_MODES.join('|')}|off> | add <title> | start [id] | execute | revise | status <id> queued|blocked|done | remove <id> | auto on|off | force on|off | depth <${DEPTH_LEVELS.join('|')}|auto> | translate <lang> [--recraft] | clear | reset | off | list]`,
      },      handler: ({ agent, rawInput }) => {
        const parsed = parseCommand(rawInput)
        if (!parsed.ok) return { kind: 'error', text: parsed.error }
        const action = parsed.action
        const before = handle.stateOf(agent.session)

        if (action.kind === 'start') {
          const task = resolveTask(before, action.id)
          if (task === undefined) {
            return { kind: 'error', text: 'No task to start. Add one first: /aipilot add <title>' }
          }
          if (task.status === 'active') {
            return { kind: 'error', text: `Task ${task.id} is already active; send a message to continue it.` }
          }
          // Let the command lifecycle append its successful `command/done`
          // first: the next turn's prompt and tool admission then see the
          // starting task and mode. Re-read the fold in the timer so an
          // aborted/failed command or a racing start does not submit work.
          setTimeout(() => {
            try {
              const current = handle.stateOf(agent.session)
              if (!current.active || current.activeTaskId !== task.id) {
                ctx.logger.warn('AI Pilot: start %s did not commit; skipping follow-up', task.id)
                return
              }
              const currentTask = current.tasks.find(item => item.id === task.id) ?? task
              titleTaskSession(ctx, agent.session, currentTask)
              agent.followup({
                id: randomUUID(),
                role: 'user',
                content: [{ type: 'text', text: taskKickoffPrompt(currentTask, resolveLanguage(getLanguageSettings(db), currentTask.title)) }],
                source: { kind: 'aipilot-phase' },
              })
            } catch (error) {
              ctx.logger.warn('AI Pilot: failed to start the queued task: %o', error)
            }
          }, 0)
          return {
            kind: 'success',
            text: `Started ${task.id} in ${before.mode} mode: ${task.title}`,
          }
        }

        if (action.kind === 'execute' || action.kind === 'revise') {
          const task = activeTask(before)
          if (task === undefined) return { kind: 'error', text: 'There is no active task.' }
          const after = reduce(before, action)
          if (after === before) return { kind: 'error', text: 'The task stage did not change.' }
          const expected = action.kind === 'execute' ? 'executing' : 'planning'
          const kind = action.kind === 'execute' ? 'execute' : 'revise'
          scheduleStageFollowup(ctx, db, handle, agent, task.id, expected, kind, false)
          return { kind: 'success', text: successText(action, after) }
        }

        if (action.kind === 'status' && action.status === 'done') {
          const task = before.tasks.find(item => item.id === action.id)
          if (task !== undefined) {
            if (getTaskResult(db, agent.session.id, task.id) === null) {
              const manual = saveManualResult(db, agent.session.id, task, before.mode)
              recordTaskRef(db, agent.session.id, task.id, 'result', 'success', {
                stage: task.stage,
                state: before,
                summary: manual.summary,
                detail: JSON.stringify({ manual: true, files: manual.files, checks: manual.checks }),
              })
            } else {
              try {
                assertFinalResult(db, agent.session.id, task.id, before.mode)
              } catch (error) {
                return { kind: 'error', text: error instanceof Error ? error.message : String(error) }
              }
            }
          }
        }

        if (action.kind === 'list') {
          const summary = before.tasks.length === 0
            ? 'The board is empty.'
            : before.tasks.map(task => `${task.id} [${task.status}] ${task.title}`).join('\n')
          return { kind: 'success', text: summary }
        }

        const after = reduce(before, action)
        if (after === before && action.kind !== 'mode' && action.kind !== 'off' && action.kind !== 'auto') {
          return { kind: 'error', text: 'No change: check the task id, status, or board limit.' }
        }
        if (action.kind === 'status' && action.status === 'done') {
          const doneTask = before.tasks.find(item => item.id === action.id)
          if (doneTask !== undefined) archiveCompletedTask(ctx, db, agent.session, doneTask, before.mode)
        }
        if (action.kind === 'status' && action.status === 'blocked') {
          const blockedTask = before.tasks.find(item => item.id === action.id)
          if (blockedTask !== undefined) {
            recordTaskRef(db, agent.session.id, blockedTask.id, 'status', 'failed', {
              stage: blockedTask.stage,
              state: before,
              error: 'task blocked',
            })
          }
        }
        return { kind: 'success', text: successText(action, after) }
      },
    })
  })

  ctx.inject(['webServer', 'connection'], (webCtx) => {
    webServerOrigin = webCtx.webServer.getOrigin()
    const manager = createWebServer({
      readConfig: () => getWebServerConfig(db),
      writeConfig: (config) => setWebServerConfig(db, config),
      targetOrigin: () => webServerOrigin,
      bootstrapAuth: () => mintDshBrowserCookie(webCtx.connection, webServerOrigin),
      version: packageVersion(),
    })
    webServerManager = manager
    webCtx.effect(() => {
      void manager.apply()
      return () => {
        if (webServerManager === manager) webServerManager = null
        void manager.close()
      }
    }, 'aipilot: web access')
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'exact',
      path: '/aipilot/api',
      handler: (req, res) => {
        const rejection = webCtx.connection.requestRejection({ headers: req.headers })
        if (rejection !== undefined) {
          res.writeHead(rejection)
          res.end()
          return
        }
        handleAipilotApi(db, req, res, { sessions, prompts, handle, agents })
      },
    }), 'aipilot: settings API')
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'exact',
      path: '/aipilot/markdown/asset',
      handler: (req, res) => {
        const rejection = webCtx.connection.requestRejection({ headers: req.headers })
        if (rejection !== undefined) {
          res.writeHead(rejection)
          res.end()
          return
        }
        serveMarkdownAsset(req, res, sessions, db)
      },
    }), 'aipilot: markdown assets')
  })
}



