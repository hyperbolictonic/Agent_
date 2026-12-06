import { label } from '../../../../shared/labels'
import type { Project } from '../../../../shared/project-types'
import type { ReportMode, ScheduleRunKind } from '../../../../shared/schedule-types'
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
import { CronBuilderField } from './cron-builder-field'
import type { CronKind, CronShape } from './cron-builder'
import { ScheduleEstimate } from './schedule-estimate'
import { ScheduleToolFields } from './schedule-tool-fields'
import type { CronPreviewState } from './use-schedules'
import type { ScheduleToolsState } from './use-schedule-tools'

/** The three report styles, shared by the report field and its hint. */
const REPORT_MODE_OPTIONS: { value: ReportMode; label: string }[] = [
  { value: 'notify', label: label('schedules.reportMode.notify') },
  { value: 'message', label: label('schedules.reportMode.message') },
  { value: 'none', label: label('schedules.reportMode.none') }
]

/** Whether a run prompts an agent or executes a local tool. */
const RUN_KIND_OPTIONS: { value: ScheduleRunKind; label: string }[] = [
  { value: 'agent', label: label('schedules.form.runAgent') },
  { value: 'tool', label: label('schedules.form.runTool') }
]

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

/** Agent or tool; changing it keeps every other field as typed. */
function RunKindField({
  value,
  onChange
}: {
  value: ScheduleRunKind
  onChange: (value: ScheduleRunKind) => void
}): React.JSX.Element {
  return (
    <LabeledField label={label('schedules.form.runKind')}>
      <EnumSelect
        value={value}
        options={RUN_KIND_OPTIONS}
        ariaLabel={label('schedules.form.runKind')}
        describedBy="schedule-run-kind-hint"
        onChange={onChange}
        className="w-full"
      />
      <div id="schedule-run-kind-hint">
        <HintText className="p-0">{label('schedules.form.runKindHint')}</HintText>
      </div>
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
  reportMode,
  sessions,
  onChange,
  onMode
}: {
  reportSessionID: string
  reportMode: ReportMode
  sessions: { id: string; title: string }[]
  onChange: (value: string) => void
  onMode: (value: ReportMode) => void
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
      {reportSessionID !== '' ? (
        <>
          <EnumSelect
            value={reportMode}
            options={REPORT_MODE_OPTIONS}
            ariaLabel={label('schedules.form.reportMode')}
            describedBy="schedule-report-mode-hint"
            onChange={onMode}
            className="w-full"
          />
          <div id="schedule-report-mode-hint">
            <HintText className="p-0">{label('schedules.form.reportModeHint')}</HintText>
          </div>
        </>
      ) : null}
    </LabeledField>
  )
}

/** A labelled select with its hint line, shared by the simple form fields. */
function SelectField({
  label: fieldLabel,
  hint,
  hintID,
  value,
  options,
  ariaLabel,
  onChange
}: {
  label: string
  hint: string
  hintID: string
  value: string
  options: { value: string; label: string }[]
  ariaLabel: string
  onChange: (value: string) => void
}): React.JSX.Element {
  return (
    <LabeledField label={fieldLabel}>
      <EnumSelect
        value={value}
        options={options}
        ariaLabel={ariaLabel}
        describedBy={hintID}
        onChange={onChange}
        className="w-full"
      />
      <div id={hintID}>
        <HintText className="p-0">{hint}</HintText>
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
    <SelectField
      label={label('schedules.form.rotation')}
      hint={label('schedules.form.rotationHint')}
      hintID="schedule-rotation-hint"
      value={value}
      options={[
        { value: '0', label: label('schedules.rotation.everyRun') },
        { value: '', label: label('schedules.rotation.never') },
        { value: '7', label: label('schedules.rotation.weekly') },
        { value: '30', label: label('schedules.rotation.monthly') },
        { value: '90', label: label('schedules.rotation.quarterly') }
      ]}
      ariaLabel={label('schedules.form.rotation')}
      onChange={onChange}
    />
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
    <SelectField
      label={label('schedules.form.retention')}
      hint={label('schedules.form.retentionHint')}
      hintID="schedule-retention-hint"
      value={value}
      options={[
        { value: '0', label: label('schedules.retention.none') },
        { value: '1', label: label('schedules.retention.one') },
        { value: '3', label: label('schedules.retention.three') },
        { value: '5', label: label('schedules.retention.five') },
        { value: '10', label: label('schedules.retention.ten') }
      ]}
      ariaLabel={label('schedules.form.retention')}
      onChange={onChange}
    />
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
  sessions: { id: string; title: string }[]
  rotation: string
  setRotation: (value: string) => void
  retention: string
  setRetention: (value: string) => void
  prompt: string
  setPrompt: (value: string) => void
  toolID: string
  toolVersion: number | null
  /** Pins a tool and the version it runs; null when the version is unknown. */
  chooseTool: (id: string, version: number | null) => void
  toolInputText: string
  setToolInputText: (value: string) => void
  /** Whether the typed tool input parses to a plain object. */
  toolInputValid: boolean
  toolSource: ScheduleToolsState
  cron: string
  kind: CronKind
  shape: CronShape
  setKind: (kind: CronKind) => void
  changeShape: (shape: CronShape) => void
  changeRaw: (cron: string) => void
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
  bots,
  onCreateTool
}: {
  form: ScheduleForm
  bots: Bot[]
  /** Open the toolbox create form, seeded with the picker's search. */
  onCreateTool: (name: string) => void
}): React.JSX.Element {
  const toolRun = form.runKind === 'tool'
  return (
    <Stack className="gap-4">
      <NameField name={form.name} onChange={form.setName} />
      <RunKindField value={form.runKind} onChange={form.setRunKind} />
      {toolRun ? (
        <ScheduleToolFields
          source={form.toolSource}
          toolID={form.toolID}
          version={form.toolVersion}
          inputText={form.toolInputText}
          inputValid={form.toolInputValid}
          onSelect={form.chooseTool}
          onInput={form.setToolInputText}
          onCreate={onCreateTool}
        />
      ) : (
        <AgentField botID={form.botID} bots={bots} onChange={form.setBotID} />
      )}
      <ProjectField
        projectID={form.projectID}
        projects={form.projects}
        onChange={(value) => form.setProjectID(value)}
      />
      {toolRun ? null : <PromptField prompt={form.prompt} onChange={form.setPrompt} />}
      <CronBuilderField
        kind={form.kind}
        shape={form.shape}
        cron={form.cron}
        preview={form.preview}
        now={form.now}
        onKind={form.setKind}
        onChange={form.changeShape}
        onRaw={form.changeRaw}
      />
      <ScheduleEstimate
        runKind={form.runKind}
        botID={form.botID}
        prompt={form.prompt}
        cron={form.cron}
        reportMode={form.reportMode}
        enabled={form.preview.kind === 'valid'}
      />
      <ReportField
        reportSessionID={form.reportSessionID}
        reportMode={form.reportMode}
        sessions={form.sessions}
        onChange={form.setReportSessionID}
        onMode={form.setReportMode}
      />
      {toolRun ? null : (
        <>
          <RotationField value={form.rotation} onChange={form.setRotation} />
          <RetentionField value={form.retention} onChange={form.setRetention} />
        </>
      )}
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
