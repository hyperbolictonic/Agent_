import { resolveModel } from '../../shared/agent-config'
import type {
  EstimateScheduleInput,
  ScheduleEstimate,
  ScheduleRun,
  ScheduleRunUsage
} from '../../shared/schedule-types'
import type { Bot, ModelOption, ModelRef } from '../../shared/types'
import type { BotRegistry } from '../bots/registry'
import type { OpenCodePort } from '../opencode/port'
import type { SettingsService } from '../settings'
import { nextRunAfter } from './cron'
import type { ScheduleLog } from './log'
import type { ScheduleStore } from './registry'

/** The estimate window: the next 30 days, close enough to a calendar month. */
const MONTH_MS = 30 * 24 * 60 * 60 * 1000

/** A backstop so a broken expression cannot walk forever. */
const MAX_OCCURRENCES = 100_000

/** How many recent runs per schedule are read before averaging. */
const HISTORY_LIMIT = 20

/** How many runs in total the history estimate averages. */
const HISTORY_RUNS = 20

/** Assumed fixed context a scheduled turn reads before the prompt itself. */
const BASE_INPUT_TOKENS = 12_000

/** Assumed reply length for one scheduled turn. */
const OUTPUT_TOKENS = 500

/** A gap under five minutes keeps the prompt inside the provider's cache window. */
const CACHE_GAP_MS = 5 * 60 * 1000

/** Roughly four characters per token, for the prompt's own tokens. */
const CHARS_PER_TOKEN = 4

/** A run that reported both spend and tokens, ready to average. */
type SpentRun = ScheduleRun & { usage: ScheduleRunUsage & { cost: number } }

/** When to use: count how often a cron expression fires in the next 30 days. */
export function countRunsInMonth(cron: string, now: number): number {
  const end = now + MONTH_MS
  let cursor = now
  let count = 0
  for (let index = 0; index < MAX_OCCURRENCES; index += 1) {
    const next = nextRunAfter(cron, cursor)
    if (next === null || next >= end) break
    count += 1
    cursor = next
  }
  return count
}

/** When to use: price one run from its token counts and USD-per-million prices. */
export function modelCost(
  inputTokens: number,
  cachedTokens: number,
  outputTokens: number,
  pricing: NonNullable<ModelOption['pricing']>
): number {
  const fresh = Math.max(0, inputTokens - cachedTokens)
  return (
    (fresh * pricing.input + cachedTokens * pricing.cacheRead + outputTokens * pricing.output) /
    1_000_000
  )
}

/** The mean of a non-empty list. */
function average(values: number[]): number {
  return values.reduce((total, value) => total + value, 0) / values.length
}

/** The answer when no bot matches: cadence still known, nothing else. */
function missingEstimate(runsPerMonth: number): ScheduleEstimate {
  return {
    runsPerMonth,
    costPerRun: null,
    monthlyCost: null,
    inputTokensPerRun: 0,
    outputTokensPerRun: 0,
    cachedTokensPerRun: 0,
    model: null,
    source: 'none',
    assumptions: { outputTokens: 0, baseInputTokens: 0, cache: false }
  }
}

/** A tool run makes no model call, so only its cadence is projected. */
function toolEstimate(runsPerMonth: number): ScheduleEstimate {
  return {
    runsPerMonth,
    costPerRun: 0,
    monthlyCost: 0,
    inputTokensPerRun: 0,
    outputTokensPerRun: 0,
    cachedTokensPerRun: 0,
    model: null,
    source: 'none',
    assumptions: { outputTokens: 0, baseInputTokens: 0, cache: false }
  }
}

/** Whether the cron's next two runs fall inside a provider's cache window. */
function cachesNextRun(cron: string, now: number): boolean {
  const first = nextRunAfter(cron, now)
  if (first === null) return false
  const second = nextRunAfter(cron, first)
  return second !== null && second - first < CACHE_GAP_MS
}

/**
 * When to use: project what a schedule will cost per run and per month before
 * it is saved, from the same bot's run history when there is one and from the
 * resolved model's prices otherwise. A message report target is left out.
 */
export class ScheduleEstimator {
  constructor(
    private readonly bots: BotRegistry,
    private readonly settings: SettingsService,
    private readonly port: OpenCodePort,
    private readonly store: ScheduleStore,
    private readonly log: ScheduleLog,
    private readonly now: () => number = () => Date.now()
  ) {}

  /** Estimate a schedule that has not been saved, without starting a run. */
  async estimate(input: EstimateScheduleInput): Promise<ScheduleEstimate> {
    const now = this.now()
    const runsPerMonth = countRunsInMonth(input.cron, now)
    if (input.runKind === 'tool') return toolEstimate(runsPerMonth)
    const bot = input.botID ? await this.bots.get(input.botID) : undefined
    if (!bot) return missingEstimate(runsPerMonth)
    const history = await this.fromHistory(bot.id, runsPerMonth)
    if (history) return history
    return this.fromModel(bot, input, runsPerMonth, now)
  }

  /** Average the bot's latest priced runs across all of its schedules. */
  private async fromHistory(botID: string, runsPerMonth: number): Promise<ScheduleEstimate | null> {
    const schedules = (await this.store.list()).filter((schedule) => schedule.botID === botID)
    const runs = schedules
      .flatMap((schedule) => this.log.runs(schedule.id, HISTORY_LIMIT))
      .filter((run): run is SpentRun => run.usage !== null && run.usage.cost !== null)
      .sort((left, right) => right.startedAt - left.startedAt)
      .slice(0, HISTORY_RUNS)
    if (runs.length === 0) return null
    const costPerRun = average(runs.map((run) => run.usage.cost))
    const inputTokens = Math.round(average(runs.map((run) => run.usage.inputTokens)))
    const outputTokens = Math.round(average(runs.map((run) => run.usage.outputTokens)))
    const cachedTokens = Math.round(average(runs.map((run) => run.usage.cachedTokens)))
    return {
      runsPerMonth,
      costPerRun,
      monthlyCost: costPerRun * runsPerMonth,
      inputTokensPerRun: inputTokens,
      outputTokensPerRun: outputTokens,
      cachedTokensPerRun: cachedTokens,
      model: null,
      source: 'history',
      assumptions: { outputTokens, baseInputTokens: inputTokens, cache: false }
    }
  }

  /** The model the agent's most recent turn used, when no default is set. */
  private async lastUsedModel(bot: Bot): Promise<ModelRef | undefined> {
    try {
      const sessions = (await this.port.sessions(bot.workspace, bot.id))
        .sort((left, right) => right.updatedAt - left.updatedAt)
        .slice(0, 5)
      for (const session of sessions) {
        const turns = await this.port.messages(session.id).catch(() => [])
        for (let index = turns.length - 1; index >= 0; index -= 1) {
          const model = turns[index].model
          if (model) return model
        }
      }
    } catch {
      // A disconnected server is not a reason to fail the estimate.
    }
    return undefined
  }

  /** Price the fixed token assumptions with the model the run would use. */
  private async fromModel(
    bot: Bot,
    input: EstimateScheduleInput,
    runsPerMonth: number,
    now: number
  ): Promise<ScheduleEstimate> {
    const settings = await this.settings.read()
    const ref =
      resolveModel(
        bot.profile,
        { freeModel: settings.defaultFreeModel, paidModel: settings.defaultPaidModel },
        settings.defaultSpendMode
      ) ??
      bot.model ??
      (await this.lastUsedModel(bot))
    const options = await this.port.models(bot.workspace)
    const option = ref
      ? options.find((item) => item.providerID === ref.providerID && item.id === ref.id)
      : undefined
    const promptTokens = Math.ceil(input.prompt.trim().length / CHARS_PER_TOKEN)
    const inputTokens = BASE_INPUT_TOKENS + promptTokens
    const cache = cachesNextRun(input.cron, now)
    const cachedTokens = cache ? inputTokens : 0
    const costPerRun = option?.pricing
      ? modelCost(inputTokens, cachedTokens, OUTPUT_TOKENS, option.pricing)
      : null
    return {
      runsPerMonth,
      costPerRun,
      monthlyCost: costPerRun === null ? null : costPerRun * runsPerMonth,
      inputTokensPerRun: inputTokens,
      outputTokensPerRun: OUTPUT_TOKENS,
      cachedTokensPerRun: cachedTokens,
      model: option ? { providerID: option.providerID, id: option.id, name: option.name } : null,
      source: option?.pricing ? 'model' : 'none',
      assumptions: { outputTokens: OUTPUT_TOKENS, baseInputTokens: BASE_INPUT_TOKENS, cache }
    }
  }
}
