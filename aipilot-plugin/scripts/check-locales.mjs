#!/usr/bin/env node
/** Verify that the generated UI dictionaries exactly match locale/ui.*.json. */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const plugin = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = readFileSync(join(plugin, 'client.js'), 'utf8')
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
    if (char === "'" || char === '"' || char === '`') { quote = char; continue }
    if (char === '{') depth += 1
    else if (char === '}') { depth -= 1; if (depth === 0) return Function(`return (${source.slice(open, index + 1)})`)() }
  }
  throw new Error(`unterminated const ${name}`)
}
for (const name of ['en', 'ru']) {
  const generated = objectAt(name)
  const json = JSON.parse(readFileSync(join(plugin, 'locale', `ui.${name}.json`), 'utf8'))
  const a = JSON.stringify(generated)
  const b = JSON.stringify(json)
  if (a !== b) {
    console.error(`locale/ui.${name}.json is out of sync with client.js; run npm run sync:locales`)
    process.exit(1)
  }
}
console.log(`ok ${Object.keys(objectAt('ru')).length} ru + ${Object.keys(objectAt('en')).length} en UI strings`)
