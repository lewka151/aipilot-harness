/**
 * AI Pilot web access.
 *
 * A small authenticated reverse proxy for the DeepSeek Harness Web UI. It keeps
 * the native project picker, chats, questions and AI Pilot modes, but adds a
 * login wall, a separate port and a mobile-friendly stylesheet.
 *
 * The proxy is intentionally self-contained: the host plugin owns its lifecycle
 * and passes the live DSH origin from the `webServer` service.
 */
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import http from 'node:http'
import https from 'node:https'

export const WEB_ACCESS = ['local', 'lan', 'internet']
export const WEB_COOKIE = 'aipilot_web_session'
export const WEB_LOGIN_PATH = '/__aipilot/login'
export const WEB_LOGOUT_PATH = '/__aipilot/logout'
export const WEB_HEALTH_PATH = '/__aipilot/health'
export const WEB_CSS_PATH = '/__aipilot/web.css'

export const DEFAULT_WEB_CONFIG = Object.freeze({
  enabled: false,
  access: 'local',
  port: 3331,
  username: 'admin',
  passwordHash: '',
  passwordSalt: '',
  passwordUpdatedAt: '',
  sessionSecret: '',
  sessionHours: 12,
  publicUrl: '',
  trustProxy: false,
  twoFactorEnabled: false,
  twoFactorSecret: '',
})

const MIN_PASSWORD = 8
const MAX_BODY = 16 * 1024
const LOGIN_WINDOW_MS = 5 * 60 * 1000
const LOGIN_MAX_FAILURES = 5
const LOGIN_BLOCK_MS = 5 * 60 * 1000

const MOBILE_CSS = `/* AI Pilot web access */
.dsh-aipilot-tool-btn{display:none!important}
.dsh-aipilot-web-entry{display:none!important}
.dsh-aipilot-settings-dialog{display:none!important}
html,body{height:100%;overscroll-behavior-y:none;-webkit-text-size-adjust:100%}
body{padding-bottom:env(safe-area-inset-bottom)}
@supports (height: 100dvh){
  .dsh-app,.dsh-shell{min-height:100dvh}
}
@media (max-width:760px){
  .dsh-aipilot-panel,.dsh-aipilot-current{max-width:calc(100vw - 16px)}
  .dsh-aipilot-mode-btn{min-height:40px}
  .dsh-aipilot-dialog-body{padding-bottom:calc(18px + env(safe-area-inset-bottom))}
}
@media (pointer:coarse){
  .dsh-aipilot-mode-btn,.dsh-aipilot-btn,.dsh-aipilot-icon-btn{min-height:44px}
}
`

function clampInt(value, min, max, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.max(min, Math.min(max, Math.trunc(number)))
}

function cleanText(value, max) {
  return String(value ?? '').trim().slice(0, max)
}

function normalisePublicUrl(value) {
  const text = cleanText(value, 500)
  if (text === '') return ''
  try {
    const url = new URL(text)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    url.hash = ''
    return url.toString().replace(/\/$/, '')
  } catch {
    return ''
  }
}

function normaliseAccess(value, fallback = 'local') {
  return WEB_ACCESS.includes(value) ? value : fallback
}

function normaliseUsername(value) {
  const text = cleanText(value, 64)
  return /^[A-Za-z0-9._-]{1,64}$/.test(text) ? text : 'admin'
}

function bindHostFor(access) {
  return access === 'local' ? '127.0.0.1' : '0.0.0.0'
}

export function createPasswordRecord(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    throw new Error(`password must contain at least ${MIN_PASSWORD} characters`)
  }
  if (password.length > 512) throw new Error('password is too long')
  const salt = randomBytes(16)
  const hash = scryptSync(password, salt, 64)
  return {
    passwordHash: hash.toString('hex'),
    passwordSalt: salt.toString('hex'),
    passwordUpdatedAt: new Date().toISOString(),
    sessionSecret: randomBytes(32).toString('hex'),
  }
}

export function verifyWebPassword(config, password) {
  if (typeof password !== 'string' || typeof config?.passwordHash !== 'string' || config.passwordHash === '') {
    return false
  }
  try {
    const salt = Buffer.from(config.passwordSalt, 'hex')
    const expected = Buffer.from(config.passwordHash, 'hex')
    const actual = scryptSync(password, salt, expected.length)
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  } catch {
    return false
  }
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/** Encode bytes as RFC 4648 base32 without padding. */
export function base32Encode(bytes) {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  return out
}

/** Decode RFC 4648 base32; spaces, dashes and padding are ignored. */
export function base32Decode(input) {
  const text = String(input ?? '').toUpperCase().replace(/[\s=-]/g, '')
  let bits = 0
  let value = 0
  const out = []
  for (const char of text) {
    const index = BASE32_ALPHABET.indexOf(char)
    if (index < 0) throw new Error('invalid base32 secret')
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

export function generateTotpSecret(bytes = 20) {
  return base32Encode(randomBytes(Math.max(10, Math.min(64, Number(bytes) || 20))))
}

/** RFC 6238 TOTP, SHA-1, 6 digits, 30-second period. */
export function totpCode(secret, now = Date.now(), period = 30, digits = 6) {
  const counter = Math.floor(now / 1000 / period)
  const buffer = Buffer.alloc(8)
  buffer.writeBigUInt64BE(BigInt(counter))
  const mac = createHmac('sha1', base32Decode(secret)).update(buffer).digest()
  const offset = mac[mac.length - 1] & 0x0f
  const binary = ((mac[offset] & 0x7f) << 24)
    | ((mac[offset + 1] & 0xff) << 16)
    | ((mac[offset + 2] & 0xff) << 8)
    | (mac[offset + 3] & 0xff)
  return String(binary % (10 ** digits)).padStart(digits, '0')
}

/** Accept the current code and one adjacent time step in each direction. */
export function verifyTotp(secret, code, window = 1, now = Date.now()) {
  if (typeof secret !== 'string' || secret === '' || !/^\d{6}$/.test(String(code ?? ''))) return false
  const expected = String(code)
  for (let offset = -Math.abs(window); offset <= Math.abs(window); offset += 1) {
    const candidate = totpCode(secret, now + offset * 30_000)
    if (candidate.length === expected.length && timingSafeEqual(Buffer.from(candidate), Buffer.from(expected))) return true
  }
  return false
}

export function otpauthUri(secret, account = 'admin', issuer = 'AI Pilot') {
  const label = encodeURIComponent(`${issuer}:${account}`)
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  })
  return `otpauth://totp/${label}?${params.toString()}`
}

export function normalizeWebConfig(input, previous = DEFAULT_WEB_CONFIG) {
  const source = input !== null && typeof input === 'object' ? input : {}
  const access = normaliseAccess(source.access, previous.access)
  const newPassword = typeof source.password === 'string' && source.password !== ''
  let record = newPassword
    ? createPasswordRecord(source.password)
    : {
        passwordHash: typeof source.passwordHash === 'string' ? source.passwordHash : previous.passwordHash,
        passwordSalt: typeof source.passwordSalt === 'string' ? source.passwordSalt : previous.passwordSalt,
        passwordUpdatedAt: typeof source.passwordUpdatedAt === 'string' ? source.passwordUpdatedAt : previous.passwordUpdatedAt,
        sessionSecret: typeof source.sessionSecret === 'string' ? source.sessionSecret : previous.sessionSecret,
      }
  return {
    ...DEFAULT_WEB_CONFIG,
    enabled: source.enabled === undefined ? previous.enabled === true : source.enabled === true,
    access,
    port: clampInt(source.port ?? previous.port, 1024, 65535, DEFAULT_WEB_CONFIG.port),
    username: normaliseUsername(source.username ?? previous.username),
    ...record,
    sessionHours: clampInt(source.sessionHours ?? previous.sessionHours, 1, 168, DEFAULT_WEB_CONFIG.sessionHours),
    publicUrl: normalisePublicUrl(source.publicUrl ?? previous.publicUrl),
    trustProxy: source.trustProxy === undefined ? previous.trustProxy === true : source.trustProxy === true,
    twoFactorEnabled: source.twoFactorEnabled === undefined
      ? previous.twoFactorEnabled === true
      : source.twoFactorEnabled === true,
    twoFactorSecret: typeof source.twoFactorSecret === 'string'
      ? source.twoFactorSecret.replace(/[^A-Z2-7]/gi, '').toUpperCase().slice(0, 128)
      : (typeof previous.twoFactorSecret === 'string' ? previous.twoFactorSecret : ''),
  }
}

export function publicWebConfig(config, status = {}) {
  return {
    enabled: config.enabled === true,
    access: config.access,
    host: bindHostFor(config.access),
    port: config.port,
    username: config.username,
    hasPassword: typeof config.passwordHash === 'string' && config.passwordHash !== '',
    passwordUpdatedAt: config.passwordUpdatedAt,
    sessionHours: config.sessionHours,
    publicUrl: config.publicUrl,
    trustProxy: config.trustProxy,
    twoFactorEnabled: config.twoFactorEnabled === true,
    running: status.running === true,
    startedAt: status.startedAt ?? '',
    error: status.error ?? '',
    urls: status.urls ?? [],
    targetOrigin: status.targetOrigin ?? '',
  }
}

function cookieValue(config) {
  const expires = Date.now() + config.sessionHours * 60 * 60 * 1000
  const payload = Buffer.from(JSON.stringify({ u: config.username, exp: expires }), 'utf8').toString('base64url')
  const signature = createHmac('sha256', config.sessionSecret).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

function readCookie(req, name) {
  const header = String(req.headers.cookie ?? '')
  for (const part of header.split(';')) {
    const index = part.indexOf('=')
    if (index < 0) continue
    if (part.slice(0, index).trim() !== name) continue
    return decodeURIComponent(part.slice(index + 1).trim())
  }
  return ''
}

export function verifySessionCookie(config, value) {
  if (typeof value !== 'string' || value === '' || config.sessionSecret === '') return false
  const index = value.lastIndexOf('.')
  if (index <= 0) return false
  const payload = value.slice(0, index)
  const signature = value.slice(index + 1)
  const expected = createHmac('sha256', config.sessionSecret).update(payload).digest('base64url')
  const given = Buffer.from(signature, 'utf8')
  const wanted = Buffer.from(expected, 'utf8')
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return false
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (data?.u !== config.username) return false
    if (!Number.isFinite(data?.exp) || data.exp < Date.now()) return false
    return true
  } catch {
    return false
  }
}

function parseCookies(req) {
  return {
    session: readCookie(req, WEB_COOKIE),
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function safeNext(value) {
  const text = String(value ?? '')
  if (!text.startsWith('/') || text.startsWith('//') || text.includes('\r') || text.includes('\n')) return '/'
  return text.slice(0, 2000)
}

function requestIsSecure(req, config) {
  if (req.socket?.encrypted === true) return true
  if (config.trustProxy !== true) return false
  return String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() === 'https'
}

function cookieHeader(config, secure) {
  const attributes = [
    `${WEB_COOKIE}=${encodeURIComponent(cookieValue(config))}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${config.sessionHours * 60 * 60}`,
  ]
  if (secure) attributes.push('Secure')
  return attributes.join('; ')
}

function clearCookieHeader(config, secure) {
  const attributes = [`${WEB_COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0']
  if (secure) attributes.push('Secure')
  return attributes.join('; ')
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
    'x-content-type-options': 'nosniff',
  })
  res.end(body)
}

function sendText(res, status, text, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    'content-type': contentType,
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(text),
    'x-content-type-options': 'nosniff',
  })
  res.end(text)
}

function sendHtml(res, status, html, headers = {}) {
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'",
    ...headers,
    'content-length': Buffer.byteLength(html),
  })
  res.end(html)
}

function loginPage(config, next, error = '') {
  const errorBlock = error === '' ? '' : `<p class="error" role="alert">${escapeHtml(error)}</p>`
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<title>AI Pilot Web — вход</title>
<style>
:root{color-scheme:dark light;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#0e1116;color:#e7ecf3}
main{width:min(420px,100%);padding:26px;border:1px solid #2a3342;border-radius:18px;background:#151b24;box-shadow:0 24px 70px #0008}
.brand{display:flex;align-items:center;gap:10px;margin-bottom:18px;font-weight:700;letter-spacing:.02em}
.brand span{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:#2f6fed;color:#fff;font-size:18px}
h1{margin:0 0 6px;font-size:22px}
p{margin:0 0 18px;color:#9aa7b8;font-size:14px;line-height:1.45}
label{display:block;margin:12px 0 6px;color:#b9c4d3;font-size:13px}
input{width:100%;min-height:46px;padding:10px 12px;border:1px solid #334052;border-radius:10px;background:#0e131a;color:#e7ecf3;font:inherit;font-size:16px}
input:focus{outline:2px solid #4d8dff;outline-offset:1px;border-color:#4d8dff}
button{width:100%;min-height:48px;margin-top:18px;border:0;border-radius:10px;background:#2f6fed;color:#fff;font:inherit;font-weight:700;font-size:15px;cursor:pointer}
button:active{transform:translateY(1px)}
.error{padding:10px 12px;border:1px solid #7f2a2a;border-radius:9px;background:#2a1518;color:#ffb4b4;font-size:13px}
.note{margin-top:16px;color:#7f8da1;font-size:12px;line-height:1.5}
</style>
</head>
<body>
<main>
  <div class="brand"><span>AI</span> AI Pilot Web</div>
  <h1>Вход в веб-интерфейс</h1>
  <p>Доступ к чатам, проектам и задачам AI Pilot на этом компьютере.</p>
  ${errorBlock}
  <form method="post" action="${WEB_LOGIN_PATH}">
    <input type="hidden" name="next" value="${escapeHtml(next)}">
    <label for="username">Логин</label>
    <input id="username" name="username" autocomplete="username" required value="${escapeHtml(config.username)}">
    <label for="password">Пароль</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
    ${config.twoFactorEnabled ? `<label for="code">Код 2FA</label>
    <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required placeholder="6 цифр">` : ''}
    <button type="submit">Войти</button>
  </form>
  <p class="note">Пароль задаётся в AI Pilot → Настройки → Веб-сервер.${config.twoFactorEnabled ? ' Включена двухфакторная авторизация.' : ''} Сессия действует ${config.sessionHours} ч.</p>
</main>
</body>
</html>`
}

function readBody(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let settled = false
    req.on('data', (chunk) => {
      if (settled) return
      size += chunk.length
      if (size > limit) {
        settled = true
        reject(Object.assign(new Error('request body is too large'), { status: 413 }))
        req.resume()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      resolve(Buffer.concat(chunks))
    })
    req.on('error', (error) => {
      if (settled) return
      settled = true
      reject(error)
    })
  })
}

function rewriteLocation(location, req) {
  const value = String(location ?? '')
  if (!/^https?:\/\//i.test(value)) return value
  try {
    const url = new URL(value)
    const host = String(req.headers.host ?? '').replace(/^https?:\/\//i, '')
    if (host === '') return value
    return `${url.protocol}//${host}${url.pathname}${url.search}${url.hash}`
  } catch {
    return value
  }
}

function injectHtml(html) {
  const link = `<link rel="stylesheet" href="${WEB_CSS_PATH}">`
  const marker = '<script>window.__AIPILOT_WEB__=true</script>'
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, `${marker}${link}</head>`)
  return `${marker}${link}${html}`
}

export function webAccessUrls(config) {
  const urls = new Set()
  if (config.access === 'local') {
    urls.add(`http://127.0.0.1:${config.port}/`)
    urls.add(`http://localhost:${config.port}/`)
    return [...urls]
  }
  urls.add(`http://127.0.0.1:${config.port}/`)
  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family !== 'IPv4' || address.internal) continue
      urls.add(`http://${address.address}:${config.port}/`)
    }
  }
  if (config.publicUrl !== '') urls.add(`${config.publicUrl}/`)
  return [...urls]
}

function upstreamPath(target, requestUrl) {
  const base = target.pathname === '/' ? '' : target.pathname.replace(/\/$/, '')
  return `${base}${requestUrl.startsWith('/') ? requestUrl : `/${requestUrl}`}`
}

function proxyRequestHeaders(req, target, config, cookie) {
  const headers = { ...req.headers }
  delete headers.host
  headers.host = target.host
  headers['accept-encoding'] = 'identity'
  if (typeof headers.origin === 'string' && headers.origin !== '') headers.origin = target.origin
  if (typeof headers.referer === 'string' && headers.referer !== '') {
    try {
      const referer = new URL(headers.referer)
      headers.referer = `${target.origin}${referer.pathname}${referer.search}`
    } catch {
      headers.referer = target.origin
    }
  }
  headers.cookie = cookie
  headers['x-aipilot-web'] = '1'
  if (config.trustProxy === true) {
    headers['x-forwarded-proto'] = String(req.headers['x-forwarded-proto'] ?? 'http')
    headers['x-forwarded-for'] = String(req.headers['x-forwarded-for'] ?? '')
  }
  return headers
}

export function createWebServer({ readConfig, writeConfig, targetOrigin, bootstrapAuth, version = '' }) {
  let config = normalizeWebConfig(typeof readConfig === 'function' ? readConfig() : {})
  let server = null
  let running = false
  let startedAt = ''
  let lastError = ''
  let upstreamCookie = ''
  const sockets = new Set()
  const failures = new Map()

  function status() {
    return {
      running,
      startedAt,
      error: lastError,
      urls: webAccessUrls(config),
      targetOrigin: typeof targetOrigin === 'function' ? targetOrigin() : String(targetOrigin ?? ''),
    }
  }

  function configView() {
    return publicWebConfig(config, status())
  }

  function persist() {
    if (typeof writeConfig === 'function') writeConfig(config)
  }

  function clientIp(req) {
    return String(req.socket?.remoteAddress ?? 'unknown')
  }

  function loginState(ip) {
    const now = Date.now()
    const entry = failures.get(ip)
    if (entry === undefined) return { blocked: false }
    if (entry.blockedUntil > now) return { blocked: true, retryAfter: Math.ceil((entry.blockedUntil - now) / 1000) }
    if (entry.resetAt < now) {
      failures.delete(ip)
      return { blocked: false }
    }
    return { blocked: false }
  }

  function failLogin(ip) {
    const now = Date.now()
    const entry = failures.get(ip)
    if (entry === undefined || entry.resetAt < now) {
      failures.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS, blockedUntil: 0 })
      return
    }
    entry.count += 1
    if (entry.count >= LOGIN_MAX_FAILURES) entry.blockedUntil = now + LOGIN_BLOCK_MS
  }

  function clearLogin(ip) {
    failures.delete(ip)
  }

  function isAuthed(req) {
    return verifySessionCookie(config, parseCookies(req).session)
  }

  function upstreamCookies(incoming) {
    return [upstreamCookie, typeof incoming === 'string' ? incoming : '']
      .map(value => value.trim())
      .filter(value => value !== '')
      .join('; ')
  }

  async function refreshUpstreamAuth() {
    if (typeof bootstrapAuth !== 'function') {
      upstreamCookie = ''
      return
    }
    upstreamCookie = String(await bootstrapAuth() ?? '').slice(0, 8000)
  }

  function redirectLogin(req, res) {
    const next = safeNext(req.url)
    res.writeHead(302, { location: `${WEB_LOGIN_PATH}?next=${encodeURIComponent(next)}`, 'cache-control': 'no-store' })
    res.end()
  }

  async function handleLogin(req, res) {
    const url = new URL(req.url, 'http://placeholder')
    const next = safeNext(url.searchParams.get('next') ?? '/')
    if (isAuthed(req)) {
      res.writeHead(302, { location: next, 'cache-control': 'no-store' })
      res.end()
      return
    }
    if (req.method === 'GET') {
      sendHtml(res, 200, loginPage(config, next))
      return
    }
    if (req.method !== 'POST') {
      sendText(res, 405, 'Method not allowed')
      return
    }
    const ip = clientIp(req)
    const state = loginState(ip)
    if (state.blocked) {
      res.writeHead(429, { 'retry-after': String(state.retryAfter), 'content-type': 'text/html; charset=utf-8' })
      res.end(loginPage(config, next, `Слишком много попыток. Повторите через ${state.retryAfter} с.`))
      return
    }
    const body = await readBody(req)
    const form = new URLSearchParams(body.toString('utf8'))
    const username = form.get('username') ?? ''
    const password = form.get('password') ?? ''
    if (username !== config.username || !verifyWebPassword(config, password)) {
      failLogin(ip)
      sendHtml(res, 401, loginPage(config, next, 'Неверный логин или пароль.'))
      return
    }
    const code = form.get('code') ?? ''
    if (config.twoFactorEnabled && !verifyTotp(config.twoFactorSecret, code)) {
      failLogin(ip)
      sendHtml(res, 401, loginPage(config, next, 'Неверный или просроченный код 2FA.'))
      return
    }
    clearLogin(ip)
    const secure = requestIsSecure(req, config)
    res.writeHead(303, {
      location: next,
      'set-cookie': cookieHeader(config, secure),
      'cache-control': 'no-store',
    })
    res.end()
  }

  function handleLogout(req, res) {
    res.writeHead(302, {
      location: WEB_LOGIN_PATH,
      'set-cookie': clearCookieHeader(config, requestIsSecure(req, config)),
      'cache-control': 'no-store',
    })
    res.end()
  }

  function proxyHttp(req, res) {
    res.on('error', () => {})
    req.on('error', () => {})
    req.on('aborted', () => {
      try { req.destroy() } catch {}
      try { res.destroy() } catch {}
    })
    const origin = typeof targetOrigin === 'function' ? targetOrigin() : String(targetOrigin ?? '')
    let target
    try {
      target = new URL(origin)
    } catch {
      sendText(res, 502, 'AI Pilot web: DSH origin is unavailable')
      return
    }
    const headers = proxyRequestHeaders(req, target, config, upstreamCookies(req.headers.cookie))
    const transport = target.protocol === 'https:' ? https : http
    const upstream = transport.request({
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port,
      method: req.method,
      path: upstreamPath(target, req.url),
      headers,
    }, (upstreamResponse) => {
      upstreamResponse.on('error', () => {
        if (!res.headersSent) sendText(res, 502, 'AI Pilot web: upstream response failed')
        else res.destroy()
      })
      upstreamResponse.on('aborted', () => { res.destroy() })
      const responseHeaders = { ...upstreamResponse.headers }
      if (typeof responseHeaders.location === 'string') {
        responseHeaders.location = rewriteLocation(responseHeaders.location, req)
      }
      const contentType = String(responseHeaders['content-type'] ?? '')
      const isHtml = contentType.includes('text/html')
      if (!isHtml) {
        res.writeHead(upstreamResponse.statusCode ?? 502, responseHeaders)
        upstreamResponse.pipe(res)
        return
      }
      const chunks = []
      let size = 0
      upstreamResponse.on('data', (chunk) => {
        size += chunk.length
        if (size <= 8 * 1024 * 1024) chunks.push(chunk)
      })
      upstreamResponse.on('end', () => {
        if (size > 8 * 1024 * 1024) {
          sendText(res, 502, 'AI Pilot web: DSH page is too large to transform')
          return
        }
        const html = Buffer.concat(chunks).toString('utf8')
        const body = injectHtml(html)
        delete responseHeaders['content-length']
        delete responseHeaders['content-encoding']
        delete responseHeaders['transfer-encoding']
        responseHeaders['content-length'] = Buffer.byteLength(body)
        res.writeHead(upstreamResponse.statusCode ?? 502, responseHeaders)
        res.end(body)
      })
    })
    upstream.on('error', (error) => {
      if (!res.headersSent) {
        sendText(res, 502, `AI Pilot web: DSH is unavailable (${error.code ?? 'error'})`)
      } else {
        res.destroy()
      }
    })
    req.on('aborted', () => {
      try { upstream.destroy() } catch {}
    })
    req.pipe(upstream)
  }

  function proxyUpgrade(req, socket, head) {
    socket.on('error', () => {})
    socket.on('close', () => sockets.delete(socket))
    if (!isAuthed(req)) {
      try { socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n') } catch {}
      socket.destroy()
      return
    }
    const origin = typeof targetOrigin === 'function' ? targetOrigin() : String(targetOrigin ?? '')
    let target
    try {
      target = new URL(origin)
    } catch {
      try { socket.write('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n') } catch {}
      socket.destroy()
      return
    }
    const headers = proxyRequestHeaders(req, target, config, upstreamCookies(req.headers.cookie))
    headers.connection = 'Upgrade'
    headers.upgrade = req.headers.upgrade ?? 'websocket'
    const transport = target.protocol === 'https:' ? https : http
    const upstream = transport.request({
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port,
      method: 'GET',
      path: upstreamPath(target, req.url),
      headers,
    })
    upstream.on('upgrade', (upstreamResponse, upstreamSocket, upstreamHead) => {
      upstreamSocket.on('error', () => socket.destroy())
      socket.on('error', () => upstreamSocket.destroy())
      const lines = [`HTTP/1.1 ${upstreamResponse.statusCode ?? 101} ${upstreamResponse.statusMessage ?? 'Switching Protocols'}`]
      for (let index = 0; index < upstreamResponse.rawHeaders.length; index += 2) {
        lines.push(`${upstreamResponse.rawHeaders[index]}: ${upstreamResponse.rawHeaders[index + 1]}`)
      }
      try { socket.write(`${lines.join('\r\n')}\r\n\r\n`) } catch { upstreamSocket.destroy(); return }
      try {
        if (upstreamHead.length > 0) socket.write(upstreamHead)
        if (head.length > 0) upstreamSocket.write(head)
      } catch { socket.destroy(); upstreamSocket.destroy(); return }
      upstreamSocket.pipe(socket)
      socket.pipe(upstreamSocket)
      sockets.add(socket)
    })
    upstream.on('response', (upstreamResponse) => {
      const lines = [`HTTP/1.1 ${upstreamResponse.statusCode ?? 502} ${upstreamResponse.statusMessage ?? 'Bad Gateway'}`]
      for (let index = 0; index < upstreamResponse.rawHeaders.length; index += 2) {
        lines.push(`${upstreamResponse.rawHeaders[index]}: ${upstreamResponse.rawHeaders[index + 1]}`)
      }
      try { socket.write(`${lines.join('\r\n')}\r\n\r\n`) } catch { socket.destroy(); return }
      upstreamResponse.on('error', () => socket.destroy())
      upstreamResponse.pipe(socket)
    })
    upstream.on('error', () => {
      try { socket.write('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n') } catch {}
      socket.destroy()
    })
    try { upstream.end() } catch { socket.destroy() }
  }

  async function handler(req, res) {
    res.on('error', () => {})
    req.on('error', () => {})
    try {
      const url = new URL(req.url ?? '/', 'http://placeholder')
      if (url.pathname === WEB_HEALTH_PATH) {
        sendJson(res, 200, { ok: true, service: 'aipilot-web', version })
        return
      }
      if (url.pathname === WEB_CSS_PATH) {
        sendText(res, 200, MOBILE_CSS, 'text/css; charset=utf-8')
        return
      }
      if (url.pathname === WEB_LOGIN_PATH) {
        await handleLogin(req, res)
        return
      }
      if (url.pathname === WEB_LOGOUT_PATH) {
        handleLogout(req, res)
        return
      }
      if (!isAuthed(req)) {
        redirectLogin(req, res)
        return
      }
      proxyHttp(req, res)
    } catch (error) {
      if (res.headersSent) {
        res.destroy()
        return
      }
      const status = Number(error?.status) || 500
      sendText(res, status, `AI Pilot web: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  async function stop() {
    if (server === null) {
      running = false
      return
    }
    const current = server
    server = null
    running = false
    startedAt = ''
    for (const socket of sockets) {
      try { socket.destroy() } catch {}
    }
    sockets.clear()
    await new Promise((resolve) => {
      current.close(() => resolve())
      setTimeout(resolve, 1500).unref?.()
    })
  }

  async function start() {
    if (!config.enabled) throw new Error('web server is disabled')
    if (config.passwordHash === '') throw new Error('set a web password before enabling the server')
    const origin = typeof targetOrigin === 'function' ? targetOrigin() : String(targetOrigin ?? '')
    if (origin === '') throw new Error('DSH Web origin is unavailable')
    try {
      await refreshUpstreamAuth()
    } catch (error) {
      lastError = `DSH authentication failed: ${error instanceof Error ? error.message : String(error)}`
      throw new Error(lastError)
    }
    if (running && server !== null) return status()
    await stop()
    const next = http.createServer((req, res) => { void handler(req, res) })
    next.on('connection', (socket) => {
      sockets.add(socket)
      socket.on('error', () => {})
      socket.on('close', () => sockets.delete(socket))
    })
    next.on('upgrade', (req, socket, head) => {
      try { proxyUpgrade(req, socket, head) } catch { socket.destroy() }
    })
    next.on('clientError', (error, socket) => {
      if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
      void error
    })
    lastError = ''
    await new Promise((resolve, reject) => {
      const onError = (error) => {
        next.off('listening', onListening)
        reject(error)
      }
      const onListening = () => {
        next.off('error', onError)
        resolve()
      }
      next.once('error', onError)
      next.once('listening', onListening)
      next.listen(config.port, bindHostFor(config.access))
    }).catch((error) => {
      try { next.close() } catch {}
      lastError = error?.code === 'EADDRINUSE'
        ? `port ${config.port} is already in use`
        : (error instanceof Error ? error.message : String(error))
      throw new Error(lastError)
    })
    next.on('error', (error) => {
      lastError = error instanceof Error ? error.message : String(error)
    })
    server = next
    running = true
    startedAt = new Date().toISOString()
    return status()
  }

  async function apply() {
    config = normalizeWebConfig(typeof readConfig === 'function' ? readConfig() : config)
    if (!config.enabled) {
      await stop()
      lastError = ''
      return configView()
    }
    try {
      await stop()
      await start()
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      await stop()
      running = false
    }
    return configView()
  }

  async function save(input) {
    const previous = config
    config = normalizeWebConfig(input, previous)
    persist()
    const needsRestart = running && (
      config.port !== previous.port
      || config.access !== previous.access
      || config.enabled !== previous.enabled
    )
    if (!config.enabled) {
      await stop()
      lastError = ''
      return configView()
    }
    if (!running) {
      try {
        await start()
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error)
        await stop()
      }
      return configView()
    }
    if (needsRestart) {
      try {
        await stop()
        await start()
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error)
        await stop()
      }
    }
    return configView()
  }

  async function setEnabled(enabled) {
    config = normalizeWebConfig({ ...config, enabled: enabled === true }, config)
    persist()
    if (!config.enabled) {
      await stop()
      lastError = ''
      return configView()
    }
    if (config.passwordHash === '') {
      throw new Error('set a web password before enabling the server')
    }
    try {
      await start()
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      await stop()
    }
    return configView()
  }

  return {
    current: () => config,
    config: configView,
    status: () => ({ ...status(), ...publicWebConfig(config, status()) }),
    apply,
    save,
    setEnabled,
    start,
    stop,
    close: stop,
  }
}
