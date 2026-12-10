import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import { once } from 'node:events'
import {
  beginTwoFactorSetup,
  confirmTwoFactorSetup,
  createWebServer,
  disableTwoFactor,
  generateTotpSecret,
  normalizeWebConfig,
  otpauthUri,
  publicWebConfig,
  totpCode,
  verifySessionCookie,
  verifyTotp,
  verifyWebPassword,
  webAccessUrls,
} from '../web-server.js'

let passed = 0
function ok(name, condition) {
  assert.equal(Boolean(condition), true, name)
  passed += 1
  console.log(`ok ${passed} - ${name}`)
}

async function freePort() {
  const server = net.createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = server.address().port
  await new Promise((resolve) => server.close(resolve))
  return port
}

async function json(response) {
  return JSON.parse(await response.text())
}

function cookieFrom(response) {
  const raw = response.headers.get('set-cookie') ?? ''
  return raw.split(';')[0]
}

function rawUpgrade(port, cookie) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, '127.0.0.1', () => {
      const lines = [
        'GET /ws HTTP/1.1',
        `Host: 127.0.0.1:${port}`,
        'Connection: Upgrade',
        'Upgrade: websocket',
        'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
        'Sec-WebSocket-Version: 13',
      ]
      if (cookie !== '') lines.push(`Cookie: ${cookie}`)
      socket.write(`${lines.join('\r\n')}\r\n\r\n`)
    })
    let data = ''
    socket.setTimeout(2500)
    socket.on('data', (chunk) => {
      data += chunk.toString('latin1')
      if (data.includes('\r\n\r\n')) {
        const first = data.split('\r\n')[0]
        socket.destroy()
        resolve(first)
      }
    })
    socket.on('timeout', () => {
      socket.destroy()
      reject(new Error('upgrade timed out'))
    })
    socket.on('error', reject)
  })
}

const target = http.createServer((req, res) => {
  if (req.url.startsWith('/slow')) {
    setTimeout(() => {
      res.writeHead(200, { 'content-type': 'text/plain' })
      res.end('slow')
    }, 300)
    return
  }
  if (req.url.startsWith('/reset')) {
    req.socket.destroy()
    return
  }
  if (req.url.startsWith('/api')) {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ ok: true, path: req.url, cookie: req.headers.cookie ?? '', origin: req.headers.origin ?? '' }))
    return
  }
  res.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'set-cookie': 'dsh_test=upstream; Path=/; HttpOnly',
  })
  res.end('<!doctype html><html><head><title>DSH</title></head><body><div id="app">DSH</div></body></html>')
})
target.on('upgrade', (req, socket) => {
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n')
})
target.listen(0, '127.0.0.1')
await once(target, 'listening')
const targetPort = target.address().port
const targetOrigin = `http://127.0.0.1:${targetPort}`
const port = await freePort()

let stored = { ...normalizeWebConfig({}), port }
const manager = createWebServer({
  readConfig: () => stored,
  writeConfig: (next) => { stored = next },
  targetOrigin: () => targetOrigin,
  bootstrapAuth: async () => 'dsh-auth-test=seed',
  version: 'test',
})

const defaults = normalizeWebConfig({})
ok('default web server is disabled', defaults.enabled === false)
ok('default access is local', defaults.access === 'local')
ok('default port is 3331', defaults.port === 3331)
ok('local URLs include loopback', webAccessUrls(defaults).includes('http://127.0.0.1:3331/'))
ok('LAN URLs include loopback and a LAN address', webAccessUrls({ ...defaults, access: 'lan', port: 4567 }).length >= 2)

const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
ok('TOTP matches the RFC 6238 SHA-1 vector', totpCode(rfcSecret, 59_000) === '287082')
ok('TOTP accepts the current code', verifyTotp(rfcSecret, '287082', 1, 59_000) === true)
ok('TOTP rejects a wrong code', verifyTotp(rfcSecret, '000000', 1, 59_000) === false)
const generatedSecret = generateTotpSecret()
ok('generated TOTP secret is base32', /^[A-Z2-7]{16,}$/.test(generatedSecret))
const uri = otpauthUri(generatedSecret, 'admin', 'AI Pilot')
ok('otpauth URI carries the TOTP secret', uri.includes('otpauth://totp/') && uri.includes(generatedSecret))
const twoFactorConfig = normalizeWebConfig({ twoFactorEnabled: true, twoFactorSecret: rfcSecret })
ok('2FA config round-trips', twoFactorConfig.twoFactorEnabled === true && twoFactorConfig.twoFactorSecret === rfcSecret)
const publicConfig = publicWebConfig(twoFactorConfig, { running: true })
ok('public web config hides the 2FA secret', publicConfig.twoFactorEnabled === true && publicConfig.twoFactorSecret === undefined)
const legacyPending = normalizeWebConfig({ enabled: true, password: 'secret123', twoFactorEnabled: false, twoFactorSecret: rfcSecret })
ok('legacy pending 2FA secret migrates to the pending field',
  legacyPending.twoFactorEnabled === false && legacyPending.twoFactorSecret === '' && legacyPending.twoFactorPendingSecret === rfcSecret)
const activeTwoFactor = normalizeWebConfig({ enabled: true, password: 'secret123', twoFactorEnabled: true, twoFactorSecret: rfcSecret })
const startedTwoFactor = beginTwoFactorSetup(activeTwoFactor, generateTotpSecret())
ok('starting a new setup keeps the active credential', startedTwoFactor.twoFactorEnabled === true && startedTwoFactor.twoFactorSecret === rfcSecret)
ok('starting a new setup records a pending secret', startedTwoFactor.twoFactorPendingSecret !== '' && startedTwoFactor.twoFactorPendingSecret !== rfcSecret)
const pendingPublic = publicWebConfig(startedTwoFactor, { running: false })
ok('public web config reports pending without exposing secrets',
  pendingPublic.twoFactorPending === true && pendingPublic.twoFactorSecret === undefined && pendingPublic.twoFactorPendingSecret === undefined)
let rejectedCode = ''
try { confirmTwoFactorSetup(startedTwoFactor, '000000', 59_000) } catch (error) { rejectedCode = error.message }
ok('a wrong code leaves the active and pending credentials untouched',
  rejectedCode.includes('неверный') && startedTwoFactor.twoFactorPendingSecret !== '')
const confirmedTwoFactor = confirmTwoFactorSetup(startedTwoFactor, totpCode(startedTwoFactor.twoFactorPendingSecret, 59_000), 59_000)
ok('a valid code promotes the pending secret',
  confirmedTwoFactor.twoFactorEnabled === true && confirmedTwoFactor.twoFactorSecret === startedTwoFactor.twoFactorPendingSecret && confirmedTwoFactor.twoFactorPendingSecret === '')
const resetTwoFactor = disableTwoFactor(confirmedTwoFactor)
ok('disable clears both credentials',
  resetTwoFactor.twoFactorEnabled === false && resetTwoFactor.twoFactorSecret === '' && resetTwoFactor.twoFactorPendingSecret === '')

await assert.rejects(() => manager.setEnabled(true), /password/)
ok('enabling without a password is rejected', true)

const saved = await manager.save({
  ...defaults,
  port,
  access: 'local',
  username: 'admin',
  password: 'secret123',
  enabled: false,
})
ok('password save reports hasPassword', saved.hasPassword === true)
ok('saved server stays stopped', saved.running === false)
ok('stored password is not plaintext', stored.passwordHash !== 'secret123' && stored.passwordHash.length > 20)
ok('password verifies', verifyWebPassword(stored, 'secret123') === true)
ok('wrong password fails', verifyWebPassword(stored, 'secret124') === false)

const enabled = await manager.setEnabled(true)
ok('server starts after enable', enabled.running === true)
ok('server reports localhost URL', enabled.urls.some(url => url.includes(`:${port}/`)))

const health = await fetch(`http://127.0.0.1:${port}/__aipilot/health`)
ok('health route is public', health.status === 200)
ok('health identifies service', (await json(health)).service === 'aipilot-web')

const unauth = await fetch(`http://127.0.0.1:${port}/`, { redirect: 'manual' })
ok('unauthenticated HTML request redirects to login', unauth.status === 302 && (unauth.headers.get('location') ?? '').includes('/__aipilot/login'))

const loginPage = await fetch(`http://127.0.0.1:${port}/__aipilot/login`)
const loginHtml = await loginPage.text()
ok('login page is mobile viewport', loginHtml.includes('width=device-width'))
ok('login page has password field', loginHtml.includes('type="password"'))

const badLogin = await fetch(`http://127.0.0.1:${port}/__aipilot/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ username: 'admin', password: 'wrong', next: '/' }),
  redirect: 'manual',
})
ok('wrong password returns 401', badLogin.status === 401)

const login = await fetch(`http://127.0.0.1:${port}/__aipilot/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ username: 'admin', password: 'secret123', next: '/' }),
  redirect: 'manual',
})
ok('correct password redirects', login.status === 303)
const cookie = cookieFrom(login)
ok('login sets AI Pilot session cookie', cookie.startsWith('aipilot_web_session='))
ok('session cookie verifies', verifySessionCookie(stored, decodeURIComponent(cookie.split('=')[1])) === true)

const page = await fetch(`http://127.0.0.1:${port}/`, { headers: { cookie } })
const pageHtml = await page.text()
ok('authenticated page proxies DSH', page.status === 200 && pageHtml.includes('id="app"'))
ok('page injects web stylesheet', pageHtml.includes('/__aipilot/web.css'))
ok('upstream set-cookie is forwarded', (page.headers.get('set-cookie') ?? '').includes('dsh_test=upstream'))

const css = await fetch(`http://127.0.0.1:${port}/__aipilot/web.css`)
const cssText = await css.text()
ok('web CSS hides AI Pilot settings', cssText.includes('.dsh-aipilot-tool-btn{display:none'))
ok('web CSS includes mobile rules', cssText.includes('@media (max-width:760px)'))

const api = await fetch(`http://127.0.0.1:${port}/api?x=1`, { headers: { cookie, origin: `http://127.0.0.1:${port}` } })
const apiJson = await json(api)
ok('API proxy preserves query and method', api.status === 200 && apiJson.path === '/api?x=1')
ok('API proxy forwards cookies', apiJson.cookie.includes('aipilot_web_session='))
ok('API proxy forwards the DSH auth cookie', apiJson.cookie.includes('dsh-auth-test=seed'))
ok('API proxy rewrites Origin to the DSH authority', apiJson.origin === targetOrigin)

const controller = new AbortController()
const slow = fetch(`http://127.0.0.1:${port}/slow`, { headers: { cookie }, signal: controller.signal }).catch(() => null)
setTimeout(() => controller.abort(), 40)
await slow
await new Promise(resolve => setTimeout(resolve, 500))
ok('client abort does not crash the proxy', (await fetch(`http://127.0.0.1:${port}/__aipilot/health`)).status === 200)
const reset = await fetch(`http://127.0.0.1:${port}/reset`, { headers: { cookie } }).catch(() => null)
ok('upstream reset returns a controlled failure', reset === null || reset.status === 502)
ok('upstream reset does not crash the proxy', (await fetch(`http://127.0.0.1:${port}/__aipilot/health`)).status === 200)

const unchanged = await manager.save({ ...stored, password: '' })
ok('saving unchanged settings does not restart the listener', unchanged.startedAt === enabled.startedAt)

let lastWrong = null
for (let index = 0; index < 5; index += 1) {
  lastWrong = await fetch(`http://127.0.0.1:${port}/__aipilot/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: 'admin', password: 'wrong' }),
    redirect: 'manual',
  })
}
const blocked = await fetch(`http://127.0.0.1:${port}/__aipilot/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ username: 'admin', password: 'secret123' }),
  redirect: 'manual',
})
ok('repeated failures eventually rate-limit login', lastWrong.status === 401 && blocked.status === 429)

const noCookieUpgrade = await rawUpgrade(port, '')
ok('WebSocket without cookie is rejected', noCookieUpgrade.includes('401'))
const withCookieUpgrade = await rawUpgrade(port, cookie)
ok('WebSocket with cookie upgrades', withCookieUpgrade.includes('101'))

const conflict = createWebServer({
  readConfig: () => ({ ...stored, enabled: true }),
  writeConfig: () => {},
  targetOrigin: () => targetOrigin,
})
const conflictStatus = await conflict.save({ ...stored, password: 'secret123', enabled: true })
ok('port conflict reports EADDRINUSE', conflictStatus.error.includes('already in use'))
await conflict.close()

const stopped = await manager.setEnabled(false)
ok('disable stops the server', stopped.running === false)
const portClosed = await new Promise((resolve) => {
  const socket = net.connect(port, '127.0.0.1')
  socket.setTimeout(1500)
  socket.on('connect', () => { socket.destroy(); resolve(false) })
  socket.on('timeout', () => { socket.destroy(); resolve(true) })
  socket.on('error', () => resolve(true))
})
ok('port is closed after stop', portClosed === true)

const tfPort = port + 1
let tfStored = normalizeWebConfig({
  enabled: true,
  port: tfPort,
  password: 'secret123',
  twoFactorEnabled: true,
  twoFactorSecret: rfcSecret,
})
const tfManager = createWebServer({
  readConfig: () => tfStored,
  writeConfig: (next) => { tfStored = next },
  targetOrigin: () => targetOrigin,
  bootstrapAuth: async () => 'dsh-auth-test=seed',
  version: 'test',
})
await tfManager.save({ ...tfStored, enabled: true })
const twoFactorPage = await fetch(`http://127.0.0.1:${tfPort}/__aipilot/login`)
const twoFactorHtml = await twoFactorPage.text()
ok('2FA login page asks for a code', twoFactorHtml.includes('name="code"'))
const wrongCode = await fetch(`http://127.0.0.1:${tfPort}/__aipilot/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ username: 'admin', password: 'secret123', code: '000000' }),
})
ok('wrong 2FA code is rejected', wrongCode.status === 401)
const correctCode = await fetch(`http://127.0.0.1:${tfPort}/__aipilot/login`, {
  method: 'POST',
  redirect: 'manual',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ username: 'admin', password: 'secret123', code: totpCode(rfcSecret) }),
})
ok('correct 2FA code redirects', correctCode.status === 303)
await tfManager.close()

await manager.close()
target.closeAllConnections?.()
target.close()
console.log(`\n${passed} web-server tests passed`)
process.exit(0)
