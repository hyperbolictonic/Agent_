import { describe, expect, it } from 'vitest'
import type { CreateScheduleInput, ScheduleRecord } from '../../shared/schedule-types'
import { ScheduleLog } from './log'
import type { SchedulePatch, ScheduleStore } from './registry'
import type { ScheduleRunResult, ScheduleRunnerPort } from './runner'
import type { ScheduleToolRunnerPort, ToolRunOutcome } from './tool-runner'
import { SchedulerService } from './service'

/** An in-memory schedule store with the same contract as the JSON registry. */
class MemoryStore implements ScheduleStore {
  records: ScheduleRecord[] = []

  async list(): Promise<ScheduleRecord[]> {
    return this.records.map((record) => ({ ...record }))
  }

  async get(id: string): Promise<ScheduleRecord | null> {
    const record = this.records.find((item) => item.id === id)
    return record ? { ...record } : null
  }

  async create(input: CreateScheduleInput): Promise<ScheduleRecord> {
    const now = 1_000
    const record: ScheduleRecord = {
      id: `id-${this.records.length + 1}`,
      name: input.name,
      botID: input.botID ?? '',
      runKind: input.runKind ?? 'agent',
      toolID: input.toolID ?? null,
      toolVersion: input.toolVersion ?? null,
      toolInput: input.toolInput ?? null,
      projectID: input.projectID ?? null,
      reportSessionID: input.reportSessionID ?? null,
      reportMode: input.reportMode ?? (input.reportSessionID ? 'notify' : 'none'),
      lastReportStatus: null,
      lastReportError: null,
      notifications: [],
      sessionRotationDays: input.sessionRotationDays ?? 0,
      sessionStartedAt: null,
      retiredSessionIDs: [],
      sessionRetention: input.sessionRetention ?? 3,
      prompt: input.prompt ?? '',
      cron: input.cron,
      enabled: input.enabled ?? true,
      createdAt: now,
      createdBy: input.createdBy ?? null,
      updatedAt: now,
      lastRunAt: null,
      lastStatus: null,
      lastError: null,
      lastSessionID: null
    }
    this.records.push(record)
    return { ...record }
  }

  async update(id: string, patch: SchedulePatch): Promise<ScheduleRecord> {
    const record = this.records.find((item) => item.id === id)
    if (!record) throw new Error('Schedule not found')
    Object.assign(record, patch)
    return { ...record }
  }

  async remove(id: string): Promise<void> {
    this.records = this.records.filter((record) => record.id !== id)
  }
}

/** A runner whose runs stay pending until the test releases them. */
class GatedRunner implements ScheduleRunnerPort {
  runs = 0
  private releases: (() => void)[] = []

  async run(): Promise<ScheduleRunResult> {
    this.runs += 1
    await new Promise<void>((resolve) => this.releases.push(resolve))
    return {
      sessionID: `session-${this.runs}`,
      fresh: true,
      sessionStartedAt: NOW,
      startedAt: NOW
    }
  }

  releaseAll(): void {
    for (const release of this.releases) release()
    this.releases = []
  }
}

const NOW = new Date(2026, 11, 4, 10, 30, 0).getTime()

/** A successful tool outcome, so a ticker test can assert the row it writes. */
function toolOutcome(patch: Partial<ToolRunOutcome> = {}): ToolRunOutcome {
  return {
    status: 'succeeded',
    summary: 'resized one image',
    output: 'resized one image',
    exitCode: 0,
    toolID: 'image-resize',
    toolVersion: 1,
    toolHash: 'sha256:abc',
    error: null,
    ...patch
  }
}

function seed(store: MemoryStore, patch: Partial<ScheduleRecord> = {}): ScheduleRecord {
  const record: ScheduleRecord = {
    id: 'due',
    name: 'Hourly review',
    botID: 'bot-1',
    runKind: 'agent',
    toolID: null,
    toolVersion: null,
    toolInput: null,
    projectID: null,
    reportSessionID: null,
    reportMode: 'none',
    lastReportStatus: null,
    lastReportError: null,
    notifications: [],
    sessionRotationDays: null,
    sessionStartedAt: null,
    retiredSessionIDs: [],
    sessionRetention: 3,
    prompt: 'Review the workspace.',
    cron: '0 * * * *',
    enabled: true,
    createdAt: NOW - 2 * 60 * 60 * 1000,
    createdBy: null,
    updatedAt: NOW - 2 * 60 * 60 * 1000,
    lastRunAt: null,
    lastStatus: null,
    lastError: null,
    lastSessionID: null,
    ...patch
  }
  store.records.push(record)
  return record
}

describe('scheduler service', () => {
  it('trims and validates new schedules, refusing an invalid cron', async () => {
    const store = new MemoryStore()
    const service = new SchedulerService(store, new GatedRunner(), () => NOW)

    await expect(
      service.create({
        name: '  Morning  ',
        botID: 'bot-1',
        prompt: '  Say hello  ',
        cron: '0 9 * * *'
      })
    ).resolves.toMatchObject({ name: 'Morning', prompt: 'Say hello' })

    await expect(
      service.create({ name: 'Bad', botID: 'bot-1', prompt: 'x', cron: 'nope' })
    ).rejects.toThrow(/five-field/)
  })

  it('runs a missed schedule once and records the session and start time', async () => {
    const store = new MemoryStore()
    seed(store)
    const runner = new GatedRunner()
    const service = new SchedulerService(store, runner, () => NOW)

    const pending = service.ticker.tick()
    await new Promise((resolve) => setTimeout(resolve, 0))
    runner.releaseAll()
    await pending

    expect(runner.runs).toBe(1)
    expect(store.records[0]).toMatchObject({
      lastStatus: 'started',
      lastRunAt: NOW,
      lastSessionID: 'session-1',
      lastError: null
    })
  })

  it('skips a due schedule while its run is still starting', async () => {
    const store = new MemoryStore()
    seed(store)
    const runner = new GatedRunner()
    const service = new SchedulerService(store, runner, () => NOW)

    const manual = service.runNow('due')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await service.ticker.tick()
    expect(runner.runs).toBe(1)

    runner.releaseAll()
    await manual
    expect(store.records[0].lastStatus).toBe('started')
  })

  it('records a failure without throwing out of the tick', async () => {
    const store = new MemoryStore()
    seed(store)
    const runner: ScheduleRunnerPort = {
      run: async () => {
        throw new Error('agent is gone')
      }
    }
    const service = new SchedulerService(store, runner, () => NOW)

    await expect(service.ticker.tick()).resolves.toBeUndefined()
    expect(store.records[0]).toMatchObject({
      lastStatus: 'failed',
      lastError: 'agent is gone',
      lastSessionID: null
    })
  })

  it('prunes retired sessions beyond the retention limit', async () => {
    const store = new MemoryStore()
    seed(store, { sessionRetention: 1 })
    const pruned: string[] = []
    let runs = 0
    const runner: ScheduleRunnerPort = {
      run: async () => {
        runs += 1
        return {
          sessionID: `s${runs}`,
          fresh: true,
          sessionStartedAt: NOW,
          startedAt: NOW
        }
      },
      prune: async (ids) => {
        pruned.push(...ids)
      }
    }
    const service = new SchedulerService(store, runner, () => NOW)

    await service.runNow('due')
    await service.runNow('due')
    await service.runNow('due')
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(pruned).toEqual(['s1'])
    expect((await store.get('due'))?.retiredSessionIDs).toEqual(['s2'])
  })

  it('stores a notify report against the target session', async () => {
    const store = new MemoryStore()
    seed(store, { reportSessionID: 'target-1', reportMode: 'notify' })
    const runner: ScheduleRunnerPort = {
      run: async () => ({
        sessionID: 's1',
        fresh: true,
        sessionStartedAt: NOW,
        startedAt: NOW
      }),
      report: (schedule, result, record) => {
        void record({
          id: 'note-1',
          runAt: NOW,
          outcome: 'succeeded',
          summary: 'Done.',
          targetSessionID: schedule.reportSessionID ?? '',
          sessionID: result.sessionID,
          readAt: null
        })
      }
    }
    const service = new SchedulerService(store, runner, () => NOW)

    await service.runNow('due')
    await new Promise((resolve) => setTimeout(resolve, 0))

    const record = await store.get('due')
    expect(record?.notifications).toHaveLength(1)
    expect(record?.notifications[0]).toMatchObject({
      id: 'note-1',
      targetSessionID: 'target-1',
      sessionID: 's1',
      readAt: null
    })
  })

  it('leaves paused schedules alone and previews the next run', async () => {
    const store = new MemoryStore()
    seed(store, { enabled: false })
    const runner = new GatedRunner()
    const service = new SchedulerService(store, runner, () => NOW)

    await service.ticker.tick()
    expect(runner.runs).toBe(0)

    const [schedule] = await service.list()
    expect(schedule.nextRunAt).toBeGreaterThan(NOW)
  })

  it('detaches schedules from a deleted project and keeps them standalone', async () => {
    const store = new MemoryStore()
    seed(store, { projectID: 'project-1' })
    seed(store, { id: 'other', projectID: 'project-2' })
    const service = new SchedulerService(store, new GatedRunner(), () => NOW)

    await service.removeProject('project-1')

    expect((await store.get('due'))?.projectID).toBeNull()
    expect((await store.get('other'))?.projectID).toBe('project-2')
  })

  it('creates a tool schedule without an agent and requires one to switch back', async () => {
    const store = new MemoryStore()
    const service = new SchedulerService(store, new GatedRunner(), () => NOW)

    const created = await service.create({
      name: 'Nightly',
      runKind: 'tool',
      toolID: 'image-resize',
      toolVersion: 2,
      cron: '0 3 * * *'
    })

    expect(created).toMatchObject({ botID: '', runKind: 'tool', toolID: 'image-resize' })

    await expect(
      service.update({ id: created.id, runKind: 'agent', prompt: 'Review nightly.' })
    ).rejects.toThrow('An agent schedule needs an agent')

    const agent = await service.update({
      id: created.id,
      runKind: 'agent',
      botID: 'bot-2',
      prompt: 'Review nightly.'
    })

    expect(agent).toMatchObject({
      runKind: 'agent',
      botID: 'bot-2',
      toolID: null,
      toolVersion: null,
      prompt: 'Review nightly.'
    })
  })

  it('refuses an agent schedule without an agent', async () => {
    const store = new MemoryStore()
    const service = new SchedulerService(store, new GatedRunner(), () => NOW)

    await expect(
      service.create({ name: 'Agent', prompt: 'Review.', cron: '0 9 * * *' })
    ).rejects.toThrow('An agent schedule needs an agent')
  })

  it('validates tool mode on create and stores an empty prompt', async () => {
    const store = new MemoryStore()
    const service = new SchedulerService(store, new GatedRunner(), () => NOW)

    await expect(
      service.create({
        name: 'Nightly',
        botID: 'bot-1',
        runKind: 'tool',
        toolID: 'image-resize',
        cron: '0 3 * * *'
      })
    ).rejects.toThrow(/pinned tool version/)

    await expect(
      service.create({
        name: 'Nightly',
        botID: 'bot-1',
        runKind: 'tool',
        toolVersion: 1,
        cron: '0 3 * * *'
      })
    ).rejects.toThrow(/needs a tool/)

    await expect(
      service.create({ name: 'Nightly', botID: 'bot-1', cron: '0 3 * * *' })
    ).rejects.toThrow(/Prompt is required/)

    await expect(
      service.create({
        name: 'Nightly',
        botID: 'bot-1',
        runKind: 'tool',
        toolID: 'image-resize',
        toolVersion: 2,
        toolInput: { width: 64 },
        cron: '0 3 * * *'
      })
    ).resolves.toMatchObject({
      runKind: 'tool',
      toolID: 'image-resize',
      toolVersion: 2,
      toolInput: { width: 64 },
      prompt: ''
    })
  })

  it('retires the session when the run mode or tool changes', async () => {
    const store = new MemoryStore()
    seed(store, { lastSessionID: 'agent-session', sessionStartedAt: NOW })
    const service = new SchedulerService(store, new GatedRunner(), () => NOW)

    const tool = await service.update({
      id: 'due',
      runKind: 'tool',
      toolID: 'image-resize',
      toolVersion: 1
    })

    expect(tool).toMatchObject({
      runKind: 'tool',
      botID: '',
      toolID: 'image-resize',
      toolVersion: 1,
      prompt: '',
      lastSessionID: null,
      retiredSessionIDs: ['agent-session']
    })

    await expect(service.update({ id: 'due', runKind: 'agent' })).rejects.toThrow(/needs an agent/)

    const agent = await service.update({
      id: 'due',
      runKind: 'agent',
      botID: 'bot-2',
      prompt: 'Review nightly.'
    })

    expect(agent).toMatchObject({
      runKind: 'agent',
      botID: 'bot-2',
      prompt: 'Review nightly.',
      toolID: null,
      toolVersion: null,
      lastSessionID: null
    })
  })

  it('retires the session when a tool schedule points at a different tool', async () => {
    const store = new MemoryStore()
    seed(store, {
      runKind: 'tool',
      toolID: 'image-resize',
      toolVersion: 1,
      prompt: '',
      lastSessionID: 'old-session',
      sessionStartedAt: NOW
    })
    const service = new SchedulerService(store, new GatedRunner(), () => NOW)

    const updated = await service.update({ id: 'due', toolID: 'image-crop', toolVersion: 1 })

    expect(updated).toMatchObject({
      toolID: 'image-crop',
      lastSessionID: null,
      retiredSessionIDs: ['old-session']
    })
  })

  it('lists enabled tool schedules that reference a tool', async () => {
    const store = new MemoryStore()
    seed(store, {
      id: 'on',
      name: 'Nightly',
      runKind: 'tool',
      toolID: 'image-resize',
      toolVersion: 1
    })
    seed(store, {
      id: 'off',
      name: 'Paused',
      runKind: 'tool',
      toolID: 'image-resize',
      toolVersion: 1,
      enabled: false
    })
    seed(store, { id: 'agent', name: 'Agent' })
    const service = new SchedulerService(store, new GatedRunner(), () => NOW)

    await expect(service.usingTool('image-resize')).resolves.toEqual([
      { id: 'on', name: 'Nightly' }
    ])
  })

  it('runs a tool schedule and writes a run row without a session', async () => {
    const store = new MemoryStore()
    seed(store, {
      runKind: 'tool',
      toolID: 'image-resize',
      toolVersion: 1,
      prompt: '',
      lastSessionID: null
    })
    const log = new ScheduleLog(':memory:')
    const seen: ScheduleRecord[] = []
    const toolRunner: ScheduleToolRunnerPort = {
      run: async (record) => {
        seen.push(record)
        return toolOutcome()
      },
      report: () => undefined
    }
    const service = new SchedulerService(
      store,
      new GatedRunner(),
      () => NOW,
      log,
      undefined,
      toolRunner
    )

    await service.runNow('due')

    expect(seen).toHaveLength(1)
    expect(await store.get('due')).toMatchObject({
      lastStatus: 'succeeded',
      lastRunAt: NOW,
      lastError: null,
      lastSessionID: null
    })
    expect(log.runs('due')[0]).toMatchObject({
      kind: 'tool',
      status: 'succeeded',
      summary: 'resized one image',
      sessionID: null,
      toolID: 'image-resize',
      toolVersion: 1,
      exitCode: 0,
      output: 'resized one image'
    })
  })

  it('records a thrown tool run as a failed run', async () => {
    const store = new MemoryStore()
    seed(store, { runKind: 'tool', toolID: 'image-resize', toolVersion: 1, prompt: '' })
    const log = new ScheduleLog(':memory:')
    const toolRunner: ScheduleToolRunnerPort = {
      run: async () => {
        throw new Error('spawn failed')
      },
      report: () => undefined
    }
    const service = new SchedulerService(
      store,
      new GatedRunner(),
      () => NOW,
      log,
      undefined,
      toolRunner
    )

    await service.runNow('due')

    expect(await store.get('due')).toMatchObject({
      lastStatus: 'failed',
      lastError: 'spawn failed'
    })
    expect(log.runs('due')[0]).toMatchObject({
      kind: 'tool',
      status: 'failed',
      summary: 'spawn failed',
      error: 'spawn failed'
    })
  })
})
