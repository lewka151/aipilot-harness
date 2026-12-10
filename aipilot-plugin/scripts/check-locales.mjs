#!/usr/bin/env node
/** Verify that the generated UI dictionaries exactly match ui-locale/*.json. */
import {
  LANGUAGES,
  objectAt,
  readClient,
  readDictionaries,
} from './locale-dicts.mjs'

const dictionaries = readDictionaries()
const source = readClient()
const keys = LANGUAGES.map(language => Object.keys(dictionaries[language]).sort())
for (const language of LANGUAGES) {
  const generated = objectAt(source, language)
  if (JSON.stringify(generated) !== JSON.stringify(dictionaries[language])) {
    console.error(`ui-locale/${language}.json is out of sync with client.js; run npm run sync:locales`)
    process.exit(1)
  }
  if (Object.keys(generated).some(key => typeof generated[key] !== 'string')) {
    console.error(`ui-locale/${language}.json contains a non-string value`)
    process.exit(1)
  }
}
const [first, ...rest] = keys
for (const other of rest) {
  if (JSON.stringify(first) !== JSON.stringify(other)) {
    console.error('UI dictionaries have different key sets')
    process.exit(1)
  }
}
console.log(`ok ${keys[1]?.length ?? 0} ru + ${first?.length ?? 0} en UI strings`)
