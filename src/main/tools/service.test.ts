import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { CreateToolInput } from '../../shared/tool-types'
import { ToolCatalog } from './catalog'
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
function decisions(file: string) {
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
