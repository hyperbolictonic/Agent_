import { useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Schedule, ScheduleRunKind, ReportMode } from '../../../../shared/schedule-types'
import type { ToolManifest } from '../../../../shared/tool-types'
import { CreateDialog } from '@/components/common'
import { ToolboxDialog } from '@/components/toolbox'
import { useAppStore } from '@/stores/app-store'
import { useProjectStore } from '@/stores/project-store'
import { ScheduleFields, type ScheduleForm } from './schedule-fields'
import { DEFAULT_CRON } from './schedule-presets'
import { buildCron, parseCron, shapeForKind, type CronKind, type CronShape } from './cron-builder'
import {
  canSave,
  payloadOf,
  saveHintOf,
  type ScheduleCheckInput,
  type SchedulePayload
} from './schedule-payload'
import { parseToolInput, toolInputText } from './schedule-tool-input'
import { useScheduleTools } from './use-schedule-tools'
import { useNow } from './schedule-time'
import { useCronPreview, type CronPreviewState } from './use-schedules'
import type { Bot } from '../../../../shared/types'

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

/** The editable field state, kept separate from preview and save state. */
interface ScheduleValues {
  name: string
  setName: (value: string) => void
  runKind: ScheduleRunKind
  setRunKind: (value: ScheduleRunKind) => void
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
  toolID: string
  toolVersion: number | null
  chooseTool: (id: string, version: number | null) => void
  toolInputText: string
  setToolInputText: (value: string) => void
  cron: string
  kind: CronKind
  shape: CronShape
  setKind: (kind: CronKind) => void
  changeShape: (shape: CronShape) => void
  changeRaw: (cron: string) => void
  enabled: boolean
  setEnabled: (update: (value: boolean) => boolean) => void
}

/** The tool fields, kept apart so the field hook stays within its size budget. */
interface ToolValues {
  toolID: string
  toolVersion: number | null
  chooseTool: (id: string, version: number | null) => void
  toolInputText: string
  setToolInputText: (value: string) => void
}

function useToolValues(schedule: Schedule | null): ToolValues {
  const [toolID, setToolID] = useState(() => schedule?.toolID ?? '')
  const [toolVersion, setToolVersion] = useState<number | null>(() => schedule?.toolVersion ?? null)
  const [toolInput, setToolInput] = useState(() => toolInputText(schedule?.toolInput))
  // Choosing a tool pins it to the version the list reported.
  const chooseTool = (id: string, version: number | null): void => {
    setToolID(id)
    setToolVersion(version)
  }
  return {
    toolID,
    toolVersion,
    chooseTool,
    toolInputText: toolInput,
    setToolInputText: setToolInput
  }
}

function useScheduleValues(schedule: Schedule | null, bots: Bot[]): ScheduleValues {
  const [name, setName] = useState(() => schedule?.name ?? '')
  const [runKind, setRunKind] = useState<ScheduleRunKind>(() => schedule?.runKind ?? 'agent')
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
  const tool = useToolValues(schedule)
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
    runKind,
    setRunKind,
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
    ...tool,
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
  const toolSource = useScheduleTools(values.toolID)
  const toolInput = parseToolInput(values.toolInputText)
  const preview = useEffectivePreview(values.cron)
  const now = useNow()
  const checkInput: ScheduleCheckInput = {
    ...values,
    bots,
    projects,
    sessions,
    preview,
    saving: false,
    toolAvailable: toolSource.available,
    toolInputValid: toolInput.ok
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
    toolSource,
    toolInputValid: toolInput.ok,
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
 * Create or edit a recurring schedule.
 * @chrome form - Build the cron, payload and report mode of one schedule.
 * @surface dialog.schedule - Create or edit a recurring agent or tool schedule.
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
  const [creatingTool, setCreatingTool] = useState<string | null>(null)
  const toolFocus = useRef<'select' | 'create' | null>(null)

  // The nested create dialog has no Radix trigger: hand focus back after its
  // own close restore has run, so the field is the final focus target.
  useEffect(() => {
    if (creatingTool !== null) return
    const target = toolFocus.current
    if (target === null) return
    toolFocus.current = null
    const frame = requestAnimationFrame(() => {
      document
        .getElementById(target === 'select' ? 'schedule-tool-select' : 'schedule-tool-create')
        ?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [creatingTool])

  const finishTool = (manifest: ToolManifest): void => {
    toolFocus.current = 'select'
    form.toolSource.refresh()
    form.chooseTool(manifest.id, manifest.version)
    setCreatingTool(null)
  }

  const openToolMatch = async (id: string): Promise<void> => {
    const detail = await window.api.getTool(id).catch(() => null)
    if (detail !== null) {
      toolFocus.current = 'select'
      form.chooseTool(detail.manifest.id, detail.manifest.version)
    }
    setCreatingTool(null)
  }

  return (
    <>
      <CreateDialog
        open={open}
        onOpenChange={(next) => {
          // A save in flight keeps the dialog open, Escape included.
          if (!next && !form.saving) onClose()
        }}
        title={label(editing ? 'schedules.edit.title' : 'schedules.create.title')}
        description={label(
          form.runKind === 'tool' ? 'schedules.form.toolDescription' : 'schedules.form.description'
        )}
        submitDisabled={!form.canSave}
        submitLabel={form.saving ? label('schedules.form.saving') : label('common.save')}
        submitHint={form.saveHint}
        onSubmit={() => void form.save()}
        contentClassName="sm:max-w-lg"
      >
        <ScheduleFields form={form} bots={bots} onCreateTool={setCreatingTool} />
      </CreateDialog>
      <ToolboxDialog
        key={creatingTool ?? 'closed'}
        open={creatingTool !== null}
        editing={null}
        initialName={creatingTool ?? ''}
        onClose={() => {
          toolFocus.current = 'create'
          setCreatingTool(null)
        }}
        onCreate={(input) => window.api.createTool(input)}
        onUpdate={(input) => window.api.updateTool(input)}
        onSaved={finishTool}
        onOpenMatch={(id) => void openToolMatch(id)}
      />
    </>
  )
}
