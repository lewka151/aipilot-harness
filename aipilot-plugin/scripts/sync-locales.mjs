#!/usr/bin/env node
/**
 * Rebuild the two UI dictionaries in client.js from locale/ui.*.json.
 *
 * locale/ui.ru.json is the translation source. Never translate Russian into
 * Russian; translation tasks read this file and write ui.<target>.json.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const plugin = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const clientPath = join(plugin, 'client.js')
const source = readFileSync(clientPath, 'utf8')

function range(name) {
  const start = source.indexOf(`const ${name} = {`)
  if (start < 0) throw new Error(`missing const ${name}`)
  const open = source.indexOf('{', start)
  let depth = 0
  let quote = ''
  let escaped = false
  for (let index = open; index < source.length; index += 1) {
    const char = source[index]
    if (quote !== '') {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === quote) quote = ''
      continue
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char
      continue
    }
    if (char === '{') depth += 1
    else if (char === '}') {
      depth -= 1
      if (depth === 0) return [start, index + 1]
    }
  }
  throw new Error(`unterminated const ${name}`)
}

const en = JSON.parse(readFileSync(join(plugin, 'locale/ui.en.json'), 'utf8'))
const ru = JSON.parse(readFileSync(join(plugin, 'locale/ui.ru.json'), 'utf8'))
const generated = `// Generated from locale/ui.en.json and locale/ui.ru.json; run npm run sync:locales.\n`
  + `    const en = ${JSON.stringify(en, null, 2)}\n`
  + `    const ru = ${JSON.stringify(ru, null, 2)}`
const [enStart, enEnd] = range('en')
const [, ruEnd] = range('ru')
const next = `${source.slice(0, enStart)}${generated}${source.slice(ruEnd)}`
if (next === source) {
  console.log('locales already in sync')
  process.exit(0)
}
writeFileSync(clientPath, next)
console.log(`synced ${Object.keys(en).length} en + ${Object.keys(ru).length} ru strings into client.js`)
