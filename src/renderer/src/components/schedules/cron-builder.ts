/** The shapes the human-friendly cron builder can produce. */
export type CronKind = 'minutes' | 'hourly' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'custom'

/** A structured cron expression; only the fields for `kind` are meaningful. */
export interface CronShape {
  kind: CronKind
  every: number
  minute: number
  hour: number
  weekday: number
  day: number
  raw: string
}

const DEFAULTS: Omit<CronShape, 'kind' | 'raw'> = {
  every: 15,
  minute: 0,
  hour: 9,
  weekday: 1,
  day: 1
}

function number(value: string | undefined, fallback: number, max: number): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= max ? parsed : fallback
}

/** Read an exact builder shape from a cron expression, or mark it custom. */
export function parseCron(cron: string): CronShape {
  const value = cron.trim()
  const custom: CronShape = { kind: 'custom', ...DEFAULTS, raw: value }
  const every = value.match(/^\*\/(\d{1,2}) \* \* \* \*$/)
  if (every) {
    return { ...custom, kind: 'minutes', every: number(every[1], 15, 59) || 15 }
  }
  const hourly = value.match(/^(\d{1,2}) \* \* \* \*$/)
  if (hourly) {
    return { ...custom, kind: 'hourly', minute: number(hourly[1], 0, 59) }
  }
  const daily = value.match(/^(\d{1,2}) (\d{1,2}) \* \* \*$/)
  if (daily) {
    return {
      ...custom,
      kind: 'daily',
      minute: number(daily[1], 0, 59),
      hour: number(daily[2], 9, 23)
    }
  }
  const weekdays = value.match(/^(\d{1,2}) (\d{1,2}) \* \* 1-5$/)
  if (weekdays) {
    return {
      ...custom,
      kind: 'weekdays',
      minute: number(weekdays[1], 0, 59),
      hour: number(weekdays[2], 9, 23)
    }
  }
  const weekly = value.match(/^(\d{1,2}) (\d{1,2}) \* \* ([0-6])$/)
  if (weekly) {
    return {
      ...custom,
      kind: 'weekly',
      minute: number(weekly[1], 0, 59),
      hour: number(weekly[2], 9, 23),
      weekday: Number(weekly[3])
    }
  }
  const monthly = value.match(/^(\d{1,2}) (\d{1,2}) (\d{1,2}) \* \*$/)
  if (monthly) {
    return {
      ...custom,
      kind: 'monthly',
      minute: number(monthly[1], 0, 59),
      hour: number(monthly[2], 9, 23),
      day: number(monthly[3], 1, 28) || 1
    }
  }
  return custom
}

/** Write the cron expression for a structured shape. */
export function buildCron(shape: CronShape): string {
  const minute = Math.min(59, Math.max(0, Math.round(shape.minute)))
  const hour = Math.min(23, Math.max(0, Math.round(shape.hour)))
  const weekday = Math.min(6, Math.max(0, Math.round(shape.weekday)))
  const day = Math.min(28, Math.max(1, Math.round(shape.day)))
  switch (shape.kind) {
    case 'minutes':
      return `*/${Math.min(59, Math.max(1, Math.round(shape.every)))} * * * *`
    case 'hourly':
      return `${minute} * * * *`
    case 'daily':
      return `${minute} ${hour} * * *`
    case 'weekdays':
      return `${minute} ${hour} * * 1-5`
    case 'weekly':
      return `${minute} ${hour} * * ${weekday}`
    case 'monthly':
      return `${minute} ${hour} ${day} * *`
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
        weekday: from.kind === 'weekly' ? from.weekday : 1
      }
    case 'monthly':
      return {
        ...base,
        minute: from.kind === 'custom' ? 0 : from.minute,
        hour: from.kind === 'custom' ? 9 : from.hour,
        day: from.kind === 'monthly' ? from.day : 1
      }
    case 'custom':
      return { ...base, raw: from.raw }
  }
}
