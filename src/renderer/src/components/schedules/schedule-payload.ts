import { label } from '../../../../shared/labels'
import type { ReportMode, ScheduleRunKind } from '../../../../shared/schedule-types'
import { parseToolInput } from './schedule-tool-input'
import type { CronPreviewState } from './use-schedules'

/** The fields sent to create or update a schedule. */
export interface SchedulePayload {
  name: string
  botID?: string
  runKind: ScheduleRunKind
  toolID: string | null
  toolVersion: number | null
  toolInput: unknown
  projectID: string | null
  reportSessionID: string | null
  reportMode: ReportMode
  sessionRotationDays: number | null
  sessionRetention: number
  prompt: string
  cron: string
  enabled: boolean
}

/** Everything the form holds that the payload reads. */
export interface SchedulePayloadInput {
  name: string
  runKind: ScheduleRunKind
  botID: string
  toolID: string
  toolVersion: number | null
  toolInputText: string
  projectID: string
  reportSessionID: string
  reportMode: ReportMode
  rotation: string
  retention: string
  prompt: string
  cron: string
  enabled: boolean
}

/** Everything the Save checks read, assembled from the form state. */
export interface ScheduleCheckInput {
  name: string
  runKind: ScheduleRunKind
  botID: string
  bots: { id: string }[]
  prompt: string
  toolID: string
  toolVersion: number | null
  /** The chosen tool is listed and not archived. */
  toolAvailable: boolean
  /** The typed tool input parses to a plain JSON object. */
  toolInputValid: boolean
  projectID: string
  projects: { id: string }[]
  reportSessionID: string
  sessions: { id: string }[]
  preview: CronPreviewState
  saving: boolean
}

/** An agent run needs a known agent and a prompt. */
function agentReady(input: ScheduleCheckInput): boolean {
  return input.bots.some((bot) => bot.id === input.botID) && input.prompt.trim() !== ''
}

/** A tool run needs an available tool, a pinned version, and valid JSON input. */
function toolReady(input: ScheduleCheckInput): boolean {
  return (
    input.toolID !== '' &&
    input.toolAvailable &&
    (input.toolVersion ?? 0) > 0 &&
    input.toolInputValid
  )
}

/** Required fields, a runnable payload, known project/report target, valid cron. */
export function canSave(input: ScheduleCheckInput): boolean {
  const projectsReady =
    input.projectID === '' || input.projects.some((project) => project.id === input.projectID)
  const reportReady =
    input.reportSessionID === '' ||
    input.sessions.some((session) => session.id === input.reportSessionID)
  const runReady = input.runKind === 'tool' ? toolReady(input) : agentReady(input)
  return (
    input.name.trim() !== '' &&
    runReady &&
    projectsReady &&
    reportReady &&
    input.preview.kind === 'valid' &&
    !input.saving
  )
}

/** The first thing agent mode is still missing, or null when it is ready. */
function agentHint(input: ScheduleCheckInput): string | null {
  if (!input.bots.some((bot) => bot.id === input.botID)) {
    return label('schedules.form.needAgent')
  }
  if (input.prompt.trim() === '') return label('schedules.form.needPrompt')
  return null
}

/** The first thing tool mode is still missing, or null when it is ready. */
function toolHint(input: ScheduleCheckInput): string | null {
  if (input.toolID === '') return label('schedules.form.needTool')
  if (!input.toolAvailable) return label('schedules.form.toolUnavailable')
  if ((input.toolVersion ?? 0) <= 0) return label('schedules.form.needToolVersion')
  if (!input.toolInputValid) return label('schedules.form.needToolInput')
  return null
}

/** The first reason Save is unavailable, shown beside the footer buttons. */
export function saveHintOf(input: ScheduleCheckInput): string | null {
  if (input.saving) return null
  if (input.name.trim() === '') return label('schedules.form.needName')
  const runHint = input.runKind === 'tool' ? toolHint(input) : agentHint(input)
  if (runHint !== null) return runHint
  if (input.projectID !== '' && !input.projects.some((p) => p.id === input.projectID)) {
    return label('schedules.projectUnavailable')
  }
  if (
    input.reportSessionID !== '' &&
    !input.sessions.some((session) => session.id === input.reportSessionID)
  ) {
    return label('schedules.reportUnavailable')
  }
  if (input.preview.kind !== 'valid') return label('schedules.form.needCron')
  return null
}

/** Build the create/update payload from the current field values. */
export function payloadOf(input: SchedulePayloadInput): SchedulePayload {
  const parsed = parseToolInput(input.toolInputText)
  const toolRun = input.runKind === 'tool'
  return {
    name: input.name.trim(),
    runKind: input.runKind,
    // Tool runs have no agent, and the create/update schemas reject '' as an id.
    botID: toolRun ? undefined : input.botID,
    toolID: input.toolID === '' ? null : input.toolID,
    toolVersion: input.toolVersion,
    toolInput: parsed.ok ? parsed.value : null,
    projectID: input.projectID === '' ? null : input.projectID,
    reportSessionID: input.reportSessionID === '' ? null : input.reportSessionID,
    reportMode: input.reportMode,
    sessionRotationDays: input.rotation === '' ? null : Number(input.rotation),
    sessionRetention: input.retention === '' ? 3 : Number(input.retention),
    prompt: toolRun ? '' : input.prompt.trim(),
    cron: input.cron.trim(),
    enabled: input.enabled
  }
}
