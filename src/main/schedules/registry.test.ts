import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ScheduleRegistry } from './registry'

/** A schedules file written by a version that knew nothing about run kinds. */
function legacyFile(record: Record<string, unknown> = {}): string {
  const folder = mkdtempSync(join(tmpdir(), 'schedule-registry-'))
  const file = join(folder, 'schedules.json')
  writeFileSync(
    file,
    JSON.stringify({
      version: 1,
      schedules: [
        {
          id: 'old',
          name: 'Old schedule',
          botID: 'bot-1',
          prompt: 'Review the workspace.',
          cron: '0 9 * * *',
          createdAt: 1,
          updatedAt: 1,
          ...record
        }
      ]
    })
  )
  return file
}

describe('ScheduleRegistry', () => {
  it('defaults an old record to agent mode with no tool', async () => {
    const registry = new ScheduleRegistry(legacyFile())

    const [record] = await registry.list()

    expect(record).toMatchObject({
      runKind: 'agent',
      toolID: null,
      toolVersion: null,
      toolInput: null,
      createdBy: null
    })
  })

  it('stores who asked and keeps it across a round-trip', async () => {
    const registry = new ScheduleRegistry(legacyFile({ id: 'unused' }))

    const created = await registry.create({
      name: 'Agent job',
      botID: 'bot-1',
      prompt: 'Review the workspace.',
      cron: '0 9 * * *',
      createdBy: { sessionID: 'session-1' }
    })

    expect(created.createdBy).toEqual({ sessionID: 'session-1' })
    expect((await registry.get(created.id))?.createdBy).toEqual({ sessionID: 'session-1' })
  })

  it('stores a tool schedule without a prompt', async () => {
    const registry = new ScheduleRegistry(legacyFile({ id: 'unused' }))

    const record = await registry.create({
      name: 'Resize nightly',
      runKind: 'tool',
      toolID: 'image-resize',
      toolVersion: 2,
      toolInput: { width: 64 },
      cron: '0 3 * * *'
    })

    expect(record).toMatchObject({
      botID: '',
      runKind: 'tool',
      toolID: 'image-resize',
      toolVersion: 2,
      toolInput: { width: 64 },
      prompt: ''
    })
  })
})
