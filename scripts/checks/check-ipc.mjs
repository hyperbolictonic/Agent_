#!/usr/bin/env node
/**
 * check-ipc.mjs — project-specific gate for the Electron IPC seam.
 *
 * The generic anti-slop gates do not know which strings cross the preload
 * boundary, so a rename on one side is a runtime error the type checker cannot
 * see. This gate enforces the project's own rules from docs/PLAN.md:
 *
 *   1. Every channel the renderer invokes is registered with ipcMain.
 *   2. Every registered handler is reachable from preload (no dead handlers).
 *   3. Every channel preload listens on is sent from main.
 *   4. A channel is registered once.
 *   5. A handler that reads its input validates it first (zod parse).
 *
 * invoke ↔ handle; send ↔ ipcMain.on; main send ↔ preload on.
 * Only string literals are checked. Dynamic channel names are reported as a
 * note instead of failing, so the gate stays honest about its coverage.
 *
 * Zero dependencies. Run directly:
 *   node scripts/checks/check-ipc.mjs [repo-root]
 */

import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const MAIN_DIRS = ['src/main']
const PRELOAD_DIRS = ['src/preload']
const SOURCE_EXT = ['.ts', '.tsx', '.mts', '.cts']

const HANDLE_RE = /\bipcMain\.(handle|handleOnce|on|once)\s*\(\s*(['"])([^'"]+)\2/g
const INVOKE_RE = /\bipcRenderer\.(invoke|send|sendSync)\s*\(\s*(['"])([^'"]+)\2/g
const LISTEN_RE = /\bipcRenderer\.(on|once|addListener)\s*\(\s*(['"])([^'"]+)\2/g
const SEND_RE = /\b(?:webContents|sender|event\.sender)\.send\s*\(\s*(['"])([^'"]+)\1/g
const DYNAMIC_HANDLE_RE = /\bipcMain\.(?:handle|on)\s*\(\s*[^'"]/g

/** Recursively list source files under one repo-relative directory. */
export function listSources(root, dir) {
  const out = []
  const walk = (abs) => {
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(abs, entry.name))
      else if (SOURCE_EXT.includes(path.extname(entry.name))) out.push(path.join(abs, entry.name))
    }
  }
  walk(path.join(root, dir))
  return out
}

const lineOf = (source, index) => source.slice(0, index).split('\n').length

/** Body of the handler whose call starts at `from`, skipping quoted braces. */
export function readCall(source, from) {
  const arrow = source.indexOf('=>', from)
  if (arrow === -1) return null
  let index = arrow + 2
  while (index < source.length && /\s/.test(source[index])) index += 1
  if (source[index] !== '{') {
    const end = source.indexOf('\n', index)
    return { body: source.slice(index, end === -1 ? source.length : end), start: index }
  }
  let depth = 0
  let quote = null
  let cursor = index
  for (; cursor < source.length; cursor += 1) {
    const char = source[cursor]
    if (quote) {
      if (char === '\\') cursor += 1
      else if (char === quote) quote = null
      continue
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char
      continue
    }
    if (char === '{') depth += 1
    else if (char === '}') {
      depth -= 1
      if (depth === 0) {
        cursor += 1
        break
      }
    }
  }
  return { body: source.slice(index, cursor), start: index }
}

/** ipcMain registrations, with the channel, body, and input parameter name. */
export function extractHandlers(source, file) {
  const handlers = []
  for (const match of source.matchAll(HANDLE_RE)) {
    const [full, method, , channel] = match
    const callStart = match.index + full.length
    const call = readCall(source, callStart)
    const signature = source.slice(callStart, call?.start ?? callStart)
    const param = /\(\s*[^,)]*,\s*([A-Za-z_$][\w$]*)/.exec(signature)?.[1] ?? null
    handlers.push({
      channel,
      method,
      param,
      body: call?.body ?? '',
      file,
      line: lineOf(source, match.index)
    })
  }
  return handlers
}

/** Preload channels, split by how they travel. */
export function extractPreload(source, file) {
  const invoke = []
  const send = []
  const listen = []
  for (const match of source.matchAll(INVOKE_RE)) {
    const target = match[1] === 'invoke' ? invoke : send
    target.push({ channel: match[3], file, line: lineOf(source, match.index) })
  }
  for (const match of source.matchAll(LISTEN_RE)) {
    listen.push({ channel: match[3], file, line: lineOf(source, match.index) })
  }
  return { invoke, send, listen }
}

/** Channels main pushes to a renderer. */
export function extractSends(source, file) {
  return [...source.matchAll(SEND_RE)].map((match) => ({
    channel: match[2],
    file,
    line: lineOf(source, match.index)
  }))
}

const unique = (items, key) => [...new Map(items.map((item) => [item[key], item])).values()]

/** Run every rule over already-extracted channel sets. */
export function checkChannels({ handlers, invokes, preloadSends, preloadListeners, mainSends }) {
  const issues = []
  const handled = handlers.filter((handler) => handler.method.startsWith('handle'))
  const listening = handlers.filter((handler) => !handler.method.startsWith('handle'))

  const seen = new Map()
  for (const handler of handled) {
    const first = seen.get(handler.channel)
    if (first) {
      issues.push(
        `duplicate handler "${handler.channel}" (${first.file}:${first.line} and ${handler.file}:${handler.line})`
      )
    } else {
      seen.set(handler.channel, handler)
    }
    if (listening.some((item) => item.channel === handler.channel)) {
      issues.push(
        `channel "${handler.channel}" is both handled and listened on (${handler.file}:${handler.line})`
      )
    }
  }

  const invoked = new Set(invokes.map((item) => item.channel))
  for (const item of unique(invokes, 'channel')) {
    if (!handled.some((handler) => handler.channel === item.channel)) {
      issues.push(
        `preload invokes "${item.channel}" but main never handles it (${item.file}:${item.line})`
      )
    }
  }
  for (const handler of unique(handled, 'channel')) {
    if (!invoked.has(handler.channel)) {
      issues.push(
        `handler "${handler.channel}" is never invoked from preload (${handler.file}:${handler.line})`
      )
    }
  }

  const sentFromPreload = new Set(preloadSends.map((item) => item.channel))
  for (const item of unique(preloadSends, 'channel')) {
    if (!listening.some((handler) => handler.channel === item.channel)) {
      issues.push(
        `preload sends "${item.channel}" but main never listens for it (${item.file}:${item.line})`
      )
    }
  }
  for (const handler of unique(listening, 'channel')) {
    if (!sentFromPreload.has(handler.channel)) {
      issues.push(
        `main listens on "${handler.channel}" but preload never sends it (${handler.file}:${handler.line})`
      )
    }
  }

  const sentFromMain = new Set(mainSends.map((item) => item.channel))
  for (const item of unique(preloadListeners, 'channel')) {
    if (!sentFromMain.has(item.channel)) {
      issues.push(
        `preload listens on "${item.channel}" but main never sends it (${item.file}:${item.line})`
      )
    }
  }

  for (const handler of handlers) {
    if (!handler.param) continue
    const usesInput = new RegExp(`\\b${handler.param}\\b`).test(handler.body)
    const validates = /\.(?:parse|safeParse)\s*\(/.test(handler.body)
    if (usesInput && !validates) {
      issues.push(
        `handler "${handler.channel}" reads "${handler.param}" without zod .parse() (${handler.file}:${handler.line})`
      )
    }
  }

  return issues
}

function main() {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const root = path.resolve(process.argv[2] ?? path.join(here, '..', '..'))
  const mainFiles = MAIN_DIRS.flatMap((dir) => listSources(root, dir))
  const preloadFiles = PRELOAD_DIRS.flatMap((dir) => listSources(root, dir))

  const handlers = []
  let dynamicHandles = 0
  for (const file of mainFiles) {
    const source = readFileSync(file, 'utf8')
    handlers.push(...extractHandlers(source, path.relative(root, file)))
    dynamicHandles += (source.match(DYNAMIC_HANDLE_RE) ?? []).length
  }

  const invokes = []
  const preloadSends = []
  const preloadListeners = []
  for (const file of preloadFiles) {
    const found = extractPreload(readFileSync(file, 'utf8'), path.relative(root, file))
    invokes.push(...found.invoke)
    preloadSends.push(...found.send)
    preloadListeners.push(...found.listen)
  }

  const mainSends = mainFiles.flatMap((file) =>
    extractSends(readFileSync(file, 'utf8'), path.relative(root, file))
  )

  const issues = checkChannels({
    handlers,
    invokes,
    preloadSends,
    preloadListeners,
    mainSends
  })
  const summary =
    `${handlers.length} handler(s), ${invokes.length} invoke(s), ` +
    `${preloadSends.length} send(s), ${preloadListeners.length} listener(s), ` +
    `${mainSends.length} push channel(s)`

  if (issues.length === 0) {
    console.log(`[ok] IPC check passed (${summary}).`)
    if (dynamicHandles > 0) {
      console.log(`[note] ${dynamicHandles} dynamic ipcMain channel(s) are not checked.`)
    }
    process.exit(0)
  }

  console.error(`[x] IPC check FAILED (${issues.length} issue(s); ${summary}):\n`)
  for (const issue of issues) console.error(`  - ${issue}`)
  console.error(
    '\n  Fix: wire the channel on both sides, or validate the payload with the zod\n' +
      '  schema from src/shared/contracts.ts. See the IPC rules in docs/PLAN.md.'
  )
  process.exit(1)
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isMain) main()
