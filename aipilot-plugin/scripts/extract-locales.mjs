#!/usr/bin/env node
/**
 * Extract the AI Pilot UI dictionaries from client.js into ui-locale/*.json.
 *
 * The JSON files are the translation source. Language packs are generated back
 * into client.js by writing the same objects; this avoids a runtime fetch and
 * keeps the single-file client artifact build-free.
 */
import { writeFileSync } from 'node:fs'
import {
  LANGUAGES,
  dictionaryPath,
  objectAt,
  readClient,
} from './locale-dicts.mjs'

const source = readClient()
const dictionaries = Object.fromEntries(LANGUAGES.map(language => [language, objectAt(source, language)]))
for (const language of LANGUAGES) {
  const dict = dictionaries[language]
  if (Object.values(dict).some(value => typeof value !== 'string')) {
    throw new Error(`${language} contains a non-string value`)
  }
  writeFileSync(dictionaryPath(language), `${JSON.stringify(dict, null, 2)}\n`)
}
console.log(`extracted ${Object.keys(dictionaries.en).length} en + ${Object.keys(dictionaries.ru).length} ru UI strings`)
