import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Schedule } from '../../../../shared/schedule-types'
import { CreateDialog } from '@/components/common'
import { useAppStore } from '@/stores/app-store'
import { useProjectStore } from '@/stores/project-store'
import { ScheduleFields, type ScheduleForm } from './schedule-fields'
import {
  DEFAULT_CRON,
  SCHEDULE_PRESETS,
  presetForCron,
  type SchedulePresetID
} from './schedule-presets'
import { useNow } from './schedule-time'
import { useCronPreview, type CronPreviewState } from './use-schedules'
import type { Bot } from '../../../../shared/types'

/** The fields sent to create or update a schedule. */
interface SchedulePayload {
  name: string
  botID: string
  projectID: string | null
  reportSessionID: string | null
  sessionRotationDays: number | null
  prompt: string
  cron: string
  enabled: boolean
}

/** Send the create or update call for the form's payload. */
async function persistSchedule(schedule: Schedule | null, payload: SchedulePayload): Promise<void> {
  if (schedule) await window.api.updateSchedule({ id: schedule.id, ...payload })
  else await window.api.createSchedule(payload)
}

/** A changed cron is pending until its own validation response arrives. */
function useEffectivePreview(cron: string): CronPreviewState {
  const result = useCronPreview(cron)
  return result.cron === cron.trim() ? result.state : { kind: 'pending' }
}

/** Required fields, known agent/project/report target, and valid cron. */
function canSave(input: {
  name: string
  prompt: string
  botID: string
  bots: Bot[]
  projectID: string
  projects: { id: string }[]
  reportSessionID: string
  sessions: { id: string }[]
  preview: CronPreviewState
  saving: boolean
}): boolean {
  const projectsReady =
    input.projectID === '' || input.projects.some((project) => project.id === input.projectID)
  const reportReady =
    input.reportSessionID === '' ||
    input.sessions.some((session) => session.id === input.reportSessionID)
  return (
    input.name.trim() !== '' &&
    input.prompt.trim() !== '' &&
    input.bots.some((bot) => bot.id === input.botID) &&
    projectsReady &&
    reportReady &&
    input.preview.kind === 'valid' &&
    !input.saving
  )
}

/** The first reason Save is unavailable, shown beside the footer buttons. */
function saveHintOf(input: {
  name: string
  prompt: string
  botID: string
  bots: Bot[]
  projectID: string
  projects: { id: string }[]
  reportSessionID: string
  sessions: { id: string }[]
  preview: CronPreviewState
  saving: boolean
}): string | null {
  if (input.saving) return null
  if (input.name.trim() === '') return label('schedules.form.needName')
  if (!input.bots.some((bot) => bot.id === input.botID)) {
    return label('schedules.form.needAgent')
  }
  if (input.prompt.trim() === '') return label('schedules.form.needPrompt')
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

/** Saving state and the guarded create/update call. */
function useScheduleSave(
  schedule: Schedule | null,
  allowed: boolean,
  payload: () => SchedulePayload,
  onClose: () => void
): { saving: boolean; saveError: string | null; save: () => Promise<void> } {
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const save = async (): Promise<void> => {
    if (!allowed) return
    setSaving(true)
    setSaveError(null)
    try {
      await persistSchedule(schedule, payload())
      onClose()
    } catch {
      // Keep the dialog open with every field intact.
      setSaveError(label('schedules.saveError'))
    } finally {
      setSaving(false)
    }
  }

  return { saving, saveError, save }
}

/** Build the create/update payload from the current field values. */
function payloadOf(input: {
  name: string
  botID: string
  projectID: string
  reportSessionID: string
  rotation: string
  prompt: string
  cron: string
  enabled: boolean
}): SchedulePayload {
  return {
    name: input.name.trim(),
    botID: input.botID,
    projectID: input.projectID === '' ? null : input.projectID,
    reportSessionID: input.reportSessionID === '' ? null : input.reportSessionID,
    sessionRotationDays: input.rotation === '' ? null : Number(input.rotation),
    prompt: input.prompt.trim(),
    cron: input.cron.trim(),
    enabled: input.enabled
  }
}

/** A preset writes its exact expression; raw editing re-syncs the preset. */
function applyCron(
  value: string,
  setCron: (value: string) => void,
  setPreset: (value: SchedulePresetID) => void
): void {
  setCron(value)
  setPreset(presetForCron(value.trim()).id)
}

function applyPreset(
  next: SchedulePresetID,
  setCron: (value: string) => void,
  setPreset: (value: SchedulePresetID) => void
): void {
  setPreset(next)
  const preset = SCHEDULE_PRESETS.find((item) => item.id === next)
  if (preset?.cron) setCron(preset.cron)
}

/** All editable schedule fields plus save/preview state, shared by both modes. */
function useScheduleForm(
  schedule: Schedule | null,
  bots: Bot[],
  onClose: () => void
): ScheduleForm {
  const projects = useProjectStore((state) => state.projects)
  const sessions = useAppStore((state) => state.sessions)
  const [name, setName] = useState(() => schedule?.name ?? '')
  const [botID, setBotID] = useState(() => schedule?.botID ?? (bots.length === 1 ? bots[0].id : ''))
  const [projectID, setProjectID] = useState(() => schedule?.projectID ?? '')
  const [reportSessionID, setReportSessionID] = useState(() =>
    schedule?.reportSessionID && schedule.reportSessionID !== schedule.lastSessionID
      ? schedule.reportSessionID
      : ''
  )
  const [rotation, setRotation] = useState(() =>
    schedule?.sessionRotationDays ? String(schedule.sessionRotationDays) : ''
  )
  const [prompt, setPrompt] = useState(() => schedule?.prompt ?? '')
  const [cron, setCron] = useState(() => schedule?.cron ?? DEFAULT_CRON)
  const [presetID, setPresetID] = useState(() => presetForCron(schedule?.cron ?? DEFAULT_CRON).id)
  const [enabled, setEnabled] = useState(() => schedule?.enabled ?? true)
  const preview = useEffectivePreview(cron)
  const now = useNow()
  const buildPayload = (): SchedulePayload =>
    payloadOf({ name, botID, projectID, reportSessionID, rotation, prompt, cron, enabled })
  const checkInput = {
    name,
    prompt,
    botID,
    bots,
    projectID,
    projects,
    reportSessionID,
    sessions,
    preview,
    saving: false
  }
  const allowed = canSave(checkInput)
  const saveHint = saveHintOf(checkInput)
  const savingState = useScheduleSave(schedule, allowed, buildPayload, onClose)
  const canSaveNow = allowed && !savingState.saving

  const changeCron = (value: string): void => applyCron(value, setCron, setPresetID)
  const selectPreset = (next: SchedulePresetID): void => applyPreset(next, setCron, setPresetID)

  return {
    projects,
    name,
    setName,
    botID,
    setBotID,
    projectID,
    setProjectID,
    reportSessionID,
    setReportSessionID,
    sessions: sessions
      .filter((session) => session.id !== schedule?.lastSessionID)
      .map((session) => ({ id: session.id, title: session.title })),
    rotation,
    setRotation,
    prompt,
    setPrompt,
    cron,
    changeCron,
    presetID,
    selectPreset,
    enabled,
    setEnabled,
    saving: savingState.saving,
    saveError: savingState.saveError,
    preview,
    now,
    canSave: canSaveNow,
    saveHint,
    save: savingState.save
  }
}

/**
 * Create or edit a recurring schedule.  @surface dialog.schedule - Create or edit a recurring agent schedule.
 */
export function ScheduleDialog({
  open,
  schedule,
  bots,
  onClose
}: {
  open: boolean
  /** The schedule being edited, or null to create one. */
  schedule: Schedule | null
  bots: Bot[]
  onClose: () => void
}): React.JSX.Element {
  const editing = schedule !== null
  const form = useScheduleForm(schedule, bots, onClose)

  return (
    <CreateDialog
      open={open}
      onOpenChange={(next) => {
        // A save in flight keeps the dialog open, Escape included.
        if (!next && !form.saving) onClose()
      }}
      title={label(editing ? 'schedules.edit.title' : 'schedules.create.title')}
      description={label('schedules.form.description')}
      submitDisabled={!form.canSave}
      submitLabel={form.saving ? label('schedules.form.saving') : label('common.save')}
      submitHint={form.saveHint}
      onSubmit={() => void form.save()}
      contentClassName="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-lg"
    >
      <ScheduleFields form={form} bots={bots} />
    </CreateDialog>
  )
}
