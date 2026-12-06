/** How the last run ended, or that it is still under way. */
export type ScheduleStatus = 'started' | 'succeeded' | 'failed' | 'interrupted' | 'skipped'

/** How one recorded run ended; running covers a run that has not settled. */
export type ScheduleRunStatus =
  'running' | 'succeeded' | 'failed' | 'interrupted' | 'timeout' | 'skipped'

/** Whether a run sends an agent prompt or executes a toolbox tool. */
export type ScheduleRunKind = 'agent' | 'tool'

/** How a finished run reaches the chosen report session. */
export type ReportMode = 'notify' | 'message' | 'none'

/** What one run spent, summed from the turns it produced. */
export interface ScheduleRunUsage {
  /** Total USD charge, or null when no turn reported one. */
  cost: number | null
  inputTokens: number
  outputTokens: number
  /** Cache read plus cache write tokens. */
  cachedTokens: number
}

/** One database-backed run, independent of the session transcript. */
export interface ScheduleRun {
  id: string
  scheduleID: string
  /** The schedule session that ran, when one was created. */
  sessionID: string | null
  startedAt: number
  /** When the run settled, or null while it is still running. */
  finishedAt: number | null
  status: ScheduleRunStatus
  /** A short reply summary, bounded to one line. */
  summary: string
  /** Whether this run prompted an agent or ran a tool. */
  kind: ScheduleRunKind
  /** The toolbox tool a tool run executed, or null for an agent run. */
  toolID: string | null
  /** The pinned version a tool run used, or null when unpinned. */
  toolVersion: number | null
  /** The entry hash a tool run executed, or null for an agent run. */
  toolHash: string | null
  /** The process exit code for a tool run, or null. */
  exitCode: number | null
  /** Combined stdout and stderr for a tool run, capped. */
  output: string | null
  /** What the run spent, or null when nothing was reported. */
  usage: ScheduleRunUsage | null
  reportMode: ReportMode
  reportTargetID: string | null
  reportStatus: 'sent' | 'failed' | null
  /** Why report delivery failed, kept apart from the run error. */
  reportError: string | null
  error: string | null
}

/** One finished-run notification attached to a schedule and a target session. */
export interface ScheduleNotification {
  id: string
  runAt: number
  outcome: 'succeeded' | 'failed' | 'interrupted'
  summary: string
  /** The session that should show the unread marker. */
  targetSessionID: string
  /** The schedule's own session, for opening the detailed log. */
  sessionID: string | null
  readAt: number | null
}

/** One persisted schedule: an agent prompt or a toolbox tool on a five-field cron cadence. */
export interface ScheduleRecord {
  id: string
  name: string
  botID: string
  /** Whether a run prompts an agent or executes a toolbox tool. */
  runKind: ScheduleRunKind
  /** The toolbox tool a tool schedule runs, or null for an agent schedule. */
  toolID: string | null
  /** The tool version this schedule is pinned to, or null to run the latest. */
  toolVersion: number | null
  /** The JSON input passed to the tool, or null when it takes none. */
  toolInput: unknown
  /** The project this schedule belongs to, or null for a standalone schedule. */
  projectID: string | null
  /** A session that receives the run's reply, or null to stay silent. */
  reportSessionID: string | null
  /** Notify quietly, post a message, or do nothing. */
  reportMode: ReportMode
  /** Whether the last report reached its target. */
  lastReportStatus: 'sent' | 'failed' | null
  lastReportError: string | null
  /** Recent run notifications, oldest first; the database is the source of truth. */
  notifications: ScheduleNotification[]
  /**
   * Start a fresh session for every run (0), keep one session forever (null),
   * or rotate after this many days.
   */
  sessionRotationDays: number | null
  /** When the current schedule session was created, for rotation. */
  sessionStartedAt: number | null
  /** Rotated sessions kept for history, oldest first; pruned beyond retention. */
  retiredSessionIDs: string[]
  /** How many rotated sessions to keep before pruning the oldest. */
  sessionRetention: number
  prompt: string
  /** Standard five-field cron in the machine's local timezone. */
  cron: string
  enabled: boolean
  createdAt: number
  /** Who asked for the schedule: an approved proposal's session, else null. */
  createdBy: { sessionID?: string } | null
  updatedAt: number
  lastRunAt: number | null
  lastStatus: ScheduleStatus | null
  /** A short, user-facing reason when the last run could not start. */
  lastError: string | null
  /** The session created by the last run, when there was one. */
  lastSessionID: string | null
}

/** A schedule as the renderer sees it: persisted fields plus live timing. */
export interface Schedule extends ScheduleRecord {
  /** The next run after now, or null when the cron is invalid. */
  nextRunAt: number | null
  /** True while a run is being started; the next tick is skipped. */
  running: boolean
}

/** What a pre-save estimate needs: who runs it, what it says, and how often. */
export interface EstimateScheduleInput {
  /** The agent to price; omitted or empty means no model pricing. */
  botID?: string
  /** The agent prompt; empty for a tool schedule, which has none. */
  prompt: string
  cron: string
  reportMode?: ReportMode
  /** Tool mode prices at zero; an agent run consults history and model pricing. */
  runKind?: ScheduleRunKind
}

/** One projected run's tokens and cost, from history or the model's price. */
export interface ScheduleEstimate {
  /** How many times the cron fires in the next 30 days. */
  runsPerMonth: number
  /** Projected USD per run, or null when nothing can be priced. */
  costPerRun: number | null
  /** Projected USD per month, or null when nothing can be priced. */
  monthlyCost: number | null
  inputTokensPerRun: number
  outputTokensPerRun: number
  cachedTokensPerRun: number
  /** The model the estimate is based on, when one was resolved. */
  model: { providerID: string; id: string; name: string } | null
  /** Where the numbers came from: real runs, model pricing, or neither. */
  source: 'history' | 'model' | 'none'
  /** The token assumptions behind the figure, so the UI can explain it. */
  assumptions: { outputTokens: number; baseInputTokens: number; cache: boolean }
}

/** Settings a create and a change accept with the same meaning. */
export interface ScheduleSettingsInput {
  /** The agent a run prompts; required in agent mode, empty for a tool run. */
  botID?: string
  /** Prompt an agent (the default) or run a toolbox tool. */
  runKind?: ScheduleRunKind
  /** The tool a tool schedule runs; required in tool mode. */
  toolID?: string | null
  /** The tool version to pin; required and positive in tool mode. */
  toolVersion?: number | null
  /** JSON input for the tool, or omitted when it takes none. */
  toolInput?: unknown
  /** A project to group this schedule under, or null/omitted for standalone. */
  projectID?: string | null
  /** A session that receives the run's reply, or null/omitted for no report. */
  reportSessionID?: string | null
  /** How the report reaches that session; omitted defaults by context. */
  reportMode?: ReportMode
  /** Start fresh every run (0, the default), keep one session (null), or rotate after N days. */
  sessionRotationDays?: number | null
  /** Rotated sessions to keep; omitted uses the default. */
  sessionRetention?: number
  /** Required in agent mode, empty for a tool schedule. */
  prompt?: string
  enabled?: boolean
}

/** Create a schedule; enabled defaults to true. */
export interface CreateScheduleInput extends ScheduleSettingsInput {
  name: string
  cron: string
  /** The session that asked for it, recorded when an agent proposal is approved. */
  createdBy?: { sessionID?: string } | null
}

/** Change one schedule; omitted fields keep their value. */
export interface UpdateScheduleInput extends ScheduleSettingsInput {
  id: string
  name?: string
  botID?: string
  cron?: string
}
