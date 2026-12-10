#!/usr/bin/env node
/** Regression tests for scripts/package-meta.mjs and the real plugin package. */
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAX_ICON_BYTES, validatePlugin } from './package-meta.mjs'

const pluginRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const tmpRoot = join(process.cwd(), '.aipilot-test-tmp', 'package-meta')
rmSync(tmpRoot, { recursive: true, force: true })
mkdirSync(tmpRoot, { recursive: true })

function write(root, path, content) {
  const file = join(root, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
}

function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`
}

function basePackage() {
  return {
    name: '@local/aipilot',
    version: '0.0.0',
    exports: {
      '.': './index.js',
      './locale/*.json': './locale/*.json',
      './icon': './icon.svg',
    },
    files: ['locale/*.json', 'ui-locale/*.json', 'icon.svg', 'cordis.patch.yml'],
    dsh: { bundle: { patch: './cordis.patch.yml' } },
  }
}

function createFixture(name, mutate) {
  const root = join(tmpRoot, name)
  mkdirSync(root, { recursive: true })
  write(root, 'package.json', json(basePackage()))
  write(root, 'index.js', 'export function apply() {}\n')
  write(root, 'icon.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64"/></svg>\n')
  write(root, 'cordis.patch.yml', '- insert: []\n')
  write(root, 'locale/en.json', json({ meta: { title: 'AI Pilot', description: 'English description' } }))
  write(root, 'locale/ru.json', json({ meta: { title: 'AI Pilot', description: 'Русское описание' } }))
  write(root, 'ui-locale/en.json', json({ 'mode.agent': 'Agent', 'mode.plan': 'Plan' }))
  write(root, 'ui-locale/ru.json', json({ 'mode.agent': 'Агент', 'mode.plan': 'План' }))
  mutate?.(root)
  return root
}

function expectError(name, mutate, needle) {
  const errors = validatePlugin(createFixture(name, mutate))
  assert.ok(
    errors.some(error => error.includes(needle)),
    `${name}: expected an error containing "${needle}", got:\n${errors.join('\n')}`,
  )
}

let count = 0
function test(name, fn) {
  fn()
  count += 1
  console.log(`ok ${name}`)
}

const realErrors = validatePlugin(pluginRoot)
assert.deepEqual(realErrors, [], `real plugin metadata errors:\n${realErrors.join('\n')}`)
count += 1
console.log('ok real plugin package')

test('clean fixture passes', () => {
  assert.deepEqual(validatePlugin(createFixture('clean')), [])
})

test('non-language JSON in locale/ is rejected with the DSH wording', () => {
  expectError('legacy-ui-locale', root => {
    write(root, 'locale/ui.en.json', json({ 'mode.agent': 'Agent' }))
  }, '@local/aipilot/locale/ui.en.json must use a language id as its filename')
})

test('duplicate language ids are rejected case-insensitively', () => {
  if (process.platform === 'win32') {
    console.log('skip duplicate-language: NTFS is case-insensitive')
    return
  }
  expectError('duplicate-language', root => {
    copyFileSync(join(root, 'locale/en.json'), join(root, 'locale/EN.json'))
  }, 'duplicates locale en')
})

test('missing base locale is rejected', () => {
  expectError('missing-en', root => {
    rmSync(join(root, 'locale/en.json'))
  }, 'locale/en.json is required as the base locale')
})

test('empty meta.title is rejected', () => {
  expectError('empty-title', root => {
    write(root, 'locale/en.json', json({ meta: { title: '  ', description: 'x' } }))
  }, 'meta.title must be a non-empty string')
})

test('meta.detail must point to an existing packaged file', () => {
  expectError('missing-detail', root => {
    write(root, 'locale/en.json', json({ meta: { title: 'AI Pilot', description: 'x', detail: 'docs/nope.md' } }))
  }, 'meta.detail must point to an existing file inside the package')
})

test('oversized icon is rejected', () => {
  expectError('oversized-icon', root => {
    write(root, 'icon.svg', Buffer.alloc(MAX_ICON_BYTES + 1, 0x20))
  }, 'icon exceeds 256 KiB')
})

test('missing icon file is rejected', () => {
  expectError('missing-icon', root => {
    rmSync(join(root, 'icon.svg'))
  }, 'icon file does not exist')
})

test('missing icon export is rejected', () => {
  expectError('missing-icon-export', root => {
    const pkg = basePackage()
    delete pkg.exports['./icon']
    write(root, 'package.json', json(pkg))
  }, 'exports["./icon"] is missing')
})

test('missing bundle patch file is rejected', () => {
  expectError('missing-patch', root => {
    rmSync(join(root, 'cordis.patch.yml'))
  }, 'dsh.bundle.patch file does not exist')
})

test('malformed locale JSON is rejected', () => {
  expectError('broken-json', root => {
    write(root, 'locale/de.json', '{\n')
  }, 'de.json')
})

test('UI dictionaries must have identical key sets', () => {
  expectError('ui-key-mismatch', root => {
    write(root, 'ui-locale/ru.json', json({ 'mode.agent': 'Агент' }))
  }, 'different key sets')
})

test('UI dictionary values must be strings', () => {
  expectError('ui-non-string', root => {
    write(root, 'ui-locale/en.json', json({ 'mode.agent': 'Agent', 'mode.plan': 1 }))
  }, 'mode.plan must be a string')
})

console.log(`ok ${count} package metadata tests`)
