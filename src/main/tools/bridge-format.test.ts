import { describe, expect, it } from 'vitest'
import type {
  ToolCheck,
  ToolDetail,
  ToolManifest,
  ToolMatch,
  ToolRunResult,
  ToolUsage
} from '../../shared/tool-types'
import { checkPayload, describePayload, fail, runPayload, searchPayload } from './bridge-format'
import { toSummary } from './manifest'

/** The marker the formatter appends once to cut text. */
const MARKER = '\n…[truncated]'

/** A fixed timestamp: 2026-12-05T12:00:00Z. */
const NOW = Date.UTC(2026, 11, 5, 12)

/** A manifest with only the fields the payloads read. */
function manifest(patch: Partial<ToolManifest> = {}): ToolManifest {
  return {
    id: 'image-resize',
    name: 'Resize an image',
    description: 'Resize one image to exact pixel dimensions.',
    category: 'image/transform',
    tags: ['resize', 'image', 'thumbnail', 'png'],
    runtime: 'node',
    entry: 'run.mjs',
    inputs: {
      type: 'object',
      required: ['path'],
      properties: { path: { type: 'string' } }
    },
    output: 'text',
    version: 3,
    hash: 'sha256:deadbeef',
    scope: 'global',
    createdBy: { botID: 'bot-1', sessionID: 'ses_1' },
    dependencies: [],
    secrets: [],
    createdAt: NOW,
    updatedAt: NOW,
    archivedAt: null,
    ...patch
  }
}

/** Lifetime counters for one tool. */
function usage(patch: Partial<ToolUsage> = {}): ToolUsage {
  return {
    calls: 4,
    successes: 3,
    failures: 1,
    lastUsedAt: NOW,
    avgDurationMs: 12.4,
    ...patch
  }
}

/** One ranked hit over a summary carrying usage. */
function match(patch: Partial<ToolManifest> = {}, score = 0.876): ToolMatch {
  return {
    summary: { ...toSummary(manifest(patch)), usage: usage() },
    score,
    reasons: ['tag:resize']
  }
}

/** A run result with the given streams. */
function runResult(stdout: string, stderr = ''): ToolRunResult {
  return {
    toolID: 'image-resize',
    version: 3,
    hash: 'sha256:deadbeef',
    ok: true,
    exitCode: 0,
    timedOut: false,
    durationMs: 120,
    stdout,
    stderr,
    truncated: false,
    startedAt: NOW
  }
}

describe('searchPayload', () => {
  it('collapses the summary to one line and caps it at 140 characters', () => {
    const payload = searchPayload([match({ description: `${'a'.repeat(200)}\n  second line` })], 5)
    const row = payload.tools[0]
    expect(row.summary).toHaveLength(140)
    expect(row.summary.endsWith('…')).toBe(true)
    expect(row.summary).not.toContain('\n')
  })

  it('keeps three tags, rounds the score and reports the UTC day last used', () => {
    const payload = searchPayload([match()], 5)
    expect(payload.tools[0]).toMatchObject({
      id: 'image-resize',
      name: 'Resize an image',
      category: 'image/transform',
      tags: ['resize', 'image', 'thumbnail'],
      version: 3,
      lastUsed: '2026-12-05',
      score: 0.88
    })
  })

  it('reports a never-used tool as null', () => {
    const never: ToolMatch = { ...match(), summary: { ...match().summary, usage: null } }
    expect(searchPayload([never], 5).tools[0].lastUsed).toBeNull()
  })

  it('marks the list truncated when it reaches the limit', () => {
    const matches = [match(), match()]
    expect(searchPayload(matches, 2).truncated).toBe(true)
    expect(searchPayload(matches, 5).truncated).toBe(false)
  })

  it('caps the rows at the limit and counts them', () => {
    const payload = searchPayload([match(), match({ id: 'image-resize-two' })], 1)
    expect(payload.count).toBe(1)
    expect(payload.tools).toHaveLength(1)
  })
})

describe('describePayload', () => {
  const detail: ToolDetail = { manifest: manifest(), code: "console.log('ok')\n" }

  it('returns the contract without code, hash, paths or author', () => {
    const payload = describePayload(detail, usage(), false)

    expect(Object.keys(payload.tool)).toEqual([
      'id',
      'name',
      'description',
      'category',
      'tags',
      'runtime',
      'inputs',
      'output',
      'dependencies',
      'secrets',
      'version'
    ])
    expect('code' in payload).toBe(false)
    expect(payload.usage?.avgDurationMs).toBe(12)
    expect(JSON.stringify(payload)).not.toContain('deadbeef')
    expect(JSON.stringify(payload)).not.toContain('createdBy')
  })

  it('adds code only when asked, leaving a short entry whole', () => {
    const payload = describePayload(detail, null, true)
    expect(payload.code).toBe(detail.code)
    expect(payload.codeBytes).toBeUndefined()
    expect(payload.usage).toBeNull()
  })

  it('caps code at 8000 characters and reports its byte count', () => {
    const code = 'x'.repeat(9_000)
    const payload = describePayload({ manifest: manifest(), code }, usage(), true)

    expect(payload.code).toBe(`${'x'.repeat(8_000)}${MARKER}`)
    expect(payload.codeBytes).toBe(9_000)
  })

  it('counts multi-byte code in bytes, not characters', () => {
    const code = 'é'.repeat(9_000)
    const payload = describePayload({ manifest: manifest(), code }, usage(), true)
    expect(payload.codeBytes).toBe(18_000)
  })
})

describe('runPayload', () => {
  it('keeps short streams whole and reports their sizes', () => {
    const payload = runPayload(runResult('done\n', 'warning\n'))
    expect(payload).toEqual({
      ok: true,
      exit: 0,
      ms: 120,
      timedOut: false,
      stdout: 'done\n',
      stderr: 'warning\n',
      truncated: false,
      stdoutBytes: 5,
      stderrBytes: 8
    })
  })

  it('reports a timeout separately from a non-zero exit', () => {
    const payload = runPayload({
      ...runResult(''),
      ok: false,
      exitCode: null,
      timedOut: true
    })

    expect(payload).toMatchObject({ ok: false, exit: null, timedOut: true })
    expect(payload.truncated).toBe(false)
  })

  it('caps stdout at 8 KiB and stderr at 2 KiB, marking each stream once', () => {
    const payload = runPayload(runResult('a'.repeat(10_000), 'b'.repeat(3_000)))

    expect(payload.stdout).toBe(`${'a'.repeat(8 * 1024)}${MARKER}`)
    expect(payload.stderr).toBe(`${'b'.repeat(2 * 1024)}${MARKER}`)
    expect(payload.stdoutBytes).toBe(10_000)
    expect(payload.stderrBytes).toBe(3_000)
    expect(payload.truncated).toBe(true)
  })

  it('cuts on a UTF-8 boundary instead of splitting a character', () => {
    const payload = runPayload(runResult('—'.repeat(3_000)))

    expect(payload.stdout.endsWith(MARKER)).toBe(true)
    expect(payload.stdout).not.toContain('\uFFFD')
    expect(Buffer.byteLength(payload.stdout.slice(0, -MARKER.length), 'utf8')).toBeLessThanOrEqual(
      8 * 1024
    )
  })

  it('marks the payload truncated when the runner already cut a stream', () => {
    const payload = runPayload({ ...runResult('ok'), truncated: true })
    expect(payload.truncated).toBe(true)
    expect(payload.stdout).toBe('ok')
  })
})

describe('checkPayload', () => {
  it('keeps the best match and at most three candidates', () => {
    const matches = Array.from({ length: 5 }, (_, index) =>
      match({ id: `tool-${index}`, name: `Tool ${index}` }, 0.9 - index * 0.1)
    )
    const check: ToolCheck = {
      verdict: 'reuse',
      score: 0.9,
      matches,
      suggestedCategory: { id: 'image/transform', label: 'Image transform' },
      suggestedTags: ['resize', 'image']
    }

    const payload = checkPayload(check)

    expect(payload.verdict).toBe('reuse')
    expect(payload.score).toBe(0.9)
    expect(payload.matches).toHaveLength(3)
    expect(payload.best).toEqual(payload.matches[0])
    expect(payload.matches[0]).toEqual({
      id: 'tool-0',
      name: 'Tool 0',
      summary: 'Resize one image to exact pixel dimensions.',
      category: 'image/transform',
      tags: ['resize', 'image', 'thumbnail'],
      version: 3
    })
    expect(payload.suggestedCategory).toEqual({ id: 'image/transform', label: 'Image transform' })
    expect(payload.suggestedTags).toEqual(['resize', 'image'])
  })

  it('returns a null best match when nothing is close', () => {
    const payload = checkPayload({
      verdict: 'new',
      score: 0.123,
      matches: [],
      suggestedCategory: null,
      suggestedTags: []
    })

    expect(payload).toMatchObject({ best: null, matches: [], score: 0.12 })
  })
})

describe('fail', () => {
  it('prefixes the message with a recoverable code', () => {
    for (const code of ['not_found', 'ambiguous', 'invalid_input', 'timeout', 'failed'] as const) {
      expect(fail(code, 'no such tool').message).toBe(`${code}: no such tool`)
    }
  })
})
