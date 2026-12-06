#!/usr/bin/env node
/**
 * check-jsx-skeletons.mjs — advisory JSX structure duplicate arm.
 *
 * The token-based duplicate gate sees code clones; it does not see two pages
 * that spell the same header/section/footer skeleton with different text and
 * props. This scans JSX tag sequences, ignores attributes and text, and reports
 * an 8-tag sequence that appears in two or more files.
 *
 * It is advisory on purpose: upstream deliberately kept this arm out of the
 * blocking duplicate gate because a short window fires on ordinary card lists.
 * The chrome contract covers the modal-copy failure this originally targeted.
 * Read the report; extract a layout/component when the rows are the same job.
 *
 * Usage:
 *   node scripts/checks/check-jsx-skeletons.mjs [--src dir] [--window 8]
 */

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { gateArgs } from '../anti-slop/cli.mjs'
import { stripComments, walk } from '../anti-slop/lib.mjs'

const DEFAULT_SRC = 'src/renderer/src/components'
const DEFAULT_WINDOW = 8
const EXTENSIONS = ['.tsx', '.jsx']
const TAG_RE = /<([A-Za-z][\w.]*)/g
const STRUCTURAL = new Set([
  'main',
  'section',
  'header',
  'footer',
  'nav',
  'aside',
  'ul',
  'ol',
  'li',
  'article'
])

/** The structural tag names in one source, in order. */
export function skeletonTokens(source) {
  const text = stripComments(source)
  const tokens = []
  for (const match of text.matchAll(TAG_RE)) {
    const name = match[1]
    if (name[0] === name[0].toUpperCase() || STRUCTURAL.has(name)) tokens.push(name)
  }
  return tokens
}

/** Every n-tag window, as a stable string. */
export function windowsOf(tokens, size = DEFAULT_WINDOW) {
  const windows = []
  for (let index = 0; index + size <= tokens.length; index += 1) {
    windows.push(tokens.slice(index, index + size).join(' > '))
  }
  return windows
}

/** Windows shared by two or more files, with the files that contain them. */
export function repeatedSkeletons(files, size = DEFAULT_WINDOW) {
  const seen = new Map()
  for (const { file, source } of files) {
    for (const window of new Set(windowsOf(skeletonTokens(source), size))) {
      const entry = seen.get(window) ?? []
      entry.push(file)
      seen.set(window, entry)
    }
  }
  return [...seen.entries()]
    .filter(([, files]) => files.length > 1)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
}

function main() {
  const { args } = gateArgs({
    argv: process.argv.slice(2),
    usage: 'Usage: node scripts/checks/check-jsx-skeletons.mjs [--src dir] [--window 8]',
    spec: { '--src': 'string', '--window': 'number' },
    defaults: { src: DEFAULT_SRC, window: DEFAULT_WINDOW }
  })
  const srcAbs = path.resolve(args.src)
  if (!existsSync(srcAbs)) {
    console.log(`[ok] JSX skeletons: no sources under ${args.src}; advisory is INERT.`)
    process.exit(0)
  }
  const files = walk(srcAbs, srcAbs, { extensions: EXTENSIONS })
    .map((entry) => ({
      file: path.relative(process.cwd(), entry.full).replace(/\\/g, '/'),
      source: readFileSync(entry.full, 'utf8')
    }))
    .filter(({ file }) => !/(^|\/)ui\//.test(file))
  const repeated = repeatedSkeletons(files, args.window)
  if (repeated.length === 0) {
    console.log(`[ok] JSX skeletons: ${files.length} file(s), no shared ${args.window}-tag window.`)
    process.exit(0)
  }
  console.log(
    `[note] JSX skeletons: ${repeated.length} shared ${args.window}-tag window(s); advisory only.`
  )
  for (const [window, owners] of repeated.slice(0, 10)) {
    console.log(`\n  ${owners.length} files: ${owners.join(', ')}`)
    console.log(`    ${window}`)
  }
  console.log(
    '\n  If these are the same job, extract the shared layout or component.\n' +
      '  If they only share primitives, ignore the row.'
  )
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isMain) main()
