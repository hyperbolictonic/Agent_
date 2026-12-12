#!/usr/bin/env node
/**
 * check-doc-hygiene.mjs — published prose must not carry personal data.
 *
 * A repository that becomes public publishes every markdown file it has ever
 * tracked, and the two things that leak from prose are an address that belongs
 * to a real person and a path into a real home directory. Neither shows up in a
 * code review, because both look like ordinary text: `you@gmail.com` reads as an
 * example until it reaches a stranger's search results, and
 * `C:\Users\alice\projects` names an account as surely as a signature does.
 *
 * So the rule is about shape, not intent. Two shapes are refused:
 *
 *   - an email address whose domain is not reserved for documentation
 *     (RFC 2606: example.com/org/net, .invalid, .test, localhost). Anything else
 *     is treated as somebody's mailbox;
 *   - an absolute path into a home directory, on any platform this repo's
 *     documents mention: Windows drive paths, macOS /Users, Linux /home, and
 *     WSL /mnt/<drive>/Users.
 *
 * Placeholder accounts (`user`, `you`, `yourname`, `example`) are allowed, since
 * a document has to show *some* account name and the alternative is a doc that
 * cannot show a command. The bar is a name that resolves to nobody, not the
 * absence of a name.
 *
 * Scope is what git tracks: `git ls-files` over .md/.mdx/.txt. That is exactly
 * the published set, so a file git ignores can never fail the gate and a file
 * that gets published can never escape it. Outside a git checkout the same
 * extensions are walked from disk, with build output and local backups skipped.
 *
 * Usage:
 *   node scripts/checks/check-doc-hygiene.mjs [--summary] [--list]
 *     --summary  one line per rule instead of every finding
 *     --list     print the documents this run judged, then exit
 * Config: a sibling scripts/checks/doc-hygiene.json (paths, allow), all optional.
 * It is not in anti-slop.config.json because the kit validates that file's keys.
 */

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { gateArgs } from '../anti-slop/cli.mjs'
import { walk } from '../anti-slop/lib.mjs'

/** Report what this gate actually scanned, so the batch never counts a blank run as coverage. */
function arm(state, reason, scanned) {
  console.log(`[arming] ${JSON.stringify({ state, reason, scanned })}`)
}

const EXTENSIONS = ['.md', '.mdx', '.txt']

/** Domains reserved for documentation, so an address on one resolves to nobody. */
const PLACEHOLDER_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'example.invalid',
  'example.test',
  'invalid',
  'test',
  'localhost',
  'company.com',
  'domain.com',
  'yourdomain.com',
  'acme.com'
])

/** Account names a document may use to stand in for a real one. */
const PLACEHOLDER_USERS = new Set([
  'user',
  'users',
  'username',
  'you',
  'your-name',
  'yourname',
  'your_user',
  'name',
  'someone',
  'example',
  'alice',
  'bob',
  'me',
  'x'
])

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g

/**
 * Absolute paths into a home directory. The macOS rule refuses to match the tail
 * of a Windows path (`C:/Users/x`), so one path is reported once, by its platform.
 */
const HOME_RULES = [
  {
    rule: 'windows-home',
    re: /[A-Za-z]:[\\/]{1,2}Users[\\/]+([^\\/\s"'`)\]|]+)/g
  },
  {
    rule: 'macos-home',
    re: /(?<![A-Za-z]:)(?<!\/mnt\/[A-Za-z])\/Users\/([A-Za-z0-9._-]+)/g
  },
  {
    rule: 'linux-home',
    re: /\/home\/([A-Za-z0-9._-]+)/g
  },
  {
    rule: 'wsl-home',
    re: /\/mnt\/[A-Za-z]\/(?:Users|home)\/([A-Za-z0-9._-]+)/g
  }
]

/** Line number of an index in a text, 1-based. */
function lineAt(text, index) {
  return text.slice(0, index).split('\n').length
}

/** The domain of an address, lowercased. */
export function domainOf(address) {
  return address.slice(address.indexOf('@') + 1).toLowerCase()
}

/** True when an address is a documented placeholder rather than a mailbox. */
export function isPlaceholderAddress(address, allow = new Set()) {
  const lower = address.toLowerCase()
  if (allow.has(lower)) return true
  return PLACEHOLDER_DOMAINS.has(domainOf(lower))
}

/** True when an account name stands in for a real one. */
export function isPlaceholderUser(name) {
  return PLACEHOLDER_USERS.has(name.toLowerCase())
}

/**
 * Every personal-data finding in one document. Pure, so the test can drive it
 * with text rather than files.
 */
export function findingsIn(text, allow = new Set()) {
  const found = []
  for (const match of text.matchAll(EMAIL_RE)) {
    if (isPlaceholderAddress(match[0], allow)) continue
    found.push({ rule: 'email', value: match[0], line: lineAt(text, match.index ?? 0) })
  }
  for (const { rule, re } of HOME_RULES) {
    for (const match of text.matchAll(re)) {
      if (isPlaceholderUser(match[1] ?? '')) continue
      found.push({ rule, value: match[0], line: lineAt(text, match.index ?? 0) })
    }
  }
  return found.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule))
}

/** The tracked documents under `root`, relative and sorted, or null without git. */
export function trackedDocs(root, pathspecs = []) {
  const args = ['ls-files', '-z']
  const specs = pathspecs.length > 0 ? pathspecs : EXTENSIONS.map((ext) => `*${ext}`)
  args.push('--', ...specs)
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' })
  if (result.error || result.status !== 0) return null
  return (result.stdout ?? '')
    .split('\0')
    .filter(Boolean)
    .map((file) => file.replace(/\\/g, '/'))
    .sort()
}

/** Fallback when there is no git checkout: walk the disk, skipping what is not published. */
export function walkedDocs(root) {
  const skip = /(^|\/)(node_modules|dist|out|\.git|\.anti-slop)(\/|$)/
  return walk(root, root, { extensions: EXTENSIONS })
    .map((entry) => path.relative(root, entry.full).replace(/\\/g, '/'))
    .filter((file) => !skip.test(file))
    .sort()
}

function loadConfig() {
  // Beside this gate rather than in anti-slop.config.json: the kit validates the
  // keys of that file and would report this section as unknown.
  try {
    const file = path.join(path.dirname(path.resolve(process.argv[1] ?? import.meta.filename)), 'doc-hygiene.json')
    const section = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    return section && typeof section === 'object' ? section : {}
  } catch {
    return {}
  }
}

function main() {
  const { args } = gateArgs({
    argv: process.argv.slice(2),
    usage:
      'Usage: node scripts/checks/check-doc-hygiene.mjs [--summary] [--list]\n' +
      'Fails on an email address outside a documentation domain, or an absolute\n' +
      'path into a home directory, in any tracked .md/.mdx/.txt file.',
    spec: { '--summary': 'flag', '--list': 'flag' }
  })

  const cfg = loadConfig()
  const allow = new Set(
    Array.isArray(cfg.allow) ? cfg.allow.map((value) => String(value).toLowerCase()) : []
  )
  const pathspecs = Array.isArray(cfg.paths) ? cfg.paths.map(String) : []

  const root = process.cwd()
  const tracked = trackedDocs(root, pathspecs)
  const docs = tracked ?? walkedDocs(root)
  const source = tracked ? 'git' : 'disk'

  if (args.list) {
    for (const file of docs) console.log(`  ${file}`)
    process.exit(0)
  }

  if (docs.length === 0) {
    arm('inert', 'no-docs', 0)
    console.log('[ok] doc hygiene: no markdown or text documents to judge.')
    process.exit(0)
  }

  arm('armed', `tracked prose via ${source}`, docs.length)

  const failures = []
  for (const file of docs) {
    const text = readFileSync(path.join(root, file), 'utf8')
    for (const finding of findingsIn(text, allow)) failures.push({ file, ...finding })
  }

  if (failures.length === 0) {
    console.log(`[ok] doc hygiene: ${docs.length} document(s), no personal data.`)
    process.exit(0)
  }

  const byRule = new Map()
  for (const failure of failures) byRule.set(failure.rule, (byRule.get(failure.rule) ?? 0) + 1)

  console.error(
    `[x] doc hygiene: ${failures.length} personal-data finding(s) in ` +
      `${new Set(failures.map((f) => f.file)).size} document(s):\n`
  )
  const shown = args.summary ? failures.slice(0, 12) : failures.slice(0, 40)
  for (const failure of shown) {
    console.error(`  ${failure.file}:${failure.line}  ${failure.rule}  ${failure.value}`)
  }
  if (failures.length > shown.length) {
    console.error(`  … ${failures.length - shown.length} more (run without --summary to see them)`)
  }
  const rules = [...byRule.entries()].map(([rule, count]) => `${count} ${rule}`).join(', ')
  console.error(
    `\n  by rule: ${rules}\n` +
      '  Fix: use a reserved domain (example.com) and a placeholder account (user);\n' +
      '  a document can show a command without naming anyone who exists.\n' +
      '  Deliberate exceptions go in scripts/checks/doc-hygiene.json "allow".'
  )
  process.exit(1)
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isMain) main()
