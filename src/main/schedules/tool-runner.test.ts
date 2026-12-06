import { describe, expect, it } from 'vitest'
import type { ScheduleNotification, ScheduleRecord } from '../../shared/schedule-types'
import type { RunToolInput, ToolDetail, ToolManifest, ToolRunResult } from '../../shared/tool-types'
import type { ProjectRegistry } from '../projects/registry'
import type { ToolboxRunPort } from './tool-runner'
import { ScheduleToolRunner } from './tool-runner'

const NOW = 1_700_000_000_000

function record(patch: Partial<ScheduleRecord> = {}): ScheduleRecord {
  return {
    id: 'schedule',
    name: 'Nightly resize',
    botID: 'bot-1',
    runKind: 'tool',
    toolID: 'image-resize',
    toolVersion: 2,
    toolInput: { width: 64 },
    projectID: null,
    reportSessionID: null,
    reportMode: 'none',
    lastReportStatus: null,
    lastReportError: null,
    notifications: [],
    sessionRotationDays: 0,
    sessionStartedAt: null,
    retiredSessionIDs: [],
    sessionRetention: 3,
    prompt: '',
    cron: '0 3 * * *',
    enabled: true,
    createdAt: NOW,
    createdBy: null,
    updatedAt: NOW,
    lastRunAt: null,
    lastStatus: null,
    lastError: null,
    lastSessionID: null,
    ...patch
  }
}

function detail(patch: Partial<ToolManifest> = {}): ToolDetail {
  const manifest: ToolManifest = {
    id: 'image-resize',
    name: 'Resize an image',
    description: 'Resize one image.',
    category: 'image/transform',
    tags: ['resize'],
    runtime: 'node',
    entry: 'run.mjs',
    inputs: { type: 'object', required: [], properties: {} },
    output: 'text',
    version: 2,
    hash: 'sha256:abc',
    scope: 'global',
    dependencies: [],
    secrets: [],
    createdAt: NOW,
    updatedAt: NOW,
    archivedAt: null,
    ...patch
  }
  return { manifest, code: '' }
}

function result(patch: Partial<ToolRunResult> = {}): ToolRunResult {
  return {
    toolID: 'image-resize',
    version: 2,
    hash: 'sha256:abc',
    ok: true,
    exitCode: 0,
    timedOut: false,
    durationMs: 12,
    stdout: 'resized one image\n',
    stderr: '',
    truncated: false,
    startedAt: NOW,
    ...patch
  }
}

/** A toolbox port that records the requests it receives. */
function fakeToolbox(
  found: ToolDetail | null,
  outcome: ToolRunResult = result()
): { port: ToolboxRunPort; calls: RunToolInput[] } {
  const calls: RunToolInput[] = []
  const port: ToolboxRunPort = {
    get: async () => found,
    run: async (input) => {
      calls.push(input)
      return outcome
    }
  }
  return { port, calls }
}

/** A project registry holding one folder, enough for the cwd hand-off. */
function fakeProjects(folders: Record<string, string> = {}): ProjectRegistry {
  return {
    get: async (id: string) => (folders[id] ? { id, name: id, folder: folders[id] } : undefined)
  } as unknown as ProjectRegistry
}

describe('ScheduleToolRunner.run', () => {
  it('runs the pinned tool in the project folder and summarises its output', async () => {
    const { port, calls } = fakeToolbox(detail())
    const runner = new ScheduleToolRunner(
      port,
      fakeProjects({ 'project-1': 'C:/work/project' }),
      async () => undefined
    )

    const outcome = await runner.run(record({ projectID: 'project-1' }))

    expect(outcome).toEqual({
      status: 'succeeded',
      summary: 'resized one image',
      output: 'resized one image',
      exitCode: 0,
      toolID: 'image-resize',
      toolVersion: 2,
      toolHash: 'sha256:abc',
      error: null
    })
    expect(calls).toEqual([{ id: 'image-resize', input: { width: 64 }, cwd: 'C:/work/project' }])
  })

  it('reports a non-zero exit with its code and first stderr line', async () => {
    const { port } = fakeToolbox(
      detail(),
      result({ ok: false, exitCode: 2, stdout: '', stderr: 'boom\nstack trace' })
    )
    const runner = new ScheduleToolRunner(port, fakeProjects(), async () => undefined)

    const outcome = await runner.run(record())

    expect(outcome.status).toBe('failed')
    expect(outcome.exitCode).toBe(2)
    expect(outcome.error).toBe('Tool "Resize an image" exited with code 2: boom')
    expect(outcome.summary).toBe('boom')
    expect(outcome.output).toBe('boom\nstack trace')
  })

  it('gives a timeout its own error text', async () => {
    const { port } = fakeToolbox(detail(), result({ ok: false, exitCode: null, timedOut: true }))
    const runner = new ScheduleToolRunner(port, fakeProjects(), async () => undefined)

    const outcome = await runner.run(record())

    expect(outcome.status).toBe('failed')
    expect(outcome.error).toBe('Tool "Resize an image" timed out before it finished.')
  })

  it('refuses a tool that no longer exists', async () => {
    const { port, calls } = fakeToolbox(null)
    const runner = new ScheduleToolRunner(port, fakeProjects(), async () => undefined)

    const outcome = await runner.run(record({ toolID: 'ghost', toolVersion: 1 }))

    expect(outcome).toMatchObject({
      status: 'failed',
      error: 'Tool "ghost" no longer exists.'
    })
    expect(calls).toHaveLength(0)
  })

  it('refuses an archived tool', async () => {
    const { port, calls } = fakeToolbox(detail({ archivedAt: NOW }))
    const runner = new ScheduleToolRunner(port, fakeProjects(), async () => undefined)

    const outcome = await runner.run(record())

    expect(outcome).toMatchObject({
      status: 'failed',
      error: 'Tool "Resize an image" is archived.'
    })
    expect(calls).toHaveLength(0)
  })

  it('skips a stale pin without running the new version', async () => {
    const { port, calls } = fakeToolbox(detail({ version: 3 }))
    const runner = new ScheduleToolRunner(port, fakeProjects(), async () => undefined)

    const outcome = await runner.run(record({ toolVersion: 2 }))

    expect(outcome.status).toBe('skipped')
    expect(outcome.error).toContain('is now v3, but this schedule is pinned to v2')
    expect(calls).toHaveLength(0)
  })

  it('refuses a schedule with no tool selected', async () => {
    const { port, calls } = fakeToolbox(detail())
    const runner = new ScheduleToolRunner(port, fakeProjects(), async () => undefined)

    const outcome = await runner.run(record({ toolID: null }))

    expect(outcome).toMatchObject({
      status: 'failed',
      error: 'This schedule has no tool selected.'
    })
    expect(calls).toHaveLength(0)
  })
})

describe('ScheduleToolRunner.report', () => {
  it('records a notification with no session', async () => {
    const notes: ScheduleNotification[] = []
    const statuses: string[] = []
    const runner = new ScheduleToolRunner(
      fakeToolbox(detail()).port,
      fakeProjects(),
      async () => undefined
    )
    const outcome = await runner.run(record())

    runner.report(
      record({ reportMode: 'notify', reportSessionID: 'target-1' }),
      outcome,
      async (note) => {
        notes.push(note)
      },
      async (status) => {
        statuses.push(status)
      }
    )
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatchObject({
      outcome: 'succeeded',
      summary: 'resized one image',
      targetSessionID: 'target-1',
      sessionID: null
    })
    expect(statuses).toEqual(['sent'])
  })

  it('reports a skipped pin as a failed notification', async () => {
    const notes: ScheduleNotification[] = []
    const runner = new ScheduleToolRunner(
      fakeToolbox(detail({ version: 3 })).port,
      fakeProjects(),
      async () => undefined
    )
    const outcome = await runner.run(record({ toolVersion: 2 }))

    runner.report(
      record({ reportMode: 'notify', reportSessionID: 'target-1' }),
      outcome,
      async (note) => {
        notes.push(note)
      },
      async () => undefined
    )
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(notes[0].outcome).toBe('failed')
  })

  it('posts the wrapped report to the target session in message mode', async () => {
    const sent: Array<{ sessionID: string; text: string }> = []
    const statuses: string[] = []
    const runner = new ScheduleToolRunner(
      fakeToolbox(detail()).port,
      fakeProjects(),
      async (id, text) => {
        sent.push({ sessionID: id, text })
      }
    )
    const outcome = await runner.run(record())

    runner.report(
      record({ reportMode: 'message', reportSessionID: 'target-1' }),
      outcome,
      async () => undefined,
      async (status) => {
        statuses.push(status)
      }
    )
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(sent).toHaveLength(1)
    expect(sent[0].sessionID).toBe('target-1')
    expect(sent[0].text).toContain('**Scheduled · Nightly resize** finished')
    expect(sent[0].text).toContain('resized one image')
    expect(statuses).toEqual(['sent'])
  })

  it('does nothing with no report mode or target', async () => {
    let calls = 0
    const runner = new ScheduleToolRunner(fakeToolbox(detail()).port, fakeProjects(), async () => {
      calls += 1
    })
    const outcome = await runner.run(record())

    runner.report(
      record({ reportMode: 'none', reportSessionID: 'target' }),
      outcome,
      async () => {
        calls += 1
      },
      async () => undefined
    )
    runner.report(
      record({ reportMode: 'message', reportSessionID: null }),
      outcome,
      async () => {
        calls += 1
      },
      async () => undefined
    )
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(calls).toBe(0)
  })
})
