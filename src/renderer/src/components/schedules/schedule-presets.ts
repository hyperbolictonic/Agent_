import { label, type LabelKey } from '../../../../shared/labels'

/** The cadence shortcuts the form offers; Custom keeps whatever was typed. */
export type SchedulePresetID = 'quarterHour' | 'hourly' | 'daily' | 'weekdays' | 'weekly' | 'custom'
/** One preset: its form value, exact cron expression, and label key. */
export interface SchedulePreset {
  id: SchedulePresetID
  /** The cron the preset writes, or null when it is Custom. */
  cron: string | null
  labelKey: LabelKey
}

/** The preset table in menu order; Custom is last and matches nothing. */
export const SCHEDULE_PRESETS: readonly SchedulePreset[] = [
  { id: 'quarterHour', cron: '*/15 * * * *', labelKey: 'schedules.preset.quarterHour' },
  { id: 'hourly', cron: '0 * * * *', labelKey: 'schedules.preset.hourly' },
  { id: 'daily', cron: '0 9 * * *', labelKey: 'schedules.preset.daily' },
  { id: 'weekdays', cron: '0 9 * * 1-5', labelKey: 'schedules.preset.weekdays' },
  { id: 'weekly', cron: '0 9 * * 1', labelKey: 'schedules.preset.weekly' },
  { id: 'custom', cron: null, labelKey: 'schedules.preset.custom' }
]

/** The cron a fresh schedule starts from: Hourly. */
export const DEFAULT_CRON = '0 * * * *'

/** The preset whose expression is exactly this one, else Custom. */
export function presetForCron(cron: string): SchedulePreset {
  const exact = SCHEDULE_PRESETS.find((preset) => preset.cron === cron)
  return exact ?? SCHEDULE_PRESETS[SCHEDULE_PRESETS.length - 1]
}

/** The preset label when the expression is an exact preset, else null. */
export function presetLabelFor(cron: string): string | null {
  const preset = SCHEDULE_PRESETS.find((item) => item.cron === cron)
  return preset ? label(preset.labelKey) : null
}
