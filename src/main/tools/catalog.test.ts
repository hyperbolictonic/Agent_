import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { ToolManifest, ToolRunResult } from '../../shared/tool-types'
import { ToolCatalog } from './catalog'

const NOW = 1_700_000_000_000

const folders: string[] = []

afterEach(async () => {
  await Promise.all(
    folders.splice(0).map((folder) => rm(folder, { recursive: true, force: true }).catch(() => {}))
  )
})

/** Build a complete manifest from the shared defaults plus the test's patches. */
function manifest(id: string, patch: Partial<ToolManifest> = {}): ToolManifest {
  return {
    id,
    name: 'Untitled tool',
    description: 'A tool used by the catalog tests.',
    category: 'data/format',
    tags: ['json'],
    runtime: 'node',
    entry: 'run.mjs',
    inputs: { type: 'object', required: [], properties: {} },
    output: 'text',
    version: 1,
    hash: 'sha256:0',
    scope: 'global',
    dependencies: [],
    secrets: [],
    createdAt: NOW,
    updatedAt: NOW,
    archivedAt: null,
    ...patch
  }
}

/** A finished run with just enough fields for the counters. */
function run(toolID: string, ok: boolean, startedAt: number, durationMs: number): ToolRunResult {
  return {
    toolID,
    version: 1,
    hash: 'sha256:0',
    ok,
    exitCode: ok ? 0 : 1,
    timedOut: false,
    durationMs,
    stdout: '',
    stderr: '',
    truncated: false,
    startedAt
  }
}

describe('ToolCatalog', () => {
  it('upserts and prunes tools without losing their usage', () => {
    const catalog = new ToolCatalog(':memory:')
    catalog.sync([manifest('alpha'), manifest('beta')])
    catalog.recordRun(run('beta', true, NOW, 10))

    catalog.sync([manifest('alpha'), manifest('beta', { version: 2 })])

    expect(catalog.usage('beta')).toMatchObject({ calls: 1, successes: 1 })

    catalog.sync([manifest('alpha')])

    expect(catalog.usage('beta')).toMatchObject({ calls: 1, successes: 1 })
  })

  it('counts runs, successes, failures and the average duration', () => {
    const catalog = new ToolCatalog(':memory:')
    catalog.sync([manifest('alpha')])

    catalog.recordRun(run('alpha', true, NOW, 10))
    catalog.recordRun(run('alpha', false, NOW + 500, 30))

    expect(catalog.usage('alpha')).toEqual({
      calls: 2,
      successes: 1,
      failures: 1,
      lastUsedAt: NOW + 500,
      avgDurationMs: 20
    })
    expect(catalog.usage('missing')).toBeNull()
  })

  it('stores decisions with the requester-supplied timestamp', () => {
    const catalog = new ToolCatalog(':memory:', () => NOW)
    catalog.recordDecision({
      task: 'resize image',
      verdict: 'reuse',
      candidateID: 'image-resize',
      score: 0.75,
      reason: 'Separate pipeline'
    })
    catalog.recordDecision({ task: 'send email', verdict: 'new' })

    const decisions = catalog.decisions()

    expect(decisions).toHaveLength(2)
    expect(decisions[0]).toMatchObject({
      task: 'resize image',
      verdict: 'reuse',
      candidateID: 'image-resize',
      score: 0.75,
      reason: 'Separate pipeline',
      createdAt: NOW
    })
    expect(decisions[1]).toMatchObject({
      task: 'send email',
      verdict: 'new',
      candidateID: null,
      score: null,
      reason: null
    })
  })

  it('reads counters back from a reopened database file', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'tool-catalog-'))
    folders.push(folder)
    const file = join(folder, 'tools.db')

    const first = new ToolCatalog(file)
    first.sync([manifest('alpha')])
    first.recordRun(run('alpha', true, NOW, 12))
    first.close()

    const second = new ToolCatalog(file)
    expect(second.usage('alpha')).toMatchObject({ calls: 1, successes: 1, avgDurationMs: 12 })
    second.close()
  })
})
