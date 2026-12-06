import { describe, expect, it } from 'vitest'
import type { ScheduleRecord, ScheduleRun, ScheduleRunUsage } from '../../shared/schedule-types'
import type { Settings } from '../../shared/settings'
import type { Bot, ChatTurn, ModelOption, SessionSummary } from '../../shared/types'
import type { BotRegistry } from '../bots/registry'
import type { OpenCodePort } from '../opencode/port'
import type { SettingsService } from '../settings'
import { ScheduleEstimator, countRunsInMonth, modelCost } from './estimate'
import type { ScheduleLog } from './log'
import type { ScheduleStore } from './registry'

/** One fixed moment, off the hour so window edges stay unambiguous. */
const NOW = new Date(2026, 11, 4, 10, 7, 0).getTime()

const PRICING = { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 }

const MODEL: ModelOption = {
  providerID: 'openai',
  id: 'gpt-x',
  name: 'GPT X',
  type: 'chat',
  pricing: PRICING
}

function bot(id: string): Bot {
  return {
    id,
    name: id,
    color: '#f97316',
    createdAt: 0,
    workspace: `C:/workspace/${id}`,
    profile: { roleID: 'generalist', skillIDs: [] }
  }
}

function schedule(id: string, botID: string): ScheduleRecord {
  return {
    id,
    name: id,
    botID,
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
    prompt: 'prompt',
    cron: '0 9 * * *',
    enabled: true,
    createdAt: 0,
    createdBy: null,
    updatedAt: 0,
    lastRunAt: null,
    lastStatus: null,
    lastError: null,
    lastSessionID: null
  }
}

function run(
  id: string,
  scheduleID: string,
  startedAt: number,
  usage: ScheduleRunUsage | null
): ScheduleRun {
  return {
    id,
    scheduleID,
    sessionID: null,
    startedAt,
    finishedAt: startedAt + 1,
    status: 'succeeded',
    summary: '',
    kind: 'agent',
    toolID: null,
    toolVersion: null,
    toolHash: null,
    exitCode: null,
    output: null,
    usage,
    reportMode: 'none',
    reportTargetID: null,
    reportStatus: null,
    reportError: null,
    error: null
  }
}

function fakeBots(found: Bot | undefined): BotRegistry {
  return { get: async () => found } as unknown as BotRegistry
}

function fakeSettings(defaults: Partial<Settings> = {}): SettingsService {
  const settings = {
    version: 1,
    modules: {},
    showOpenCodeAgents: true,
    disabledAvatarPacks: [],
    defaultAvatarBackground: null,
    defaultSpendMode: 'free',
    terminalPalette: 'pastel',
    keepRunningInTray: false,
    defaultFreeModel: { providerID: 'openai', id: 'gpt-x' },
    ...defaults
  } as Settings
  return { read: async () => settings } as unknown as SettingsService
}

function fakePort(
  models: ModelOption[],
  sessions: SessionSummary[] = [],
  turns: ChatTurn[] = []
): OpenCodePort {
  return {
    models: async () => models,
    sessions: async () => sessions,
    messages: async () => turns
  } as unknown as OpenCodePort
}

function fakeStore(records: ScheduleRecord[]): ScheduleStore {
  return { list: async () => records } as unknown as ScheduleStore
}

function fakeLog(bySchedule: Record<string, ScheduleRun[]>): ScheduleLog {
  return {
    runs: (scheduleID: string) => bySchedule[scheduleID] ?? []
  } as unknown as ScheduleLog
}

describe('countRunsInMonth', () => {
  it('counts hourly, daily, and quarter-hourly runs over 30 days', () => {
    expect(countRunsInMonth('0 * * * *', NOW)).toBe(720)
    expect(countRunsInMonth('0 9 * * *', NOW)).toBe(30)
    expect(countRunsInMonth('*/15 * * * *', NOW)).toBe(2880)
  })
})

describe('modelCost', () => {
  it('prices fresh input, cached input, and output per million tokens', () => {
    expect(modelCost(1_000_000, 0, 1_000_000, PRICING)).toBeCloseTo(18, 10)
    expect(modelCost(1_000_000, 500_000, 1_000_000, PRICING)).toBeCloseTo(16.65, 10)
    expect(modelCost(1000, 1000, 500, PRICING)).toBeCloseTo(0.0078, 10)
  })
})

describe('ScheduleEstimator', () => {
  it('falls back to model pricing when the bot has no run history', async () => {
    const estimator = new ScheduleEstimator(
      fakeBots(bot('bot-1')),
      fakeSettings(),
      fakePort([MODEL]),
      fakeStore([]),
      fakeLog({}),
      () => NOW
    )

    const estimate = await estimator.estimate({
      botID: 'bot-1',
      prompt: 'a'.repeat(40),
      cron: '0 9 * * *'
    })

    expect(estimate.source).toBe('model')
    expect(estimate.runsPerMonth).toBe(30)
    expect(estimate.inputTokensPerRun).toBe(12_010)
    expect(estimate.outputTokensPerRun).toBe(500)
    expect(estimate.cachedTokensPerRun).toBe(0)
    expect(estimate.costPerRun).toBeCloseTo(0.04353, 10)
    expect(estimate.monthlyCost).toBeCloseTo(1.3059, 10)
    expect(estimate.model).toEqual({ providerID: 'openai', id: 'gpt-x', name: 'GPT X' })
    expect(estimate.assumptions).toEqual({
      outputTokens: 500,
      baseInputTokens: 12_000,
      cache: false
    })
  })

  it('falls back to the bot model when no global default is set', async () => {
    const estimator = new ScheduleEstimator(
      fakeBots({ ...bot('bot-1'), model: { providerID: 'openai', id: 'gpt-x' } }),
      fakeSettings({ defaultFreeModel: undefined }),
      fakePort([MODEL]),
      fakeStore([]),
      fakeLog({}),
      () => NOW
    )

    const estimate = await estimator.estimate({
      botID: 'bot-1',
      prompt: 'prompt',
      cron: '0 9 * * *'
    })

    expect(estimate.source).toBe('model')
    expect(estimate.model).toEqual({ providerID: 'openai', id: 'gpt-x', name: 'GPT X' })
  })

  it('uses the latest used model when no default is configured', async () => {
    const estimator = new ScheduleEstimator(
      fakeBots(bot('bot-1')),
      fakeSettings({ defaultFreeModel: undefined }),
      fakePort(
        [MODEL],
        [
          {
            id: 'session-1',
            botID: 'bot-1',
            title: 'Earlier',
            createdAt: 0,
            updatedAt: 10
          }
        ],
        [
          {
            id: 'turn-1',
            role: 'assistant',
            createdAt: 10,
            parts: [],
            model: { providerID: 'openai', id: 'gpt-x' }
          }
        ]
      ),
      fakeStore([]),
      fakeLog({}),
      () => NOW
    )

    const estimate = await estimator.estimate({
      botID: 'bot-1',
      prompt: 'prompt',
      cron: '0 9 * * *'
    })

    expect(estimate.source).toBe('model')
    expect(estimate.model?.id).toBe('gpt-x')
  })

  it('treats the whole prompt as cached when runs land inside the cache window', async () => {
    const estimator = new ScheduleEstimator(
      fakeBots(bot('bot-1')),
      fakeSettings(),
      fakePort([MODEL]),
      fakeStore([]),
      fakeLog({}),
      () => NOW
    )

    const estimate = await estimator.estimate({
      botID: 'bot-1',
      prompt: 'a'.repeat(40),
      cron: '*/2 * * * *'
    })

    expect(estimate.cachedTokensPerRun).toBe(12_010)
    expect(estimate.assumptions.cache).toBe(true)
    expect(estimate.costPerRun).toBeCloseTo(0.011103, 10)
  })

  it('averages the bot history before consulting model pricing', async () => {
    const schedules = [schedule('s1', 'bot-1'), schedule('s2', 'bot-1'), schedule('s3', 'bot-2')]
    const estimator = new ScheduleEstimator(
      fakeBots(bot('bot-1')),
      fakeSettings(),
      fakePort([MODEL]),
      fakeStore(schedules),
      fakeLog({
        s1: [
          run('a', 's1', NOW - 2_000, {
            cost: 0.02,
            inputTokens: 2_000,
            outputTokens: 100,
            cachedTokens: 1_500
          }),
          run('b', 's1', NOW - 3_000, {
            cost: null,
            inputTokens: 9_000,
            outputTokens: 900,
            cachedTokens: 9_000
          })
        ],
        s2: [
          run('c', 's2', NOW - 1_000, {
            cost: 0.01,
            inputTokens: 1_000,
            outputTokens: 300,
            cachedTokens: 500
          })
        ],
        s3: [
          run('d', 's3', NOW, {
            cost: 99,
            inputTokens: 99_000,
            outputTokens: 99_000,
            cachedTokens: 99_000
          })
        ]
      }),
      () => NOW
    )

    const estimate = await estimator.estimate({
      botID: 'bot-1',
      prompt: 'ignored when history exists',
      cron: '0 9 * * *'
    })

    expect(estimate.source).toBe('history')
    expect(estimate.model).toBeNull()
    expect(estimate.costPerRun).toBeCloseTo(0.015, 10)
    expect(estimate.monthlyCost).toBeCloseTo(0.45, 10)
    expect(estimate.inputTokensPerRun).toBe(1_500)
    expect(estimate.outputTokensPerRun).toBe(200)
    expect(estimate.cachedTokensPerRun).toBe(1_000)
    expect(estimate.assumptions).toEqual({
      outputTokens: 200,
      baseInputTokens: 1_500,
      cache: false
    })
  })

  it('keeps a zero history cost as a free-model estimate', async () => {
    const estimator = new ScheduleEstimator(
      fakeBots(bot('bot-1')),
      fakeSettings(),
      fakePort([MODEL]),
      fakeStore([schedule('s1', 'bot-1')]),
      fakeLog({
        s1: [
          run('a', 's1', NOW, {
            cost: 0,
            inputTokens: 1_000,
            outputTokens: 100,
            cachedTokens: 0
          })
        ]
      }),
      () => NOW
    )

    const estimate = await estimator.estimate({
      botID: 'bot-1',
      prompt: 'prompt',
      cron: '0 9 * * *'
    })

    expect(estimate.source).toBe('history')
    expect(estimate.costPerRun).toBe(0)
    expect(estimate.monthlyCost).toBe(0)
  })

  it('prices a tool schedule at zero without resolving a model', async () => {
    const estimator = new ScheduleEstimator(
      fakeBots(bot('bot-1')),
      fakeSettings(),
      fakePort([MODEL]),
      fakeStore([]),
      fakeLog({}),
      () => NOW
    )

    const estimate = await estimator.estimate({
      prompt: '',
      cron: '0 9 * * *',
      runKind: 'tool'
    })

    expect(estimate).toEqual({
      runsPerMonth: 30,
      costPerRun: 0,
      monthlyCost: 0,
      inputTokensPerRun: 0,
      outputTokensPerRun: 0,
      cachedTokensPerRun: 0,
      model: null,
      source: 'none',
      assumptions: { outputTokens: 0, baseInputTokens: 0, cache: false }
    })
  })

  it('returns a cadence-only estimate when no agent is chosen', async () => {
    const estimator = new ScheduleEstimator(
      fakeBots(bot('bot-1')),
      fakeSettings(),
      fakePort([MODEL]),
      fakeStore([]),
      fakeLog({}),
      () => NOW
    )

    const estimate = await estimator.estimate({ prompt: 'prompt', cron: '0 9 * * *' })

    expect(estimate.source).toBe('none')
    expect(estimate.costPerRun).toBeNull()
    expect(estimate.monthlyCost).toBeNull()
  })

  it('returns a cadence-only estimate when the bot is gone', async () => {
    const estimator = new ScheduleEstimator(
      fakeBots(undefined),
      fakeSettings(),
      fakePort([MODEL]),
      fakeStore([]),
      fakeLog({}),
      () => NOW
    )

    const estimate = await estimator.estimate({
      botID: 'ghost',
      prompt: 'prompt',
      cron: '0 9 * * *'
    })

    expect(estimate).toEqual({
      runsPerMonth: 30,
      costPerRun: null,
      monthlyCost: null,
      inputTokensPerRun: 0,
      outputTokensPerRun: 0,
      cachedTokensPerRun: 0,
      model: null,
      source: 'none',
      assumptions: { outputTokens: 0, baseInputTokens: 0, cache: false }
    })
  })
})
