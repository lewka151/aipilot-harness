#!/usr/bin/env node
/**
 * Rebuild the two embedded UI dictionaries in client.js from ui-locale/*.json.
 *
 * ui-locale/ru.json is the translation source. Never translate Russian into
 * Russian; translation tasks read that file and write ui-locale/<target>.json.
 */
import { writeFileSync } from 'node:fs'
import {
  clientPath,
  readClient,
  readDictionaries,
  replaceGenerated,
} from './locale-dicts.mjs'

const dictionaries = readDictionaries()
const source = readClient()
const next = replaceGenerated(source, dictionaries)
if (next === source) {
  console.log('locales already in sync')
  process.exit(0)
}
writeFileSync(clientPath, next)
console.log(`synced ${Object.keys(dictionaries.en).length} en + ${Object.keys(dictionaries.ru).length} ru strings into client.js`)
