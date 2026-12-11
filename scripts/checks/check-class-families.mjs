#!/usr/bin/env node
/**
 * check-class-families.mjs — near-duplicate className detection.
 *
 * `check-class-literals` counts exact, whitespace-normalised literals. That
 * misses the common drift where one component says `border-border` and another
 * `border-border/60`, or `bg-muted` and `bg-muted/40`. This gate normalises the
 * opacity suffix on every token, sorts the tokens, and counts each family. A
 * family that appears three or more times is design-system chrome re-spelled.
 *
 * The baseline records today's families. The gate fails only on a new family or
 * a family that grew, so existing debt does not block and new drift cannot hide.
 *
 * `--update-baseline` writes that baseline and refuses to grow it; `--dry-run`
 * prints what a snapshot would change, writes nothing, and exits nonzero exactly
 * when the real run would refuse. Review with `--dry-run`, then snapshot, so a
 * review pass never needs a scratch file.
 *
 * Usage:
 *   node scripts/checks/check-class-families.mjs [--src dir] [--baseline file]
 *     [--update-baseline] [--dry-run] [--force] [--summary]
 * Config: anti-slop.config.json "classFamilies" section (src), all optional.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { gateArgs } from '../anti-slop/cli.mjs'
import { stripComments, walk } from '../anti-slop/lib.mjs'

/** Report what this gate actually scanned, so the batch never counts a blank run as coverage. */
function arm(state, reason, scanned) {
  console.log(`[arming] ${JSON.stringify({ state, reason, scanned })}`)
}

const DEFAULT_SRC = 'src/renderer/src/components'
const DEFAULT_BASELINE = 'scripts/checks/class-families.baseline.json'
const MIN_OCCURRENCES = 3
const EXTENSIONS = ['.tsx', '.jsx']
const CLASS_RE = /className\s*=\s*(["'])([^"']*)\1/g

/** Normalise a class token so opacity variants share one family. */
export function familyToken(token) {
  return token.replace(/\/\d+$/, '')
}

/** The sorted, opacity-normalised family for a className literal. */
export function familyOf(raw) {
  return raw
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(familyToken)
    .sort()
    .join(' ')
}

/** Every family in one source, with the line it starts on. */
export function familiesIn(source) {
  const text = stripComments(source)
  const found = []
  for (const match of text.matchAll(CLASS_RE)) {
    const family = familyOf(match[2])
    if (!family) continue
    const line = text.slice(0, match.index).split('\n').length
    found.push({ family, line })
  }
  return found
}

/** Count families across sources, keeping the first file/line for reporting. */
export function countFamilies(sources) {
  const counts = new Map()
  for (const { file, source } of sources) {
    for (const { family, line } of familiesIn(source)) {
      const entry = counts.get(family) ?? { count: 0, file, line }
      entry.count += 1
      counts.set(family, entry)
    }
  }
  return counts
}

/** Families at or above the reporting threshold, excluding single utilities. */
export function repeatedFamilies(counts, threshold = MIN_OCCURRENCES) {
  return [...counts.entries()]
    .filter(([family, entry]) => entry.count >= threshold && family.includes(' '))
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
}

/** True when two baseline paths resolve to the same file, case-insensitively on win32. */
export function sameTarget(left, right) {
  const normalise = (file) => {
    const resolved = path.resolve(file)
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved
  }
  return normalise(left) === normalise(right)
}

/** The repeated families whose count exceeds the accepted baseline. */
export function grownFamilies(repeated, accepted) {
  return repeated.filter(([family, entry]) => entry.count > (accepted[family] ?? 0))
}

function loadBaseline(file) {
  if (!existsSync(file)) return { families: {} }
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return parsed?.families && typeof parsed.families === 'object'
      ? parsed
      : { families: {} }
  } catch {
    return { families: {} }
  }
}

function loadConfig() {
  const file = path.join(process.cwd(), 'anti-slop.config.json')
  if (!existsSync(file)) return {}
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    return parsed?.classFamilies && typeof parsed.classFamilies === 'object'
      ? parsed.classFamilies
      : {}
  } catch {
    return {}
  }
}

function main() {
  const cfg = loadConfig()
  const configured = typeof cfg.src === 'string' && cfg.src.trim() ? cfg.src : DEFAULT_SRC
  const { args } = gateArgs({
    argv: process.argv.slice(2),
    usage:
      'Usage: node scripts/checks/check-class-families.mjs [--src dir] [--baseline file]\n' +
      '       [--update-baseline] [--dry-run] [--force] [--summary]\n' +
      'Counts opacity-normalised className families; fails a new or grown family.\n' +
      '--dry-run reports what --update-baseline would write and writes nothing.',
    spec: {
      '--src': 'string',
      '--baseline': 'string',
      '--update-baseline': 'flag',
      '--dry-run': 'flag',
      '--summary': 'flag'
    },
    defaults: { src: configured, baseline: DEFAULT_BASELINE }
  })

  if (args.dryRun && !args.updateBaseline) {
    console.error(
      '[x] --dry-run only applies to --update-baseline: it reports what a snapshot would write.'
    )
    process.exit(2)
  }

  const srcAbs = path.resolve(args.src)
  if (!existsSync(srcAbs)) {
    arm('inert', `no sources under ${args.src}`, 0)
    console.log(`[ok] class families: no sources under ${args.src}; gate is INERT.`)
    process.exit(0)
  }

  const sources = walk(srcAbs, srcAbs, { extensions: EXTENSIONS })
    .map((entry) => ({
      file: path.relative(process.cwd(), entry.full).replace(/\\/g, '/'),
      source: readFileSync(entry.full, 'utf8')
    }))
    .filter(({ file }) => !/(^|\/)ui\//.test(file))
  if (!args.updateBaseline && !args.list) {
    arm('armed', 'className families outside the UI primitives', sources.length)
  }

  const counts = countFamilies(sources)
  const repeated = repeatedFamilies(counts)
  const baseline = loadBaseline(args.baseline)
  const failures = grownFamilies(repeated, baseline.families)

  if (args.updateBaseline) {
    if (!sameTarget(args.baseline, DEFAULT_BASELINE) && !args.force) {
      console.error(
        `[x] refusing to write a standalone baseline to ${path.resolve(args.baseline)}\n` +
          `    This gate compares against ${path.resolve(DEFAULT_BASELINE)}.\n` +
          '    Run without --baseline to update the repo baseline, or pass --force\n' +
          '    for a deliberate standalone snapshot.'
      )
      process.exit(1)
    }
    if (args.dryRun) {
      const accepted = Object.keys(baseline.families).length
      const improved = Object.keys(baseline.families).filter((family) => !repeated.some(
        ([name]) => name === family
      )).length
      console.log(`[plan] class families: ${accepted} -> ${repeated.length} family(ies)`)
      console.log(`[plan] ${improved} would improve, ${failures.length} would grow or appear.`)
      if (failures.length > 0 && !args.force) {
        console.error('[plan] this run would be refused: the baseline must not absorb new debt.')
        process.exit(1)
      }
      console.log('[plan] dry run: nothing written. Re-run without --dry-run to write it.')
      process.exit(0)
    }
    if (failures.length > 0 && !args.force) {
      console.error(
        `[x] refusing to update the baseline: ${failures.length} family(ies) would grow.\n` +
          '    The baseline records accepted debt; it must not absorb new debt.\n' +
          '    Fix the new families first, or re-run with --force to accept them.'
      )
      for (const [family, entry] of failures.slice(0, 20)) {
        console.error(`  ${entry.count}x (accepted ${baseline.families[family] ?? 0})  ${family}`)
      }
      process.exit(1)
    }
    if (failures.length > 0) {
      console.error(`[warn] Baseline grows by ${failures.length} family(ies) (--force accepted).`)
    }
    const families = Object.fromEntries(repeated.map(([family, entry]) => [family, entry.count]))
    writeFileSync(args.baseline, `${JSON.stringify({ families }, null, 2)}\n`)
    console.log(
      `[ok] class families: ${repeated.length} family(ies) recorded in ${args.baseline}.`
    )
    process.exit(0)
  }

  if (args.summary) {
    console.log(`Checked ${sources.length} files; ${repeated.length} repeated family(ies).`)
    for (const [family, entry] of repeated.slice(0, 20)) {
      console.log(`  ${entry.count}x  ${family}  (${entry.file}:${entry.line})`)
    }
  }

  if (failures.length === 0) {
    console.log(`[ok] class families: ${repeated.length} repeated family(ies), 0 new.`)
    process.exit(0)
  }

  console.error(`[x] class families: ${failures.length} new or grown family(ies):\n`)
  for (const [family, entry] of failures.slice(0, 20)) {
    const accepted = baseline.families[family] ?? 0
    console.error(
      `  ${entry.count}x (accepted ${accepted})  ${family}\n    first: ${entry.file}:${entry.line}`
    )
  }
  console.error(
    '\n  Fix: reuse the existing component or class recipe; do not re-spell the same surface\n' +
      '  with another opacity suffix. Re-baseline only after a cleanup.\n' +
      `  node scripts/checks/check-class-families.mjs --update-baseline\n` +
      '  Review it first with --dry-run, which writes nothing.'
  )
  process.exit(1)
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isMain) main()
