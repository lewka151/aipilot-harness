#!/usr/bin/env node
/**
 * Extract the AI Pilot UI dictionaries from client.js into locale/ui.*.json.
 *
 * The JSON files are the translation source. Language packs are generated back
 * into client.js by writing the same objects; this avoids a runtime fetch and
 * keeps the single-file client artifact build-free.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const plugin = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const clientPath = join(plugin, 'client.js')
const source = readFileSync(clientPath, 'utf8')

function objectAt(name) {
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
      if (depth === 0) return Function(`return (${source.slice(open, index + 1)})`)()
    }
  }
  throw new Error(`unterminated const ${name}`)
}

const en = objectAt('en')
const ru = objectAt('ru')
for (const [name, dict] of [['en', en], ['ru', ru]]) {
  if (Object.values(dict).some(value => typeof value !== 'string')) {
    throw new Error(`${name} contains a non-string value`)
  }
  writeFileSync(join(plugin, 'locale', `ui.${name}.json`), `${JSON.stringify(dict, null, 2)}\n`)
}
console.log(`extracted ${Object.keys(en).length} en + ${Object.keys(ru).length} ru UI strings`)
