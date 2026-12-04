import { label } from '../../../../shared/labels'

/** The shapes the human-friendly cron builder can produce. */
export type CronKind =
  'minutes' | 'hours' | 'hourly' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'custom'

/** A structured cron expression; only the fields for `kind` are meaningful. */
export interface CronShape {
  kind: CronKind
  every: number
  minute: number
  hour: number
  weekdays: number[]
  days: number[]
  raw: string
}

const DEFAULTS = {
  every: 15,
  minute: 0,
  hour: 9,
  weekdays: [1] as number[],
  days: [1] as number[]
}

function bounded(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback
}

function list(value: string, min: number, max: number): number[] {
  const values = value
    .split(',')
    .map(Number)
    .filter((item) => Number.isInteger(item) && item >= min && item <= max)
  return values.length > 0 ? [...new Set(values)].sort((a, b) => a - b) : []
}

/** Read an exact builder shape from a cron expression, or mark it custom. */
export function parseCron(cron: string): CronShape {
  const value = cron.trim()
  const custom: CronShape = { kind: 'custom', ...DEFAULTS, raw: value }
  const everyMinutes = value.match(/^\*\/(\d{1,2}) \* \* \* \*$/)
  if (everyMinutes) {
    return { ...custom, kind: 'minutes', every: bounded(everyMinutes[1], 15, 1, 59) }
  }
  const everyHours = value.match(/^(\d{1,2}) \*\/(\d{1,2}) \* \* \*$/)
  if (everyHours) {
    return {
      ...custom,
      kind: 'hours',
      minute: bounded(everyHours[1], 0, 0, 59),
      every: bounded(everyHours[2], 6, 1, 23)
    }
  }
  const hourly = value.match(/^(\d{1,2}) \* \* \* \*$/)
  if (hourly) {
    return { ...custom, kind: 'hourly', minute: bounded(hourly[1], 0, 0, 59) }
  }
  const daily = value.match(/^(\d{1,2}) (\d{1,2}) \* \* \*$/)
  if (daily) {
    return {
      ...custom,
      kind: 'daily',
      minute: bounded(daily[1], 0, 0, 59),
      hour: bounded(daily[2], 9, 0, 23)
    }
  }
  const weekdays = value.match(/^(\d{1,2}) (\d{1,2}) \* \* 1-5$/)
  if (weekdays) {
    return {
      ...custom,
      kind: 'weekdays',
      minute: bounded(weekdays[1], 0, 0, 59),
      hour: bounded(weekdays[2], 9, 0, 23)
    }
  }
  const weekly = value.match(/^(\d{1,2}) (\d{1,2}) \* \* ([\d,]+)$/)
  if (weekly) {
    const days = list(weekly[3], 0, 6)
    if (days.length > 0) {
      return {
        ...custom,
        kind: 'weekly',
        minute: bounded(weekly[1], 0, 0, 59),
        hour: bounded(weekly[2], 9, 0, 23),
        weekdays: days
      }
    }
  }
  const monthly = value.match(/^(\d{1,2}) (\d{1,2}) ([\d,]+) \* \*$/)
  if (monthly) {
    const days = list(monthly[3], 1, 28)
    if (days.length > 0) {
      return {
        ...custom,
        kind: 'monthly',
        minute: bounded(monthly[1], 0, 0, 59),
        hour: bounded(monthly[2], 9, 0, 23),
        days
      }
    }
  }
  return custom
}

function uniqueSorted(values: number[], min: number, max: number, fallback: number[]): number[] {
  const kept = [...new Set(values)]
    .filter((value) => value >= min && value <= max)
    .sort((a, b) => a - b)
  return kept.length > 0 ? kept : fallback
}

/** Write the cron expression for a structured shape. */
export function buildCron(shape: CronShape): string {
  const minute = Math.min(59, Math.max(0, Math.round(shape.minute)))
  const hour = Math.min(23, Math.max(0, Math.round(shape.hour)))
  switch (shape.kind) {
    case 'minutes':
      return `*/${Math.min(59, Math.max(1, Math.round(shape.every)))} * * * *`
    case 'hours':
      return `${minute} */${Math.min(23, Math.max(1, Math.round(shape.every)))} * * *`
    case 'hourly':
      return `${minute} * * * *`
    case 'daily':
      return `${minute} ${hour} * * *`
    case 'weekdays':
      return `${minute} ${hour} * * 1-5`
    case 'weekly':
      return `${minute} ${hour} * * ${uniqueSorted(shape.weekdays, 0, 6, [1]).join(',')}`
    case 'monthly':
      return `${minute} ${hour} ${uniqueSorted(shape.days, 1, 28, [1]).join(',')} * *`
    case 'custom':
      return shape.raw.trim()
  }
}

/** A sensible value for a newly selected repeat shape, keeping the time. */
export function shapeForKind(kind: CronKind, from: CronShape): CronShape {
  const base = { ...from, kind, raw: from.raw }
  switch (kind) {
    case 'minutes':
      return { ...base, every: from.kind === 'minutes' ? from.every : 15 }
    case 'hours':
      return {
        ...base,
        every: from.kind === 'hours' ? from.every : 6,
        minute: from.kind === 'custom' ? 0 : from.minute
      }
    case 'hourly':
      return { ...base, minute: from.kind === 'custom' ? 0 : from.minute }
    case 'daily':
    case 'weekdays':
      return {
        ...base,
        minute: from.kind === 'custom' ? 0 : from.minute,
        hour: from.kind === 'custom' ? 9 : from.hour
      }
    case 'weekly':
      return {
        ...base,
        minute: from.kind === 'custom' ? 0 : from.minute,
        hour: from.kind === 'custom' ? 9 : from.hour,
        weekdays: from.kind === 'weekly' ? from.weekdays : [1]
      }
    case 'monthly':
      return {
        ...base,
        minute: from.kind === 'custom' ? 0 : from.minute,
        hour: from.kind === 'custom' ? 9 : from.hour,
        days: from.kind === 'monthly' ? from.days : [1]
      }
    case 'custom':
      return { ...base, raw: from.raw }
  }
}

const WEEKDAY_KEYS = [
  'schedules.weekday.sun',
  'schedules.weekday.mon',
  'schedules.weekday.tue',
  'schedules.weekday.wed',
  'schedules.weekday.thu',
  'schedules.weekday.fri',
  'schedules.weekday.sat'
] as const

function clock(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/** A plain-language summary of a cron, or the raw expression for custom. */
export function summarizeCron(cron: string): string {
  const shape = parseCron(cron)
  switch (shape.kind) {
    case 'minutes':
      return label('schedules.summary.everyMinutes', { count: shape.every })
    case 'hours':
      return label('schedules.summary.everyHours', {
        count: shape.every,
        minute: String(shape.minute).padStart(2, '0')
      })
    case 'hourly':
      return label('schedules.summary.hourly', { minute: String(shape.minute).padStart(2, '0') })
    case 'daily':
      return label('schedules.summary.daily', { time: clock(shape.hour, shape.minute) })
    case 'weekdays':
      return label('schedules.summary.weekdays', { time: clock(shape.hour, shape.minute) })
    case 'weekly': {
      const names = shape.weekdays.map((day) => label(WEEKDAY_KEYS[day] ?? WEEKDAY_KEYS[0]))
      return names.length === 1
        ? label('schedules.summary.weeklyOne', {
            day: names[0],
            time: clock(shape.hour, shape.minute)
          })
        : label('schedules.summary.weekly', {
            days: names.join(', '),
            time: clock(shape.hour, shape.minute)
          })
    }
    case 'monthly':
      return shape.days.length === 1
        ? label('schedules.summary.monthlyOne', {
            day: String(shape.days[0]),
            time: clock(shape.hour, shape.minute)
          })
        : label('schedules.summary.monthly', {
            days: shape.days.join(', '),
            time: clock(shape.hour, shape.minute)
          })
    case 'custom':
      return cron.trim()
  }
}
