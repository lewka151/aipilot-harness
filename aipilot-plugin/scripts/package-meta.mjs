#!/usr/bin/env node
/**
 * Local mirror of the DSH plugin-metadata reader for `@local/aipilot`.
 *
 * DSH reads every `locale/*.json` as display metadata and requires a language id
 * as the filename. This validator catches that and the adjacent packaging
 * mistakes (duplicates, bad meta fields, missing icon/patch/export, mismatched
 * UI dictionaries) before installation shows the error in the GUI.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const LANGUAGE_ID = /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/u
export const MAX_ICON_BYTES = 256 * 1024
const ICON_TYPES = new Set(['.svg', '.png', '.jpg', '.jpeg', '.webp'])

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function inside(root, file) {
  const local = relative(root, file)
  return local !== '' && local !== '..' && !local.startsWith(`..${sep}`) && !isAbsolute(local)
}

function readJson(file, errors) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    errors.push(`${file}: ${error instanceof Error ? error.message : String(error)}`)
    return undefined
  }
}

function textField(meta, key, file, errors) {
  const value = meta[key]
  if (value === undefined) return
  if (typeof value !== 'string' || value.trim() === '') {
    errors.push(`${file}: meta.${key} must be a non-empty string`)
  }
}

function checkIcon(root, pkg, pkgName, errors) {
  const declared = pkg.icon
  const exportTarget = isRecord(pkg.exports) ? pkg.exports['./icon'] : undefined
  if (declared === undefined && exportTarget === undefined) {
    errors.push(`${pkgName}: exports["./icon"] is missing`)
    return
  }
  let label
  let file
  if (declared !== undefined) {
    if (typeof declared !== 'string' || declared.trim() === '') {
      errors.push(`${join(root, 'package.json')}: icon must be a non-empty string`)
      return
    }
    if (/^[A-Za-z][A-Za-z\d+.-]*:/u.test(declared) || /^[\\/]/u.test(declared) || /^[A-Za-z]:[\\/]/u.test(declared)) {
      errors.push(`${join(root, 'package.json')}: icon must be a relative file path`)
      return
    }
    label = join(root, 'package.json')
    file = resolve(root, declared)
    if (!inside(root, file)) {
      errors.push(`${label}: icon must remain inside its manifest directory`)
      return
    }
  } else {
    if (typeof exportTarget !== 'string' || exportTarget.trim() === '') {
      errors.push(`${pkgName}: exports["./icon"] must be a file path`)
      return
    }
    label = exportTarget
    file = resolve(root, exportTarget)
  }
  if (!ICON_TYPES.has(extname(file).toLowerCase())) {
    errors.push(`${label}: icon must be SVG, PNG, JPEG, or WebP`)
    return
  }
  if (!existsSync(file)) {
    errors.push(`${label}: icon file does not exist`)
    return
  }
  let stat
  try {
    stat = statSync(file)
  } catch (error) {
    errors.push(`${label}: ${error instanceof Error ? error.message : String(error)}`)
    return
  }
  if (!stat.isFile()) errors.push(`${label}: icon must be a regular file`)
  else if (stat.size > MAX_ICON_BYTES) errors.push(`${label}: icon exceeds 256 KiB`)
}

/**
 * Validate one plugin package directory.
 * @param {string} root - absolute plugin package root.
 * @returns {string[]} every discovered metadata error; empty means installable.
 */
export function validatePlugin(root) {
  const errors = []
  const pkgFile = join(root, 'package.json')
  if (!existsSync(pkgFile)) return [`${pkgFile}: package.json is missing`]
  const pkg = readJson(pkgFile, errors)
  if (!isRecord(pkg)) {
    if (errors.length === 0) errors.push(`${pkgFile}: package.json must be an object`)
    return errors
  }
  const pkgName = typeof pkg.name === 'string' && pkg.name.trim() !== '' ? pkg.name : 'plugin'

  const localeDir = join(root, 'locale')
  if (!existsSync(localeDir)) {
    errors.push(`${pkgName}/locale: directory is missing`)
  } else {
    const ids = new Set()
    for (const entry of readdirSync(localeDir, { withFileTypes: true })) {
      if (!entry.name.endsWith('.json')) continue
      const resource = `${pkgName}/locale/${entry.name}`
      const language = entry.name.slice(0, -5)
      if (!LANGUAGE_ID.test(language)) {
        errors.push(`${resource} must use a language id as its filename`)
        continue
      }
      const id = language.toLowerCase()
      if (ids.has(id)) errors.push(`${resource} duplicates locale ${id}`)
      ids.add(id)
      const file = join(localeDir, entry.name)
      if (!entry.isFile()) {
        errors.push(`${resource}: must be a regular file`)
        continue
      }
      const value = readJson(file, errors)
      if (value === undefined) continue
      if (!isRecord(value)) {
        errors.push(`${file}: locale must be an object`)
        continue
      }
      if (value.meta !== undefined && !isRecord(value.meta)) {
        errors.push(`${file}: meta must be an object`)
        continue
      }
      const meta = value.meta
      if (meta !== undefined) {
        textField(meta, 'title', file, errors)
        textField(meta, 'description', file, errors)
        if (meta.detail !== undefined) {
          if (typeof meta.detail !== 'string' || meta.detail.trim() === '') {
            errors.push(`${file}: meta.detail must be a non-empty string`)
          } else {
            const detail = resolve(root, meta.detail)
            if (!inside(root, detail) || !existsSync(detail)) {
              errors.push(`${file}: meta.detail must point to an existing file inside the package`)
            }
          }
        }
      }
    }
    if (!existsSync(join(localeDir, 'en.json'))) {
      errors.push(`${pkgName}/locale/en.json is required as the base locale`)
    }
  }

  const exportsField = isRecord(pkg.exports) ? pkg.exports : undefined
  if (exportsField === undefined || typeof exportsField['./locale/*.json'] !== 'string') {
    errors.push(`${pkgName}: exports["./locale/*.json"] is missing`)
  }
  checkIcon(root, pkg, pkgName, errors)

  const patch = isRecord(pkg.dsh) && isRecord(pkg.dsh.bundle) ? pkg.dsh.bundle.patch : undefined
  if (typeof patch !== 'string' || patch.trim() === '') {
    errors.push(`${pkgName}: dsh.bundle.patch is missing`)
  } else if (!existsSync(resolve(root, patch))) {
    errors.push(`${pkgName}: dsh.bundle.patch file does not exist`)
  }

  const files = Array.isArray(pkg.files) ? pkg.files : []
  for (const required of ['locale/*.json', 'ui-locale/*.json', 'icon.svg', 'cordis.patch.yml']) {
    if (!files.includes(required)) errors.push(`${pkgName}: files must include ${required}`)
  }

  const uiDir = join(root, 'ui-locale')
  const dictionaries = {}
  for (const language of ['en', 'ru']) {
    const file = join(uiDir, `${language}.json`)
    if (!existsSync(file)) {
      errors.push(`${pkgName}/ui-locale/${language}.json: dictionary is missing`)
      continue
    }
    const value = readJson(file, errors)
    if (value === undefined) continue
    if (!isRecord(value)) {
      errors.push(`${file}: UI dictionary must be an object`)
      continue
    }
    for (const [key, text] of Object.entries(value)) {
      if (typeof text !== 'string') errors.push(`${file}: ${key} must be a string`)
    }
    dictionaries[language] = value
  }
  if (dictionaries.en !== undefined && dictionaries.ru !== undefined) {
    const enKeys = Object.keys(dictionaries.en).sort()
    const ruKeys = Object.keys(dictionaries.ru).sort()
    if (enKeys.join('\n') !== ruKeys.join('\n')) {
      errors.push(`${pkgName}/ui-locale: en and ru dictionaries have different key sets`)
    }
  }

  return errors
}

export function assertPlugin(root) {
  const errors = validatePlugin(root)
  if (errors.length > 0) throw new Error(`Plugin metadata is invalid:\n${errors.join('\n')}`)
}

const isMain = process.argv[1] !== undefined
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const errors = validatePlugin(root)
  if (errors.length > 0) {
    console.error(errors.join('\n'))
    process.exit(1)
  }
  const locales = readdirSync(join(root, 'locale')).filter(name => name.endsWith('.json'))
  console.log(`ok ${locales.length} locale metadata files and ui-locale/{en,ru}.json`)
}
