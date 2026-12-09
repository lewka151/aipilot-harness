import { createHash } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'but', 'you', 'your', 'our', 'its', 'can', 'will',
  'would', 'should', 'could', 'about', 'after', 'before', 'when', 'then', 'than',
  'they', 'them', 'their', 'there', 'here', 'what', 'which', 'while', 'where',
  'и', 'в', 'во', 'на', 'с', 'со', 'к', 'ко', 'о', 'об', 'от', 'до', 'по', 'из',
  'за', 'для', 'не', 'ни', 'но', 'что', 'как', 'это', 'этот', 'эта', 'эти', 'тот',
  'при', 'или', 'уже', 'ещё', 'еще', 'все', 'всё', 'если', 'то', 'так', 'же',
  'быть', 'был', 'была', 'было', 'были', 'есть', 'мы', 'вы', 'они', 'она', 'оно',
  'я', 'ты', 'его', 'её', 'ее', 'их', 'нас', 'вас', 'них', 'себя', 'свой', 'своя',
  'своё', 'свое', 'также', 'только', 'уже', 'через', 'между', 'после', 'перед',
])

export function projectMemoryPath(cwd) {
  return join(cwd, '.aipilot', 'memory.db')
}

/** Open the project-local memory database. Reads do not create it. */
export function openProjectMemory(cwd, options = {}) {
  const create = options.create === true
  const path = projectMemoryPath(cwd)
  if (!create && !existsSync(path)) return null
  if (create) mkdirSync(join(cwd, '.aipilot'), { recursive: true })
  const db = new DatabaseSync(path, create ? {} : { readOnly: true })
  if (create) {
    db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS chunks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        task_id TEXT NOT NULL,
        task_title TEXT NOT NULL,
        title TEXT NOT NULL,
        text TEXT NOT NULL,
        keywords TEXT NOT NULL,
        tokens INTEGER NOT NULL,
        content_hash TEXT NOT NULL UNIQUE,
        prompt_id INTEGER,
        prompt_revision_id INTEGER,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS chunks_created ON chunks(created_at DESC);
    `)
  }
  return db
}

function nowIso() {
  return new Date().toISOString()
}

function tokenize(text) {
  const matches = String(text ?? '').toLowerCase().match(/[\p{L}\p{N}_-]{3,}/gu)
  return matches === null ? [] : matches.filter(word => !STOPWORDS.has(word))
}

export function keywordsOf(text, limit = 10) {
  const counts = new Map()
  for (const word of tokenize(text)) counts.set(word, (counts.get(word) ?? 0) + 1)
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word)
}

export function estimateTokens(text) {
  return Math.max(1, Math.ceil(String(text ?? '').length / 4))
}

/** Split a task result into compact, semantically related chunks. */
export function semanticChunks(input, maxChars = 620, maxChunks = 8) {
  const parts = [
    `Task: ${input.taskTitle ?? input.title ?? ''}`.trim(),
    input.summary === undefined || input.summary === '' ? '' : `Result: ${input.summary}`,
    input.files !== undefined && input.files.length > 0 ? `Files: ${input.files.join(', ')}` : '',
    input.checks !== undefined && input.checks.length > 0 ? `Checks: ${input.checks.join('; ')}` : '',
    input.plan === undefined || input.plan === '' ? '' : `Plan: ${input.plan}`,
    input.notes === undefined || input.notes === '' ? '' : `Notes: ${input.notes}`,
  ].filter(Boolean)
  const blocks = []
  for (const part of parts) {
    for (const paragraph of String(part).split(/\n{2,}/)) {
      const text = paragraph.trim()
      if (text === '') continue
      if (text.length <= maxChars) {
        blocks.push(text)
        continue
      }
      const sentences = text.split(/(?<=[.!?。！？])\s+/u)
      let current = ''
      for (const sentence of sentences) {
        if (current !== '' && (current.length + sentence.length + 1) > maxChars) {
          blocks.push(current.trim())
          current = ''
        }
        if (sentence.length > maxChars) {
          for (let offset = 0; offset < sentence.length; offset += maxChars) {
            blocks.push(sentence.slice(offset, offset + maxChars).trim())
          }
        } else {
          current += `${current === '' ? '' : ' '}${sentence}`
        }
      }
      if (current.trim() !== '') blocks.push(current.trim())
    }
  }
  const merged = []
  let buffer = ''
  for (const block of blocks) {
    if (buffer === '') {
      buffer = block
    } else if ((buffer.length + block.length + 2) <= maxChars) {
      buffer = `${buffer}\n${block}`
    } else {
      merged.push(buffer)
      buffer = block
    }
  }
  if (buffer !== '') merged.push(buffer)
  return merged.slice(0, maxChunks)
}

export function archiveTask(cwd, input) {
  const db = openProjectMemory(cwd, { create: true })
  if (db === null) return { path: projectMemoryPath(cwd), chunks: 0 }
  const title = String(input.taskTitle ?? input.title ?? 'Task').slice(0, 200)
  const chunks = semanticChunks(input)
  const created = input.createdAt ?? nowIso()
  let inserted = 0
  for (let index = 0; index < chunks.length; index += 1) {
    const text = chunks[index]
    const hash = createHash('sha256')
      .update(`${input.sessionId}:${input.taskId}:${index}:${text}`)
      .digest('hex')
    const result = db.prepare(`
      INSERT OR IGNORE INTO chunks
        (session_id, task_id, task_title, title, text, keywords, tokens, content_hash, prompt_id, prompt_revision_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(input.sessionId ?? ''), String(input.taskId ?? ''), title,
      `${title} #${index + 1}`, text, keywordsOf(`${title}\n${text}`).join(' '),
      estimateTokens(text), hash,
      input.promptId ?? null, input.promptRevisionId ?? null, created,
    )
    if (Number(result.changes) > 0) inserted += 1
  }
  db.prepare(`
    INSERT INTO meta (key, value, updated_at) VALUES ('last_task', ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(String(input.taskId ?? ''), created)
  db.close()
  return { path: projectMemoryPath(cwd), chunks: inserted }
}

export function recallChunks(cwd, query, options = {}) {
  if (!cwd) return { text: '', chunks: [] }
  const db = openProjectMemory(cwd)
  if (db === null) return { text: '', chunks: [] }
  const limit = Math.max(1, Math.min(10, Number(options.limit) || 3))
  const maxChars = Math.max(300, Math.min(8000, Number(options.maxChars) || 1200))
  const words = new Set(tokenize(query))
  const rows = db.prepare('SELECT * FROM chunks ORDER BY id DESC LIMIT 200').all()
  const scored = rows.map(row => {
    const keywords = String(row.keywords ?? '').split(' ').filter(Boolean)
    const overlap = keywords.reduce((score, word) => score + (words.has(word) ? 1 : 0), 0)
    return { row, score: overlap }
  })
  scored.sort((a, b) => b.score - a.score || Number(b.row.id) - Number(a.row.id))
  const picked = scored.filter(item => item.score > 0).slice(0, limit)
  const fallback = picked.length === 0 ? scored.slice(0, Math.min(limit, 1)) : picked
  const chunks = []
  let text = ''
  for (const { row } of fallback) {
    const line = `- [${row.task_title}] ${row.text}`.replace(/\s+/g, ' ').trim()
    if (text.length + line.length + 1 > maxChars) break
    text += `${text === '' ? '' : '\n'}${line}`
    chunks.push({
      id: Number(row.id),
      taskId: String(row.task_id),
      title: String(row.task_title),
      text: String(row.text),
      keywords: String(row.keywords ?? '').split(' ').filter(Boolean),
    })
  }
  db.close()
  return { text, chunks }
}

export function listChunks(cwd, limit = 20) {
  if (!cwd) return []
  const db = openProjectMemory(cwd)
  if (db === null) return []
  const rows = db.prepare('SELECT * FROM chunks ORDER BY id DESC LIMIT ?').all(Math.max(1, Math.min(100, limit)))
  db.close()
  return rows.map(row => ({
    id: Number(row.id),
    taskId: String(row.task_id),
    taskTitle: String(row.task_title),
    title: String(row.title),
    text: String(row.text),
    keywords: String(row.keywords ?? '').split(' ').filter(Boolean),
    tokens: Number(row.tokens),
    promptId: row.prompt_id === null ? null : Number(row.prompt_id),
    promptRevisionId: row.prompt_revision_id === null ? null : Number(row.prompt_revision_id),
    createdAt: String(row.created_at),
  }))
}

export function projectMemoryInfo(cwd) {
  const path = projectMemoryPath(cwd)
  if (!existsSync(path)) return { path, exists: false, chunks: 0, tokens: 0 }
  const db = openProjectMemory(cwd)
  if (db === null) return { path, exists: false, chunks: 0, tokens: 0 }
  const row = db.prepare('SELECT COUNT(*) AS chunks, COALESCE(SUM(tokens), 0) AS tokens FROM chunks').get()
  db.close()
  return { path, exists: true, chunks: Number(row?.chunks ?? 0), tokens: Number(row?.tokens ?? 0) }
}
