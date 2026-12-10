#!/usr/bin/env node
/**
 * Repository Markdown check.
 *
 * Verifies UTF-8 text, balanced code fences, existing relative link targets,
 * and the current version/test counters in the user-facing docs. No external
 * dependencies; run from the plugin directory or the repository root.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const errors = []
const files = execFileSync('git', ['-C', root, 'ls-files', '-z', '--', '*.md'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)
  .sort()

function checkLinks(file, text) {
  const base = dirname(file)
  const linkPattern = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g
  for (const match of text.matchAll(linkPattern)) {
    const target = match[1].replace(/^<|>$/g, '')
    if (target === '' || target.startsWith('#') || target.startsWith('/')) continue
    if (/^(?:https?:|mailto:|tel:|data:)/i.test(target)) continue
    const clean = target.split('#')[0].split('?')[0]
    if (clean === '') continue
    let decoded = clean
    try { decoded = decodeURIComponent(clean) } catch {}
    if (!existsSync(resolve(root, base, decoded))) {
      errors.push(`${file}: missing link target ${target}`)
    }
  }
}

function checkFile(file) {
  const full = join(root, file)
  let text
  try {
    text = readFileSync(full, 'utf8')
  } catch (error) {
    errors.push(`${file}: cannot read (${error.message})`)
    return
  }
  if (text.includes('\uFFFD')) errors.push(`${file}: invalid UTF-8 replacement character`)
  const fences = text.split(/\r?\n/).filter(line => /^\s*```/.test(line)).length
  if (fences % 2 !== 0) errors.push(`${file}: unbalanced code fences (${fences})`)
  if (extname(file) === '.md') checkLinks(file, text)
}

for (const file of files) checkFile(file)

const pkg = JSON.parse(readFileSync(join(root, 'aipilot-plugin/package.json'), 'utf8'))
const version = pkg.version
const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
if (!changelog.includes(`## ${version}`)) errors.push(`CHANGELOG.md: no section for ${version}`)
const readme = readFileSync(join(root, 'README.md'), 'utf8')
if (!readme.includes('70 тестов') || !readme.includes('58 тестов')) {
  errors.push('README.md: expected 70 orchestrator and 58 web-access tests')
}
const install = readFileSync(join(root, 'aipilot-plugin/INSTALL.md'), 'utf8')
if (!install.includes('70 тестов') || !install.includes('58 тестов')) {
  errors.push('INSTALL.md: expected 70 orchestrator and 58 web-access tests')
}
const installEn = readFileSync(join(root, 'aipilot-plugin/INSTALL.en.md'), 'utf8')
if (!installEn.includes('70 orchestrator') || !installEn.includes('58 web-access')) {
  errors.push('INSTALL.en.md: expected 70 orchestrator and 58 web-access tests')
}

if (errors.length > 0) {
  console.error(`Markdown check failed (${errors.length}):`)
  for (const error of errors) console.error(`- ${error}`)
  process.exit(1)
}
console.log(`ok ${files.length} markdown files; ${version}; links, fences, UTF-8, counters`)
