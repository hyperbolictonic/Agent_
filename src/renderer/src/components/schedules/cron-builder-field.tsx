import { label } from '../../../../shared/labels'
import type { LabelKey } from '../../../../shared/labels'
import { EnumSelect, HintText, LabeledField, MetaText, Row } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { summarizeCron, type CronKind, type CronShape } from './cron-builder'
import type { CronPreviewState } from './use-schedules'
import { RelativeTime } from './schedule-row'

const HINT_ID = 'schedule-cron-hint'
const ERROR_ID = 'schedule-cron-error'

const KIND_OPTIONS: { value: CronKind; labelKey: LabelKey }[] = [
  { value: 'minutes', labelKey: 'schedules.repeat.minutes' },
  { value: 'hours', labelKey: 'schedules.repeat.hours' },
  { value: 'hourly', labelKey: 'schedules.repeat.hourly' },
  { value: 'daily', labelKey: 'schedules.repeat.daily' },
  { value: 'weekdays', labelKey: 'schedules.repeat.weekdays' },
  { value: 'weekly', labelKey: 'schedules.repeat.weekly' },
  { value: 'monthly', labelKey: 'schedules.repeat.monthly' },
  { value: 'custom', labelKey: 'schedules.repeat.custom' }
]

const WEEKDAYS: LabelKey[] = [
  'schedules.weekday.sun',
  'schedules.weekday.mon',
  'schedules.weekday.tue',
  'schedules.weekday.wed',
  'schedules.weekday.thu',
  'schedules.weekday.fri',
  'schedules.weekday.sat'
]

function NumberField({
  name,
  value,
  min,
  max,
  onChange
}: {
  name: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}): React.JSX.Element {
  return (
    <Row className="justify-between">
      <span className="text-sm">{name}</span>
      <Input
        type="number"
        min={min}
        max={max}
        value={value}
        aria-label={name}
        className="w-20"
        onChange={(event) => {
          const next = Number(event.target.value)
          if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)))
        }}
      />
    </Row>
  )
}

function timeValue(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

function TimeField({
  value,
  onChange
}: {
  value: string
  onChange: (hour: number, minute: number) => void
}): React.JSX.Element {
  return (
    <Row className="justify-between">
      <span className="text-sm">{label('schedules.builder.time')}</span>
      <Input
        type="time"
        value={value}
        aria-label={label('schedules.builder.time')}
        className="w-28"
        onChange={(event) => {
          const [hour, minute] = event.target.value.split(':').map(Number)
          if (Number.isFinite(hour) && Number.isFinite(minute)) onChange(hour, minute)
        }}
      />
    </Row>
  )
}

function ToggleChips({
  name,
  options,
  selected,
  onToggle
}: {
  name: string
  options: { value: number; label: string }[]
  selected: number[]
  onToggle: (value: number) => void
}): React.JSX.Element {
  return (
    <div role="group" aria-label={name} className="flex flex-wrap gap-1">
      {options.map((option) => {
        const active = selected.includes(option.value)
        return (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={active ? 'secondary' : 'outline'}
            aria-pressed={active}
            onClick={() => onToggle(option.value)}
          >
            {option.label}
          </Button>
        )
      })}
    </div>
  )
}

function WeeklyDays({
  selected,
  onChange
}: {
  selected: number[]
  onChange: (weekdays: number[]) => void
}): React.JSX.Element {
  return (
    <ToggleChips
      name={label('schedules.builder.weekdays')}
      options={WEEKDAYS.map((key, index) => ({ value: index, label: label(key) }))}
      selected={selected}
      onToggle={(weekday) =>
        onChange(
          selected.includes(weekday)
            ? selected.filter((day) => day !== weekday)
            : [...selected, weekday]
        )
      }
    />
  )
}

function MonthlyDays({
  selected,
  onChange
}: {
  selected: number[]
  onChange: (days: number[]) => void
}): React.JSX.Element {
  return (
    <ToggleChips
      name={label('schedules.builder.days')}
      options={Array.from({ length: 28 }, (_, index) => ({
        value: index + 1,
        label: String(index + 1)
      }))}
      selected={selected}
      onToggle={(day) =>
        onChange(
          selected.includes(day) ? selected.filter((item) => item !== day) : [...selected, day]
        )
      }
    />
  )
}

/** The fields for one repeat shape, or the raw expression for custom. */
function BuilderInputs({
  kind,
  shape,
  cron,
  preview,
  onChange,
  onRaw
}: {
  kind: CronKind
  shape: CronShape
  cron: string
  preview: CronPreviewState
  onChange: (shape: CronShape) => void
  onRaw: (cron: string) => void
}): React.JSX.Element {
  const showTime =
    kind === 'daily' || kind === 'weekdays' || kind === 'weekly' || kind === 'monthly'
  return (
    <>
      {kind === 'minutes' ? (
        <NumberField
          name={label('schedules.builder.every')}
          value={shape.every}
          min={1}
          max={59}
          onChange={(every) => onChange({ ...shape, every })}
        />
      ) : null}
      {kind === 'hours' ? (
        <>
          <NumberField
            name={label('schedules.builder.everyHours')}
            value={shape.every}
            min={1}
            max={23}
            onChange={(every) => onChange({ ...shape, every })}
          />
          <NumberField
            name={label('schedules.builder.atMinute')}
            value={shape.minute}
            min={0}
            max={59}
            onChange={(minute) => onChange({ ...shape, minute })}
          />
        </>
      ) : null}
      {kind === 'hourly' ? (
        <NumberField
          name={label('schedules.builder.atMinute')}
          value={shape.minute}
          min={0}
          max={59}
          onChange={(minute) => onChange({ ...shape, minute })}
        />
      ) : null}
      {showTime ? (
        <TimeField
          value={timeValue(shape.hour, shape.minute)}
          onChange={(hour, minute) => onChange({ ...shape, hour, minute })}
        />
      ) : null}
      {kind === 'weekly' ? (
        <WeeklyDays
          selected={shape.weekdays}
          onChange={(weekdays) => onChange({ ...shape, weekdays })}
        />
      ) : null}
      {kind === 'monthly' ? (
        <MonthlyDays selected={shape.days} onChange={(days) => onChange({ ...shape, days })} />
      ) : null}
      {kind === 'custom' ? (
        <Input
          value={cron}
          className="font-mono"
          aria-label={label('schedules.form.cron')}
          aria-invalid={preview.kind === 'invalid'}
          aria-describedby={preview.kind === 'invalid' ? `${HINT_ID} ${ERROR_ID}` : HINT_ID}
          onChange={(event) => onRaw(event.target.value)}
        />
      ) : (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm">{summarizeCron(cron)}</span>
          <span className="font-mono text-xs text-muted-foreground">{cron}</span>
        </div>
      )}
    </>
  )
}

/** Human-friendly repeat controls that still produce one five-field cron. */
export function CronBuilderField({
  kind,
  shape,
  cron,
  preview,
  now,
  onKind,
  onChange,
  onRaw
}: {
  kind: CronKind
  shape: CronShape
  cron: string
  preview: CronPreviewState
  now: number
  onKind: (kind: CronKind) => void
  onChange: (shape: CronShape) => void
  onRaw: (cron: string) => void
}): React.JSX.Element {
  return (
    <LabeledField label={label('schedules.form.repeat')}>
      <EnumSelect
        value={kind}
        options={KIND_OPTIONS.map((option) => ({
          value: option.value,
          label: label(option.labelKey)
        }))}
        ariaLabel={label('schedules.form.repeat')}
        onChange={onKind}
        className="w-full"
      />

      <BuilderInputs
        kind={kind}
        shape={shape}
        cron={cron}
        preview={preview}
        onChange={onChange}
        onRaw={onRaw}
      />

      <p id={HINT_ID} className="text-xs text-muted-foreground">
        {label('schedules.form.cronHint')}
      </p>
      <div aria-live="polite">
        {preview.kind === 'invalid' ? (
          <div id={ERROR_ID}>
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
