import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Schedule, ReportMode } from '../../../../shared/schedule-types'
import { CreateDialog } from '@/components/common'
import { useAppStore } from '@/stores/app-store'
import { useProjectStore } from '@/stores/project-store'
import { ScheduleFields, type ScheduleForm } from './schedule-fields'
import { DEFAULT_CRON } from './schedule-presets'
import { buildCron, parseCron, shapeForKind, type CronKind, type CronShape } from './cron-builder'
import { useNow } from './schedule-time'
import { useCronPreview, type CronPreviewState } from './use-schedules'
import type { Bot } from '../../../../shared/types'

/** The fields sent to create or update a schedule. */
interface SchedulePayload {
  name: string
  botID: string
  projectID: string | null
  reportSessionID: string | null
  reportMode: ReportMode
  sessionRotationDays: number | null
  sessionRetention: number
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
  reportMode: ReportMode
  rotation: string
  retention: string
  prompt: string
  cron: string
  enabled: boolean
}): SchedulePayload {
  return {
    name: input.name.trim(),
    botID: input.botID,
    projectID: input.projectID === '' ? null : input.projectID,
    reportSessionID: input.reportSessionID === '' ? null : input.reportSessionID,
    reportMode: input.reportMode,
    sessionRotationDays: input.rotation === '' ? null : Number(input.rotation),
    sessionRetention: input.retention === '' ? 3 : Number(input.retention),
    prompt: input.prompt.trim(),
    cron: input.cron.trim(),
    enabled: input.enabled
  }
}

/** The editable field state, kept separate from preview and save state. */
interface ScheduleValues {
  name: string
  setName: (value: string) => void
  botID: string
  setBotID: (value: string) => void
  projectID: string
  setProjectID: (value: string) => void
  reportSessionID: string
  setReportSessionID: (value: string) => void
  reportMode: ReportMode
  setReportMode: (value: ReportMode) => void
  rotation: string
  setRotation: (value: string) => void
  retention: string
  setRetention: (value: string) => void
  prompt: string
  setPrompt: (value: string) => void
  cron: string
  kind: CronKind
  shape: CronShape
  setKind: (kind: CronKind) => void
  changeShape: (shape: CronShape) => void
  changeRaw: (cron: string) => void
  enabled: boolean
  setEnabled: (update: (value: boolean) => boolean) => void
}

function useScheduleValues(schedule: Schedule | null, bots: Bot[]): ScheduleValues {
  const [name, setName] = useState(() => schedule?.name ?? '')
  const [botID, setBotID] = useState(() => schedule?.botID ?? (bots.length === 1 ? bots[0].id : ''))
  const [projectID, setProjectID] = useState(() => schedule?.projectID ?? '')
  const [reportSessionID, setReportTarget] = useState(() =>
    schedule?.reportSessionID && schedule.reportSessionID !== schedule.lastSessionID
      ? schedule.reportSessionID
      : ''
  )
  const [reportMode, setReportMode] = useState<ReportMode>(
    () => schedule?.reportMode ?? (schedule?.reportSessionID ? 'message' : 'none')
  )
  const setReportSessionID = (value: string): void => {
    setReportTarget(value)
    setReportMode((current) => (value === '' ? 'none' : current === 'none' ? 'notify' : current))
  }
  const [rotation, setRotation] = useState(() =>
    schedule
      ? schedule.sessionRotationDays != null
        ? String(schedule.sessionRotationDays)
        : ''
      : '0'
  )
  const [retention, setRetention] = useState(() => String(schedule?.sessionRetention ?? 3))
  const [prompt, setPrompt] = useState(() => schedule?.prompt ?? '')
  const [cron, setCron] = useState(() => schedule?.cron ?? DEFAULT_CRON)
  const [kind, setKindState] = useState<CronKind>(
    () => parseCron(schedule?.cron ?? DEFAULT_CRON).kind
  )
  const [enabled, setEnabled] = useState(() => schedule?.enabled ?? true)
  const shape = parseCron(cron)
  const setKind = (next: CronKind): void => {
    setKindState(next)
    setCron(buildCron(shapeForKind(next, shape)))
  }
  const changeShape = (next: CronShape): void => {
    setKindState(next.kind)
    setCron(buildCron(next))
  }
  const changeRaw = (value: string): void => {
    setKindState('custom')
    setCron(value)
  }
  return {
    name,
    setName,
    botID,
    setBotID,
    projectID,
    setProjectID,
    reportSessionID,
    setReportSessionID,
    reportMode,
    setReportMode,
    rotation,
    setRotation,
    retention,
    setRetention,
    prompt,
    setPrompt,
    cron,
    kind,
    shape,
    setKind,
    changeShape,
    changeRaw,
    enabled,
    setEnabled
  }
}

/** All editable schedule fields plus save/preview state, shared by both modes. */
function useScheduleForm(
  schedule: Schedule | null,
  bots: Bot[],
  onClose: () => void
): ScheduleForm {
  const projects = useProjectStore((state) => state.projects)
  const sessions = useAppStore((state) => state.sessions)
  const values = useScheduleValues(schedule, bots)
  const preview = useEffectivePreview(values.cron)
  const now = useNow()
  const checkInput = {
    ...values,
    bots,
    projects,
    sessions,
    preview,
    saving: false
  }
  const allowed = canSave(checkInput)
  const saveHint = saveHintOf(checkInput)
  const savingState = useScheduleSave(schedule, allowed, () => payloadOf(values), onClose)
  const canSaveNow = allowed && !savingState.saving

  return {
    ...values,
    projects,
    sessions: sessions
      .filter((session) => session.id !== schedule?.lastSessionID)
      .map((session) => ({ id: session.id, title: session.title })),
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
      contentClassName="sm:max-w-lg"
    >
      <ScheduleFields form={form} bots={bots} />
    </CreateDialog>
  )
}
