import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'
import type { Bot } from '../../../../shared/types'
import {
  EnumSelect,
  HintText,
  LabeledField,
  MetaText,
  Row,
  Stack,
  ToggleSwitch
} from '@/components/common'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { SCHEDULE_PRESETS, type SchedulePresetID } from './schedule-presets'
import { RelativeTime } from './schedule-row'
import type { CronPreviewState } from './use-schedules'

const CRON_HINT_ID = 'schedule-cron-hint'
const CRON_ERROR_ID = 'schedule-cron-error'

function NameField({
  name,
  onChange
}: {
  name: string
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <LabeledField as="label" label={label('schedules.form.name')}>
      <Input
        value={name}
        autoFocus
        aria-required
        onChange={(event) => onChange(event.target.value)}
      />
    </LabeledField>
  )
}

/** App bots only; a deleted agent is named rather than silently substituted. */
function AgentField({
  botID,
  bots,
  onChange
}: {
  botID: string
  bots: Bot[]
  onChange: (value: string) => void
}): React.JSX.Element {
  const agentUnavailable = botID !== '' && !bots.some((bot) => bot.id === botID)
  return (
    <LabeledField label={label('schedules.form.agent')}>
      <EnumSelect
        value={bots.some((bot) => bot.id === botID) ? botID : ''}
        options={bots.map((bot) => ({ value: bot.id, label: bot.name }))}
        ariaLabel={label('schedules.form.chooseAgent')}
        placeholder={label('schedules.form.chooseAgent')}
        onChange={onChange}
        className="w-full"
      />
      {agentUnavailable ? (
        <MetaText className="text-destructive">{label('schedules.agentUnavailable')}</MetaText>
      ) : null}
    </LabeledField>
  )
}

/** Where each run opens its session; Standalone uses the agent workspace. */
function ProjectField({
  projectID,
  projects,
  onChange
}: {
  projectID: string
  projects: Project[]
  onChange: (value: string) => void
}): React.JSX.Element {
  const unavailable = projectID !== '' && !projects.some((project) => project.id === projectID)
  return (
    <LabeledField label={label('schedules.form.project')}>
      <EnumSelect
        value={projectID}
        options={[
          { value: '', label: label('schedules.form.standalone') },
          ...(unavailable
            ? [{ value: projectID, label: label('schedules.projectUnavailable') }]
            : []),
          ...projects.map((project) => ({ value: project.id, label: project.name }))
        ]}
        ariaLabel={label('schedules.form.project')}
        onChange={onChange}
        className="w-full"
      />
      {unavailable ? (
        <MetaText className="text-destructive">{label('schedules.projectUnavailable')}</MetaText>
      ) : null}
    </LabeledField>
  )
}

/** Where a finished run reports back. */
function ReportField({
  reportSessionID,
  sessions,
  onChange
}: {
  reportSessionID: string
  sessions: { id: string; title: string }[]
  onChange: (value: string) => void
}): React.JSX.Element {
  const unavailable =
    reportSessionID !== '' && !sessions.some((session) => session.id === reportSessionID)
  return (
    <LabeledField label={label('schedules.form.report')}>
      <EnumSelect
        value={reportSessionID}
        options={[
          { value: '', label: label('schedules.form.reportOwn') },
          ...(unavailable
            ? [{ value: reportSessionID, label: label('schedules.reportUnavailable') }]
            : []),
          ...sessions.map((session) => ({ value: session.id, label: session.title }))
        ]}
        ariaLabel={label('schedules.form.report')}
        describedBy="schedule-report-hint"
        onChange={onChange}
        className="w-full"
      />
      <div id="schedule-report-hint">
        <HintText className="p-0">{label('schedules.form.reportHint')}</HintText>
      </div>
    </LabeledField>
  )
}

/** Rotation starts a fresh session for the schedule after a fixed interval. */
function RotationField({
  value,
  onChange
}: {
  value: string
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <LabeledField label={label('schedules.form.rotation')}>
      <EnumSelect
        value={value}
        options={[
          { value: '', label: label('schedules.rotation.never') },
          { value: '7', label: label('schedules.rotation.weekly') },
          { value: '30', label: label('schedules.rotation.monthly') },
          { value: '90', label: label('schedules.rotation.quarterly') }
        ]}
        ariaLabel={label('schedules.form.rotation')}
        describedBy="schedule-rotation-hint"
        onChange={onChange}
        className="w-full"
      />
      <div id="schedule-rotation-hint">
        <HintText className="p-0">{label('schedules.form.rotationHint')}</HintText>
      </div>
    </LabeledField>
  )
}

function PromptField({
  prompt,
  onChange
}: {
  prompt: string
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <LabeledField as="label" label={label('schedules.form.prompt')}>
      <Textarea
        value={prompt}
        aria-required
        className="min-h-24 max-h-64 overflow-y-auto text-sm"
        onChange={(event) => onChange(event.target.value)}
      />
    </LabeledField>
  )
}

/** Retention bounds the rotated history so sessions cannot grow forever. */
function RetentionField({
  value,
  onChange
}: {
  value: string
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <LabeledField label={label('schedules.form.retention')}>
      <EnumSelect
        value={value}
        options={[
          { value: '0', label: label('schedules.retention.none') },
          { value: '1', label: label('schedules.retention.one') },
          { value: '3', label: label('schedules.retention.three') },
          { value: '5', label: label('schedules.retention.five') },
          { value: '10', label: label('schedules.retention.ten') }
        ]}
        ariaLabel={label('schedules.form.retention')}
        describedBy="schedule-retention-hint"
        onChange={onChange}
        className="w-full"
      />
      <div id="schedule-retention-hint">
        <HintText className="p-0">{label('schedules.form.retentionHint')}</HintText>
      </div>
    </LabeledField>
  )
}

/** A preset writes its exact expression; raw editing re-syncs the preset. */
function PresetField({
  presetID,
  onChange
}: {
  presetID: SchedulePresetID
  onChange: (value: SchedulePresetID) => void
}): React.JSX.Element {
  return (
    <LabeledField label={label('schedules.form.preset')}>
      <EnumSelect
        value={presetID}
        options={SCHEDULE_PRESETS.map((preset) => ({
          value: preset.id,
          label: label(preset.labelKey)
        }))}
        ariaLabel={label('schedules.form.preset')}
        onChange={onChange}
        className="w-full"
      />
    </LabeledField>
  )
}

/** Raw five-field cron with live validation through the scheduler. */
function CronField({
  cron,
  preview,
  now,
  onChange
}: {
  cron: string
  preview: CronPreviewState
  now: number
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <LabeledField label={label('schedules.form.cron')}>
      <Input
        value={cron}
        className="font-mono"
        aria-label={label('schedules.form.cron')}
        aria-invalid={preview.kind === 'invalid'}
        aria-describedby={
          preview.kind === 'invalid' ? `${CRON_HINT_ID} ${CRON_ERROR_ID}` : CRON_HINT_ID
        }
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={CRON_HINT_ID} className="text-xs text-muted-foreground">
        {label('schedules.form.cronHint')}
      </p>
      <div aria-live="polite">
        {preview.kind === 'invalid' ? (
          <div id={CRON_ERROR_ID}>
            <HintText tone="danger" className="p-0">
              {label('schedules.preview.invalid')}
            </HintText>
          </div>
        ) : null}
        {preview.kind === 'error' ? (
          <HintText tone="danger" className="p-0">
            {label('schedules.preview.error')}
          </HintText>
        ) : null}
        {preview.kind === 'pending' ? (
          <MetaText>{label('schedules.preview.checking')}</MetaText>
        ) : preview.kind === 'valid' ? (
          <MetaText as="div">
            <RelativeTime timestamp={preview.nextAt} now={now}>
              {(relative) => label('schedules.preview.next', { time: relative })}
            </RelativeTime>
          </MetaText>
        ) : null}
      </div>
    </LabeledField>
  )
}

function EnabledRow({
  enabled,
  onToggle
}: {
  enabled: boolean
  onToggle: () => void
}): React.JSX.Element {
  return (
    <Row>
      <span className="text-sm">{label('schedules.form.enabled')}</span>
      <ToggleSwitch
        checked={enabled}
        labelText={label('schedules.form.enabled')}
        onChange={onToggle}
      />
    </Row>
  )
}

/** What the dialog renders from the form hook. */
export interface ScheduleForm {
  projects: Project[]
  name: string
  setName: (value: string) => void
  botID: string
  setBotID: (value: string) => void
  projectID: string
  setProjectID: (value: string) => void
  reportSessionID: string
  setReportSessionID: (value: string) => void
  sessions: { id: string; title: string }[]
  rotation: string
  setRotation: (value: string) => void
  retention: string
  setRetention: (value: string) => void
  prompt: string
  setPrompt: (value: string) => void
  cron: string
  changeCron: (value: string) => void
  presetID: SchedulePresetID
  selectPreset: (value: SchedulePresetID) => void
  enabled: boolean
  setEnabled: (update: (value: boolean) => boolean) => void
  saving: boolean
  saveError: string | null
  preview: CronPreviewState
  now: number
  canSave: boolean
  saveHint: string | null
  save: () => Promise<void>
}

/** The dialog's field stack, driven entirely by the form hook. */
export function ScheduleFields({
  form,
  bots
}: {
  form: ScheduleForm
  bots: Bot[]
}): React.JSX.Element {
  return (
    <Stack className="gap-4">
      <NameField name={form.name} onChange={form.setName} />
      <AgentField botID={form.botID} bots={bots} onChange={form.setBotID} />
      <ProjectField
        projectID={form.projectID}
        projects={form.projects}
        onChange={(value) => form.setProjectID(value)}
      />
      <PromptField prompt={form.prompt} onChange={form.setPrompt} />
      <ReportField
        reportSessionID={form.reportSessionID}
        sessions={form.sessions}
        onChange={form.setReportSessionID}
      />
      <RotationField value={form.rotation} onChange={form.setRotation} />
      <RetentionField value={form.retention} onChange={form.setRetention} />
      <PresetField presetID={form.presetID} onChange={form.selectPreset} />
      <CronField
        cron={form.cron}
        preview={form.preview}
        now={form.now}
        onChange={form.changeCron}
      />
      <EnabledRow enabled={form.enabled} onToggle={() => form.setEnabled((value) => !value)} />
      {form.saveError ? (
        <div role="alert">
          <HintText tone="danger" className="p-0">
            {form.saveError}
          </HintText>
        </div>
      ) : null}
    </Stack>
  )
}
