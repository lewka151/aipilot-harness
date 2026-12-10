#!/usr/bin/env node
/**
 * Shared access to the UI translation source dictionaries.
 *
 * The dictionaries live in `ui-locale/` (not `locale/`): DSH reads every
 * `locale/*.json` file as plugin display metadata and requires a language id as
 * the filename. `locale/en.json` and `locale/ru.json` are metadata; the much
 * larger UI dictionaries are embedded into `client.js` by `sync-locales.mjs`.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const pluginRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const clientPath = join(pluginRoot, 'client.js')
export const uiLocaleDir = join(pluginRoot, 'ui-locale')
export const LANGUAGES = ['en', 'ru']
export const GENERATED_HEADER = '// Generated from ui-locale/en.json and ui-locale/ru.json; run npm run sync:locales.'
export const REGION_START = '// #region aipilot-ui-locales'
export const REGION_END = '// #endregion aipilot-ui-locales'

export function dictionaryPath(language) {
  if (!LANGUAGES.includes(language)) throw new Error(`unsupported UI language: ${language}`)
  return join(uiLocaleDir, `${language}.json`)
}

export function readDictionary(language) {
  const file = dictionaryPath(language)
  const value = JSON.parse(readFileSync(file, 'utf8'))
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${file}: UI dictionary must be a JSON object`)
  }
  for (const [key, text] of Object.entries(value)) {
    if (typeof text !== 'string') throw new Error(`${file}: ${key} must be a string`)
  }
  return value
}

export function readDictionaries() {
  return Object.fromEntries(LANGUAGES.map(language => [language, readDictionary(language)]))
}

export function readClient() {
  return readFileSync(clientPath, 'utf8')
}

/** Locate one generated `const <name> = { ... }` object in client.js. */
export function objectRange(source, name) {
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
      if (depth === 0) return { start, end: index + 1 }
    }
  }
  throw new Error(`unterminated const ${name}`)
}

/** Evaluate one generated dictionary object from client.js. */
export function objectAt(source, name) {
  const range = objectRange(source, name)
  return Function(`return (${source.slice(source.indexOf('{', range.start), range.end)})`)()
}

export function generatedBlock(dicts) {
  return `${REGION_START}\n`
    + `    ${GENERATED_HEADER}\n`
    + `    const en = ${JSON.stringify(dicts.en, null, 2)}\n`
    + `    const ru = ${JSON.stringify(dicts.ru, null, 2)}\n`
    + `    ${REGION_END}`
}

/**
 * Replace the generated dictionary region in client.js.
 *
 * The first sync after the move has no region markers yet: it replaces the
 * `const en`/`const ru` span and drops the old duplicated generated headers.
 */
export function replaceGenerated(source, dicts) {
  const block = generatedBlock(dicts)
  const cleaned = source.replace(/^[ \t]*\/\/ Generated from locale\/[^\n]*\r?\n/gmu, '')
  const marker = cleaned.indexOf(REGION_START)
  if (marker >= 0) {
    const end = cleaned.indexOf(REGION_END, marker)
    if (end < 0) throw new Error('unterminated aipilot-ui-locales region')
    return `${cleaned.slice(0, marker)}${block}${cleaned.slice(end + REGION_END.length)}`
  }
  const en = objectRange(cleaned, 'en')
  const ru = objectRange(cleaned, 'ru')
  return `${cleaned.slice(0, en.start)}${block}\n${cleaned.slice(ru.end)}`
}
