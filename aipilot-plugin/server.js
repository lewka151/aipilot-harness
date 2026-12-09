#!/usr/bin/env node
/**
 * AI Pilot shared history server.
 *
 * Run it on one machine on the LAN (or a VPS), then point every AI Pilot
 * plugin installation at this host/port and token. The server stores request
 * history from all devices and hands out short leases so two devices do not
 * start the same deduplicated run.
 *
 * Usage:
 *   node server.js --host 0.0.0.0 --port 8787 --token <secret>
 *   AIPILOT_SERVER_TOKEN=<secret> node server.js --port 8787
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import http from 'node:http'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

function arg(name, fallback) {
  const index = process.argv.indexOf(name)
  return index >= 0 && process.argv[index + 1] !== undefined ? process.argv[index + 1] : fallback
}

const host = arg('--host', process.env.AIPILOT_SERVER_HOST ?? '0.0.0.0')
const port = Math.max(1, Math.min(65535, Number(arg('--port', process.env.AIPILOT_SERVER_PORT ?? '8787')) || 8787))
const dataDir = arg('--data', process.env.AIPILOT_SERVER_DATA ?? join(process.cwd(), 'aipilot-server'))
const configuredToken = arg('--token', process.env.AIPILOT_SERVER_TOKEN ?? '')
const token = configuredToken !== '' ? configuredToken : randomBytes(18).toString('hex')
const serverId = createHash('sha256').update(`${host}:${port}:${dataDir}`).digest('hex').slice(0, 16)

mkdirSync(dataDir, { recursive: true })
const db = new DatabaseSync(join(dataDir, 'server.db'))
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS history (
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
    updated_at TEXT,
    received_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS history_created ON history(created_at DESC);
  CREATE TABLE IF NOT EXISTS leases (
    request_id TEXT PRIMARY KEY,
    device_id TEXT NOT NULL,
    dedupe_key TEXT,
    expires_at INTEGER NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS leases_dedupe ON leases(dedupe_key, expires_at);
`)

function nowIso() {
  return new Date().toISOString()
}

function json(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
    'x-content-type-options': 'nosniff',
  })
  res.end(body)
}

function authorized(req) {
  const header = String(req.headers.authorization ?? '')
  const prefix = 'Bearer '
  if (!header.startsWith(prefix)) return false
  const given = Buffer.from(header.slice(prefix.length), 'utf8')
  const expected = Buffer.from(token, 'utf8')
  if (given.length !== expected.length) return false
  return timingSafeEqual(given, expected)
}

function readBody(req, limit = 2_000_000) {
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
      try {
        resolve(chunks.length === 0 ? {} : JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(Object.assign(new Error('invalid JSON body'), { status: 400 }))
      }
    })
    req.on('error', (error) => {
      if (settled) return
      settled = true
      reject(error)
    })
  })
}

function historyItem(input) {
  if (typeof input?.requestId !== 'string' || input.requestId === '' || input.requestId.length > 200) {
    throw Object.assign(new Error('requestId is required (max 200 chars)'), { status: 400 })
  }
  return {
    requestId: input.requestId,
    deviceId: String(input.deviceId ?? '').slice(0, 200),
    sessionId: input.sessionId === null || input.sessionId === undefined ? null : String(input.sessionId).slice(0, 200),
    taskId: input.taskId === null || input.taskId === undefined ? null : String(input.taskId).slice(0, 100),
    kind: String(input.kind ?? '').slice(0, 40),
    mode: String(input.mode ?? '').slice(0, 40),
    language: String(input.language ?? '').slice(0, 20),
    status: String(input.status ?? '').slice(0, 40),
    error: String(input.error ?? '').slice(0, 4000),
    summary: String(input.summary ?? '').slice(0, 4000),
    createdAt: String(input.createdAt ?? nowIso()).slice(0, 64),
    updatedAt: String(input.updatedAt ?? input.createdAt ?? nowIso()).slice(0, 64),
  }
}

function upsertHistory(item) {
  db.prepare(`
    INSERT INTO history
      (request_id, device_id, session_id, task_id, kind, mode, language, status, error, summary, created_at, updated_at, received_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(request_id) DO UPDATE SET
      device_id = excluded.device_id,
      session_id = excluded.session_id,
      task_id = excluded.task_id,
      kind = excluded.kind,
      mode = excluded.mode,
      language = excluded.language,
      status = excluded.status,
      error = excluded.error,
      summary = excluded.summary,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at,
      received_at = excluded.received_at
    WHERE excluded.updated_at >= history.updated_at
  `).run(
    item.requestId, item.deviceId, item.sessionId, item.taskId, item.kind, item.mode,
    item.language, item.status, item.error, item.summary, item.createdAt, item.updatedAt, nowIso(),
  )
}

function historyRows(limit, since) {
  const rows = since === null
    ? db.prepare('SELECT * FROM history ORDER BY updated_at DESC LIMIT ?').all(limit)
    : db.prepare('SELECT * FROM history WHERE updated_at > ? ORDER BY updated_at DESC LIMIT ?').all(since, limit)
  return rows.map(row => ({
    requestId: row.request_id,
    deviceId: row.device_id,
    sessionId: row.session_id,
    taskId: row.task_id,
    kind: row.kind,
    mode: row.mode,
    language: row.language,
    status: row.status,
    error: row.error,
    summary: row.summary,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    receivedAt: row.received_at,
  }))
}

function acquire(input) {
  const requestId = String(input.requestId ?? '')
  const deviceId = String(input.deviceId ?? '')
  const dedupeKey = input.dedupeKey === null || input.dedupeKey === undefined
    ? null
    : String(input.dedupeKey).slice(0, 200)
  if (requestId === '' || deviceId === '') {
    throw Object.assign(new Error('requestId and deviceId are required'), { status: 400 })
  }
  const ttlMs = Math.max(10_000, Math.min(3_600_000, Number(input.ttlMs) || 600_000))
  const now = Date.now()
  const expiresAt = now + ttlMs
  db.exec('BEGIN IMMEDIATE')
  try {
    db.prepare('DELETE FROM leases WHERE expires_at <= ?').run(now)
    if (dedupeKey !== null) {
      const other = db.prepare(`
        SELECT request_id, device_id FROM leases WHERE dedupe_key = ? AND device_id <> ? AND expires_at > ?
      `).get(dedupeKey, deviceId, now)
      if (other !== undefined) {
        db.exec('ROLLBACK')
        const error = new Error('the same request is already running on another device')
        error.status = 409
        error.body = { deviceId: other.device_id, requestId: other.request_id }
        throw error
      }
    }
    db.prepare(`
      INSERT INTO leases (request_id, device_id, dedupe_key, expires_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(request_id) DO UPDATE SET
        device_id = excluded.device_id,
        dedupe_key = excluded.dedupe_key,
        expires_at = excluded.expires_at,
        updated_at = excluded.updated_at
    `).run(requestId, deviceId, dedupeKey, expiresAt, nowIso())
    db.exec('COMMIT')
    return { requestId, deviceId, dedupeKey, expiresAt }
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}

function release(input) {
  const requestId = String(input.requestId ?? '')
  const deviceId = String(input.deviceId ?? '')
  const result = db.prepare('DELETE FROM leases WHERE request_id = ? AND device_id = ?').run(requestId, deviceId)
  return { released: Number(result.changes) }
}

const server = http.createServer(async (req, res) => {
  if (String(req.url ?? '').length > 4096) {
    json(res, 414, { ok: false, error: 'request URL is too long' })
    return
  }
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
  try {
    if (req.method === 'GET' && url.pathname === '/v1/health') {
      json(res, 200, {
        ok: true,
        server: 'aipilot',
        serverId,
        version: 1,
        time: nowIso(),
      })
      return
    }
    if (!authorized(req)) {
      json(res, 401, { ok: false, error: 'unauthorized' })
      return
    }
    if (req.method === 'GET' && url.pathname === '/v1/history') {
      const limit = Math.max(1, Math.min(1000, Number(url.searchParams.get('limit')) || 500))
      const since = url.searchParams.get('since')
      json(res, 200, { ok: true, items: historyRows(limit, since) })
      return
    }
    if (req.method === 'POST' && url.pathname === '/v1/history') {
      const body = await readBody(req)
      const items = Array.isArray(body.items) ? body.items : [body]
      let accepted = 0
      db.exec('BEGIN IMMEDIATE')
      try {
        for (const raw of items) {
          upsertHistory(historyItem(raw))
          accepted += 1
        }
        db.exec('COMMIT')
      } catch (error) {
        if (db.isTransaction) db.exec('ROLLBACK')
        throw error
      }
      json(res, 200, { ok: true, accepted })
      return
    }
    if (req.method === 'POST' && url.pathname === '/v1/requests/acquire') {
      json(res, 200, { ok: true, lease: acquire(await readBody(req)) })
      return
    }
    if (req.method === 'POST' && url.pathname === '/v1/requests/release') {
      json(res, 200, { ok: true, ...release(await readBody(req)) })
      return
    }
    json(res, 404, { ok: false, error: 'not found' })
  } catch (error) {
    json(res, Number(error?.status) || 500, {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      ...(error?.body === undefined ? {} : error.body),
    })
  }
})

server.requestTimeout = 30_000
server.headersTimeout = 10_000
server.keepAliveTimeout = 5_000
server.maxHeadersCount = 64
server.on('clientError', (_error, socket) => {
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')
})

server.listen(port, host, () => {
  console.log(`AI Pilot server listening on http://${host}:${port}`)
  console.log(`Server id: ${serverId}`)
  console.log(`Data: ${join(dataDir, 'server.db')}`)
  console.log(`Token: ${token}`)
  if (configuredToken === '') {
    console.log('Generated a token because none was supplied. Save it in every plugin installation.')
  }
})

function shutdown() {
  server.close(() => {
    try { db.close() } catch { /* ignore */ }
    process.exit(0)
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
