import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { CreateToolInput } from '../../shared/tool-types'
import { ToolCatalog, type ToolDecisionRecord } from './catalog'
import { ToolboxService } from './service'

const NOW = 1_700_000_000_000

const folders: string[] = []

afterEach(async () => {
  await Promise.all(
    folders.splice(0).map((folder) => rm(folder, { recursive: true, force: true }).catch(() => {}))
  )
})

/** A service over one temp folder, with its own database file. */
async function tempBox(): Promise<{ service: ToolboxService; file: string }> {
  const folder = await mkdtemp(join(tmpdir(), 'toolbox-service-'))
  folders.push(folder)
  const file = join(folder, 'tools.db')
  return { service: new ToolboxService(join(folder, 'tools'), file, () => NOW), file }
}

/** A create request with just enough fields for the service. */
function newTool(id: string, patch: Partial<CreateToolInput> = {}): CreateToolInput {
  return {
    id,
    name: 'Resize an image',
    description: 'Resize one image to exact pixel dimensions.',
    category: 'image/transform',
    tags: ['resize', 'image'],
    runtime: 'node',
    entry: 'run.mjs',
    code: "console.log('ok')\n",
    ...patch
  }
}

/** Read the audit trail through a second connection to the same file. */
function decisions(file: string): ToolDecisionRecord[] {
  const catalog = new ToolCatalog(file)
  try {
    return catalog.decisions()
  } finally {
    catalog.close()
  }
}

describe('ToolboxService', () => {
  it('refuses a duplicate create without an override reason', async () => {
    const { service } = await tempBox()
    await service.create(newTool('image-resize'))

    await expect(service.create(newTool('image-resize-two'))).rejects.toThrow(
      /similar to "image-resize" \(score 1\.00\)/
    )
  })

  it('creates anyway with an override reason and records the decision', async () => {
    const { service, file } = await tempBox()
    await service.create(newTool('image-resize'))

    await service.create(
      newTool('image-resize-thumbnail', {
        override: { reason: 'Separate thumbnail pipeline', candidateID: 'image-resize' }
      })
    )

    const last = decisions(file).at(-1)
    expect(last).toMatchObject({
      verdict: 'reuse',
      candidateID: 'image-resize',
      reason: 'Separate thumbnail pipeline'
    })
  })

  it('records a new-verdict decision when nothing is close', async () => {
    const { service, file } = await tempBox()

    await service.create(
      newTool('send-email', {
        name: 'Send an email digest',
        description: 'Send mail through SMTP.',
        category: 'web/fetch',
        tags: ['email', 'smtp']
      })
    )

    const last = decisions(file).at(-1)
    expect(last).toMatchObject({
      verdict: 'new',
      candidateID: null,
      score: 0,
      reason: null
    })
  })

  it('counts a successful run in the listed usage', async () => {
    const { service } = await tempBox()
    await service.create(newTool('image-resize'))

    const result = await service.run({ id: 'image-resize', timeoutMs: 5_000 })
    const [summary] = await service.list()

    expect(result.ok).toBe(true)
    expect(summary.usage).toMatchObject({
      calls: 1,
      successes: 1,
      failures: 0,
      lastUsedAt: expect.any(Number)
    })
  })

  it('counts a failed run as a failure', async () => {
    const { service } = await tempBox()
    await service.create(newTool('image-resize', { code: 'process.exit(3)\n' }))

    const result = await service.run({ id: 'image-resize', timeoutMs: 5_000 })
    const [summary] = await service.list()

    expect(result.ok).toBe(false)
    expect(summary.usage).toMatchObject({ calls: 1, successes: 0, failures: 1 })
  })

  it('does not count a run refused because the tool is archived', async () => {
    const { service } = await tempBox()
    await service.create(newTool('image-resize'))
    await service.archive('image-resize')

    await expect(service.run({ id: 'image-resize' })).rejects.toThrow(/archived/)

    const [archived] = await service.list({ includeArchived: true })
    expect(archived.archivedAt).not.toBeNull()
    expect(archived.usage).toBeNull()
  })

  it('stores a new proposal as pending without creating a tool', async () => {
    const { service } = await tempBox()

    const summary = await service.propose({
      kind: 'new',
      id: 'send-email',
      name: 'Send an email digest',
      description: 'Send mail through SMTP.',
      category: 'web/fetch',
      tags: ['email'],
      runtime: 'node',
      entry: 'run.mjs',
      code: "console.log('sent')\n",
      reason: 'No tool covers email'
    })

    expect(summary).toMatchObject({
      kind: 'new',
      toolID: 'send-email',
      baseVersion: null,
      status: 'pending',
      verdict: 'new',
      decidedAt: null
    })
    expect(summary.codeBytes).toBe(Buffer.byteLength("console.log('sent')\n", 'utf8'))
    expect(await service.list()).toEqual([])
    expect((await service.proposals()).map((row) => row.id)).toEqual([summary.id])
    expect(await service.proposal(summary.id)).toMatchObject({
      reason: 'No tool covers email',
      code: "console.log('sent')\n"
    })
  })

  it('refuses a new proposal whose id already exists', async () => {
    const { service } = await tempBox()
    await service.create(newTool('image-resize'))

    await expect(
      service.propose({
        kind: 'new',
        id: 'image-resize',
        name: 'Resize an image',
        description: 'Another resize implementation.',
        category: 'image/transform',
        runtime: 'node',
        entry: 'run.mjs',
        code: "console.log('ok')\n"
      })
    ).rejects.toThrow(/exists; propose a version instead/)
  })

  it('captures the base version and merges omitted fields', async () => {
    const { service } = await tempBox()
    await service.create(newTool('image-resize'))

    const summary = await service.propose({
      kind: 'version',
      id: 'image-resize',
      description: 'Resize and crop an image.'
    })
    const full = await service.proposal(summary.id)

    expect(full).toMatchObject({
      kind: 'version',
      baseVersion: 1,
      name: 'Resize an image',
      description: 'Resize and crop an image.',
      category: 'image/transform',
      runtime: 'node',
      entry: 'run.mjs',
      code: "console.log('ok')\n"
    })
  })

  it('approves a new proposal by creating the tool and recording the decision', async () => {
    const { service, file } = await tempBox()
    const summary = await service.propose({
      kind: 'new',
      id: 'send-email',
      name: 'Send an email digest',
      description: 'Send mail through SMTP.',
      category: 'web/fetch',
      tags: ['email'],
      runtime: 'node',
      entry: 'run.mjs',
      code: "console.log('sent')\n"
    })

    const manifest = await service.decideProposal({ id: summary.id, decision: 'approve' })

    expect(manifest).toMatchObject({ id: 'send-email', version: 1, tags: ['email'] })
    expect(await service.get('send-email')).not.toBeNull()
    expect(await service.proposal(summary.id)).toMatchObject({
      status: 'approved',
      decidedAt: NOW
    })
    expect(await service.proposals()).toEqual([])
    expect(decisions(file).at(-1)).toMatchObject({ verdict: 'new', candidateID: null })
  })

  it('approves a version proposal by bumping the tool', async () => {
    const { service } = await tempBox()
    await service.create(newTool('image-resize'))
    const summary = await service.propose({
      kind: 'version',
      id: 'image-resize',
      description: 'Resize and crop an image.'
    })

    const manifest = await service.decideProposal({ id: summary.id, decision: 'approve' })

    expect(manifest).toMatchObject({
      id: 'image-resize',
      version: 2,
      description: 'Resize and crop an image.'
    })
    expect((await service.get('image-resize'))?.manifest.version).toBe(2)
  })

  it('rejects a proposal without touching the tool', async () => {
    const { service } = await tempBox()
    await service.create(newTool('image-resize'))
    const summary = await service.propose({
      kind: 'version',
      id: 'image-resize',
      description: 'Resize and crop an image.'
    })

    expect(await service.decideProposal({ id: summary.id, decision: 'reject' })).toBeNull()
    expect((await service.get('image-resize'))?.manifest.version).toBe(1)
    expect(await service.proposal(summary.id)).toMatchObject({
      status: 'rejected',
      decidedAt: NOW
    })
    await expect(service.decideProposal({ id: summary.id, decision: 'approve' })).rejects.toThrow(
      /already decided/
    )
  })

  it('approves onto the current version when the tool changed after proposing', async () => {
    const { service } = await tempBox()
    await service.create(newTool('image-resize'))
    const summary = await service.propose({
      kind: 'version',
      id: 'image-resize',
      description: 'Resize and crop an image.'
    })
    await service.update({ id: 'image-resize', name: 'Resize an image quickly' })

    const manifest = await service.decideProposal({ id: summary.id, decision: 'approve' })

    // Last write wins: the proposal was based on v1, the tool is now v2, and
    // approval records the proposed fields as v3 rather than refusing.
    expect(manifest).toMatchObject({
      version: 3,
      name: 'Resize an image',
      description: 'Resize and crop an image.'
    })
  })

  it('leaves a proposal pending when the approving write fails', async () => {
    const { service } = await tempBox()
    const summary = await service.propose({
      kind: 'new',
      id: 'send-email',
      name: 'Send an email digest',
      description: 'Send mail through SMTP.',
      category: 'web/fetch',
      tags: ['email'],
      runtime: 'node',
      entry: 'run.mjs',
      code: "console.log('sent')\n"
    })
    await service.create(
      newTool('send-email', {
        name: 'Send an email digest',
        description: 'Send mail through SMTP.',
        category: 'web/fetch',
        tags: ['email']
      })
    )

    await expect(service.decideProposal({ id: summary.id, decision: 'approve' })).rejects.toThrow(
      /already exists/
    )
    expect(await service.proposal(summary.id)).toMatchObject({ status: 'pending' })
  })

  it('enriches discovery results with usage and taxonomy suggestions', async () => {
    const { service } = await tempBox()
    await service.create(newTool('image-resize'))
    await service.run({ id: 'image-resize', timeoutMs: 5_000 })

    const matches = await service.search({ query: 'resize image' })
    const check = await service.check({ name: 'resize image' })

    expect(matches[0].summary.usage).toMatchObject({ calls: 1 })
    expect(check.verdict).toBe('reuse')
    expect(check.matches[0].summary.usage).toMatchObject({ calls: 1 })
    expect(check.suggestedCategory?.id).toBe('image/transform')
  })
})
