#!/usr/bin/env node
/**
 * check-ui-contract.mjs — project-specific gate for dialog chrome.
 *
 * A modal that hand-rolls its own chrome is invisible to check-affordances:
 * that gate matches `role="dialog"` implementations, not `<Dialog>` consumers,
 * so a copy of a shell's markup passes every generic gate. This gate makes
 * every modal declare which shell it uses and keeps the wrapper/shell honest.
 *
 * A file is a modal component when it lives under the renderer's components
 * directory and renders `<DialogContent>` directly, or imports a shell wrapper
 * (`CreateDialog` from `@/components/common`, `ConfirmDialog` from
 * `@/components/settings`) and its export or file name is itself a
 * dialog/modal. A page or nested helper that only hosts a shell is not a
 * modal: its chrome comes from the shell, and this gate checks chrome choice,
 * not wrapper use. Each modal declares one role in its JSDoc, beside `@surface`:
 *
 *   * @chrome form - Create or edit one agent
 *
 * Roles: confirm, form, detail, review, custom. `form` must use CreateDialog,
 * `confirm` must use ConfirmDialog, and detail/review/custom must use the raw
 * `<DialogContent>` primitive. `custom` also needs a reason after " - ".
 * Importing a shell and rendering `<DialogContent>` in the same file is the
 * copy-paste this gate exists to catch, so it fails. The form shell must keep a
 * fixed header, fixed footer and one scrolling body; a modal may not nest one
 * bordered, rounded surface inside another (code blocks are exempt).
 *
 * Zero dependencies. Reuses the kit's `walk` and `stripComments`.
 *
 * Usage:
 *   node scripts/checks/check-ui-contract.mjs [--src dir] [--list]
 * Config: anti-slop.config.json "uiContract" section (src), all optional.
 */

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { gateArgs } from '../anti-slop/cli.mjs'
import { extractExports, lineOf, stripComments, walk } from '../anti-slop/lib.mjs'

/** Report what this gate actually scanned, so the batch never counts a blank run as coverage. */
function arm(state, reason, scanned) {
  console.log(`[arming] ${JSON.stringify({ state, reason, scanned })}`)
}

/** The five chrome roles a modal may declare, in reporting order. */
export const CHROME_ROLES = ['confirm', 'form', 'detail', 'review', 'custom']

/** Roles whose chrome is the raw `<DialogContent>` primitive, not a shell. */
const PRIMITIVE_ROLES = new Set(['detail', 'review', 'custom'])

const DEFAULT_SRC = 'src/renderer/src/components'
const EXTENSIONS = ['.tsx', '.jsx']

/** Files that implement the shells themselves, or are the shadcn primitives:
 * tagging them as modal consumers would be circular. */
const EXEMPT = [
  /(^|\/)ui\//,
  /(^|\/)common\/create-dialog\.tsx$/,
  /(^|\/)settings\/confirm-dialog\.tsx$/
]

const SHELL_ROOTS = ['@/components/common', '@/components/settings']
const SHELL_NAMES = new Set(['CreateDialog', 'ConfirmDialog'])

/** The shell implementation that owns a scrolling body; a confirm is short by design. */
const SHELL_FILES = [
  { path: 'src/renderer/src/components/common/create-dialog.tsx', role: 'form' }
]
const SHELL_MARKERS = [
  ['DialogHeader', 'fixed header'],
  ['DialogFooter', 'fixed footer'],
  ['overflow-y-auto', 'scrolling body']
]
const MODAL_NAME_RE = /(?:Dialog|Modal)$/
const MODAL_FILE_RE = /(dialog|modal)/i
const IMPORT_RE = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+(['"])([^'"]+)\2/g
const RAW_DIALOG_RE = /<DialogContent(?=[\s/>])/
const TAG_LINE_RE = /^\s*(?:\/\*\*|\*)\s*(@chrome\b.*)$/

/** Normalise a path to forward slashes for display and matching. */
function normalise(file) {
  return file.split('\\').join('/')
}

/** True when the path is a shell implementation, not a modal consumer. */
function isExempt(file) {
  const rel = normalise(file)
  return EXEMPT.some((pattern) => pattern.test(rel))
}

/** The `@chrome` tags in a source file, in line order. Malformed tags keep a
 * null role so the validator reports the role instead of silently dropping it. */
export function parseChromeTags(source) {
  const tags = []
  source.split(/\r?\n/).forEach((text, index) => {
    const match = TAG_LINE_RE.exec(text)
    if (!match) return
    const body = match[1].replace(/\*\/\s*$/, '').trim()
    const parsed = /^@chrome\s+([A-Za-z][\w-]*)(?:\s+-\s*(.*))?$/.exec(body)
    tags.push({
      role: parsed ? parsed[1] : null,
      summary: parsed?.[2]?.trim() ?? '',
      line: index + 1
    })
  })
  return tags
}

/**
 * Shell wrappers imported from the two shell roots. Only named bindings from
 * `@/components/common` or `@/components/settings` count: a dark-import of the
 * module itself is not a consumer, and a local component named `*Dialog` is
 * not the shell.
 */
export function shellImports(source) {
  const found = new Set()
  for (const match of source.matchAll(IMPORT_RE)) {
    const specifier = normalise(match[3])
    if (!SHELL_ROOTS.some((root) => specifier === root || specifier.startsWith(`${root}/`))) {
      continue
    }
    for (const binding of match[1].split(',')) {
      const name = binding
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0]
        .trim()
      if (SHELL_NAMES.has(name)) found.add(name)
    }
  }
  return [...found]
}

/** The component export a modal file is about: the `*Dialog`/`*Modal` one,
 * falling back to its first function/class export. */
function componentExport(source) {
  const found = extractExports(source).filter(
    (entry) => entry.kind === 'function' || entry.kind === 'class' || entry.kind === 'default'
  )
  return found.find((entry) => MODAL_NAME_RE.test(entry.name)) ?? found[0] ?? null
}

/** True when the export or file name says this component *is* the modal, not a
 * page or helper that merely hosts a shell. */
function isModalName(name, file) {
  const stem = path.basename(file).replace(/\.[^.]+$/, '')
  return MODAL_NAME_RE.test(name) || MODAL_FILE_RE.test(stem)
}

/**
 * Read one file into a modal record, or null when it is not a modal consumer.
 * `file` is the display path; `source` is the raw file text.
 *
 * A shell import alone is not enough: only a `*Dialog`/`*Modal` export (or a
 * `dialog`/`modal` file name) is the modal. Wrapper-only hosts are exempt below.
 */
export function readModal(file, source) {
  if (isExempt(file)) return null
  const stripped = stripComments(source)
  const shells = shellImports(stripped)
  const raw = RAW_DIALOG_RE.exec(stripped)
  const component = componentExport(source)
  const name = component?.name ?? path.basename(file).replace(/\.[^.]+$/, '')
  // A page or nested helper that imports a shell is not the modal: its chrome
  // comes from the shell, and this gate checks chrome choice, not wrapper use.
  if (!raw && !(shells.length > 0 && isModalName(name, file))) return null

  return {
    file,
    name,
    line: component ? lineOf(source, component.index) : 1,
    tags: parseChromeTags(source),
    shells,
    rawLine: raw ? lineOf(stripped, raw.index) : null
  }
}

/** Modal records for an in-memory list of `{ file, source }` fixtures. */
export function detectModals(files) {
  return files.map(({ file, source }) => readModal(file, source)).filter(Boolean)
}

const issue = (record, line, detail) => `${record.file}:${line}  ${record.name} - ${detail}`

/** Rules applied to one modal record, as `file:line` messages. */
function checkRecord(record) {
  const issues = []
  if (record.tags.length === 0) {
    issues.push(
      issue(
        record,
        record.line,
        'no @chrome role; add `@chrome <role> - <summary>` beside @surface.'
      )
    )
    return issues
  }
  if (record.tags.length > 1) {
    const lines = record.tags.map((tag) => tag.line).join(', ')
    issues.push(
      issue(
        record,
        record.tags[0].line,
        `declares ${record.tags.length} @chrome tags (lines ${lines}); keep exactly one.`
      )
    )
    return issues
  }

  const tag = record.tags[0]
  if (!CHROME_ROLES.includes(tag.role)) {
    issues.push(
      issue(
        record,
        tag.line,
        `@chrome role "${tag.role ?? ''}" is not one of ${CHROME_ROLES.join(', ')}.`
      )
    )
    return issues
  }
  if (tag.role === 'form' && !record.shells.includes('CreateDialog')) {
    issues.push(
      issue(
        record,
        tag.line,
        '@chrome form but the file does not import CreateDialog from @/components/common.'
      )
    )
  }
  if (tag.role === 'confirm' && !record.shells.includes('ConfirmDialog')) {
    issues.push(
      issue(
        record,
        tag.line,
        '@chrome confirm but the file does not import ConfirmDialog from @/components/settings.'
      )
    )
  }
  if (PRIMITIVE_ROLES.has(tag.role) && record.rawLine === null) {
    issues.push(
      issue(
        record,
        tag.line,
        `@chrome ${tag.role} must render <DialogContent> directly, not a wrapper shell.`
      )
    )
  }
  if (tag.role === 'custom' && !tag.summary) {
    issues.push(
      issue(
        record,
        tag.line,
        '@chrome custom needs a reason after " - " (why the standard shells do not fit).'
      )
    )
  }
  if (record.shells.length > 0 && record.rawLine !== null) {
    issues.push(
      issue(
        record,
        record.rawLine,
        `imports ${record.shells.join(' and ')} but also renders <DialogContent>; use the shell instead of copying its chrome.`
      )
    )
  }
  return issues
}

/** Every contract violation across the modal records, as `file:line` strings. */
export function checkChrome(records) {
  return records.flatMap(checkRecord)
}

/** Missing structure markers in one shell source, as human-readable findings. */
export function checkShellSource(role, source) {
  const text = stripComments(source)
  return SHELL_MARKERS.filter(([marker]) => !text.includes(marker)).map(
    ([marker, label]) => `${role} shell is missing ${label} (${marker})`
  )
}

/** The two shells must keep a fixed header, a fixed footer and one scroll body. */
export function checkShells(base = process.cwd()) {
  const issues = []
  for (const shell of SHELL_FILES) {
    const full = path.join(base, shell.path)
    if (!existsSync(full)) {
      issues.push(`${shell.path}:1 the ${shell.role} shell file was not found`)
      continue
    }
    for (const message of checkShellSource(shell.role, readFileSync(full, 'utf8'))) {
      issues.push(`${shell.path}:1 ${message}`)
    }
  }
  return issues
}

/** The classes on one JSX line, when it has a static className literal. */
function classTokens(line) {
  const match = /className\s*=\s*(["'])([^"']*)\1/.exec(line)
  return match ? match[2].trim().split(/\s+/).filter(Boolean) : []
}

/** A bordered, rounded surface; side borders and code blocks do not count. */
function isSurface(tokens) {
  if (!tokens.some((token) => /^rounded(?:-|$)/.test(token))) return false
  return tokens.some(
    (token) => token === 'border' || /^border-(?!b$|t$|l$|r$|x$|y$|s$|e$)/.test(token)
  )
}

/**
 * Nested bordered surfaces inside a modal: an inner rounded border wrapped by
 * another one is a card-in-card, not a grouping. Code/output blocks are exempt.
 */
export function nestedSurfaceIssues(source, file) {
  const lines = stripComments(source).split(/\r?\n/)
  const issues = []
  let codeDepth = 0
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (/<(?:pre|code)\b/.test(line)) codeDepth += 1
    if (/<\/(?:pre|code)>/.test(line)) codeDepth = Math.max(0, codeDepth - 1)
    const outerTokens = classTokens(line)
    if (codeDepth > 0 || !isSurface(outerTokens)) continue
    const outerIndent = line.match(/^\s*/)[0].length
    for (let next = index + 1; next < lines.length; next += 1) {
      const candidate = lines[next]
      if (candidate.trim() === '') continue
      const indent = candidate.match(/^\s*/)[0].length
      if (indent <= outerIndent) break
      if (/<(?:pre|code)\b/.test(candidate)) break
      const tokens = classTokens(candidate)
      if (tokens.includes('font-mono') || !isSurface(tokens)) continue
      issues.push(
        `${file}:${next + 1}  nested surface: a bordered surface already starts at line ${index + 1}; use dividers inside it.`
      )
      break
    }
  }
  return issues
}

/** Inventory counts per role; files without a recognised role count as
 * `untagged` so the list accounts for every modal it scanned. */
export function chromeCounts(records) {
  const counts = Object.fromEntries([...CHROME_ROLES, 'untagged'].map((key) => [key, 0]))
  for (const record of records) {
    const role = record.tags.length === 1 ? record.tags[0].role : null
    counts[CHROME_ROLES.includes(role) ? role : 'untagged'] += 1
  }
  return counts
}

/** `--list`: inventory grouped by role, with the custom reasons spelled out. */
export function formatList(records, src) {
  const counts = chromeCounts(records)
  const lines = [`Modal chrome inventory: ${records.length} modal(s) under ${src}`, '']
  if (records.length === 0) {
    lines.push('(no modal components found)')
    return `${lines.join('\n')}\n`
  }
  for (const role of [...CHROME_ROLES, 'untagged']) {
    const group = records.filter((record) => {
      const tagRole = record.tags.length === 1 ? record.tags[0].role : null
      return role === 'untagged' ? !CHROME_ROLES.includes(tagRole) : tagRole === role
    })
    if (group.length === 0) continue
    lines.push(`${role} (${counts[role]})`)
    for (const record of group) {
      const reason = role === 'custom' ? ` - ${record.tags[0].summary}` : ''
      lines.push(`  ${record.file}:${record.line}  ${record.name}${reason}`)
    }
  }
  return `${lines.join('\n')}\n`
}

/** The gate's own config section; read directly so a repo section no vendored
 * kit section knows about does not warn on every other gate. */
function loadUiContractConfig() {
  const file = path.join(process.cwd(), 'anti-slop.config.json')
  if (!existsSync(file)) return {}
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    return parsed?.uiContract && typeof parsed.uiContract === 'object' ? parsed.uiContract : {}
  } catch {
    return {}
  }
}

const USAGE =
  'Usage: node scripts/checks/check-ui-contract.mjs [--src dir] [--list]\n' +
  'Every modal declares `@chrome <role> - <summary>` beside @surface, where role is\n' +
  'confirm, form, detail, review or custom. form uses CreateDialog, confirm uses\n' +
  'ConfirmDialog, and detail/review/custom use <DialogContent> directly.\n' +
  'Config: anti-slop.config.json "uiContract" section (src), all optional.'

function main() {
  const cfg = loadUiContractConfig()
  const configured = typeof cfg.src === 'string' && cfg.src.trim() ? cfg.src : DEFAULT_SRC
  const { args } = gateArgs({
    argv: process.argv.slice(2),
    usage: USAGE,
    spec: { '--src': 'string', '--list': 'flag' },
    defaults: { src: configured }
  })

  const srcAbs = path.resolve(args.src)
  if (!existsSync(srcAbs)) {
    arm('inert', `no sources under ${args.src}`, 0)
    console.log(`[ok] No sources under ${args.src} - the UI contract gate is INERT.`)
    process.exit(0)
  }

  const files = walk(srcAbs, srcAbs, { extensions: EXTENSIONS }).map((entry) => ({
    file: normalise(path.relative(process.cwd(), entry.full)),
    source: readFileSync(entry.full, 'utf8')
  }))
  if (!args.list) arm('armed', 'dialog chrome and shell markers', files.length)
  const records = detectModals(files)

  if (args.list) {
    process.stdout.write(formatList(records, args.src))
    process.exit(0)
  }

  const modalFiles = new Set(records.map((record) => record.file))
  const issues = [
    ...checkChrome(records),
    ...checkShells(),
    ...files
      .filter(({ file }) => modalFiles.has(file))
      .flatMap(({ file, source }) => nestedSurfaceIssues(source, file))
  ]
  if (records.length === 0 && issues.length === 0) {
    console.log(`[ok] UI contract check passed (0 modal components under ${args.src}).`)
    process.exit(0)
  }
  if (issues.length === 0) {
    const counts = chromeCounts(records)
    const roles = CHROME_ROLES.filter((role) => counts[role] > 0)
      .map((role) => `${role} ${counts[role]}`)
      .join(', ')
    console.log(`[ok] UI contract check passed (${records.length} modal(s); ${roles}).`)
    process.exit(0)
  }

  const failing = records.filter((record) => checkRecord(record).length > 0).length
  console.error(
    `[x] UI contract check FAILED (${issues.length} issue(s); ${failing} of ${records.length} modal(s)):\n`
  )
  for (const failure of issues) console.error(`  - ${failure}`)
  console.error(
    '\n  Fix: declare one `@chrome <role> - <summary>` in the modal JSDoc. form uses\n' +
      '  CreateDialog, confirm uses ConfirmDialog; detail, review and custom render\n' +
      '  <DialogContent> directly, and custom adds the reason it is not a standard shell.'
  )
  process.exit(1)
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isMain) main()
