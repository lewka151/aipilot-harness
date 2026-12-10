#!/usr/bin/env node
/**
 * Embed the vendored MIT whale assets into client.js.
 *
 * Only client.js is served to the browser, so the SVG states cannot live as
 * sibling files. They are gzip-compressed and base64-encoded; the client
 * decompresses the active state with DecompressionStream.
 */
import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const pluginRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const clientPath = join(pluginRoot, 'client.js')
const whaleDir = join(pluginRoot, 'whale')
const STATES = [
  'attention',
  'thinking',
  'working',
  'working-terminal',
  'idle-chart',
  'done',
  'error',
  'idle',
  'idle-read',
  'idle-coffee',
  'yawning',
  'spouting',
  'sleeping',
  'carrying',
]
export const REGION_START = '// #region aipilot-whale-assets'
export const REGION_END = '// #endregion aipilot-whale-assets'

const assets = Object.fromEntries(STATES.map(state => {
  const svg = readFileSync(join(whaleDir, `${state}.svg`))
  return [state, gzipSync(svg, { level: 9 }).toString('base64')]
}))
const block = `${REGION_START}\n`
  + `    // Generated from whale/*.svg by npm run sync:whale; do not edit by hand.\n`
  + `    const WHALE_ASSETS = ${JSON.stringify(assets, null, 2)}\n`
  + `    ${REGION_END}`
const source = readFileSync(clientPath, 'utf8')
const marker = source.indexOf(REGION_START)
let next
if (marker >= 0) {
  const end = source.indexOf(REGION_END, marker)
  if (end < 0) throw new Error('unterminated aipilot-whale-assets region')
  next = `${source.slice(0, marker)}${block}${source.slice(end + REGION_END.length)}`
} else {
  const anchor = source.indexOf('    const MODES = [')
  if (anchor < 0) throw new Error('missing const MODES anchor')
  next = `${source.slice(0, anchor)}${block}\n\n${source.slice(anchor)}`
}
if (next === source) {
  console.log('whale assets already in sync')
} else {
  writeFileSync(clientPath, next)
  console.log(`embedded ${STATES.length} whale states (${Object.values(assets).reduce((sum, value) => sum + value.length, 0)} base64 chars)`)
}
