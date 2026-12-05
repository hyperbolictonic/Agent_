import { useEffect, useState } from 'react'

/** Locale steps for relative formatting, smallest first. */
const DIVISIONS: readonly { amount: number; unit: Intl.RelativeTimeFormatUnit }[] = [
  { amount: 1_000, unit: 'second' },
  { amount: 60_000, unit: 'minute' },
  { amount: 3_600_000, unit: 'hour' },
  { amount: 86_400_000, unit: 'day' },
  { amount: 604_800_000, unit: 'week' },
  { amount: 2_629_800_000, unit: 'month' },
  { amount: 31_557_600_000, unit: 'year' }
]

const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

/** "in 5 minutes" / "2 hours ago" in the user's locale, from platform APIs only. */
export function relativeTime(timestamp: number, now: number): string {
  // `now` is only a re-render tick; read the real clock so a run recorded a
  // moment ago is never described as being in the future.
  const duration = timestamp - Math.max(now, Date.now())
  const division =
    [...DIVISIONS].reverse().find((item) => Math.abs(duration) >= item.amount) ?? DIVISIONS[0]
  return relativeFormat.format(Math.round(duration / division.amount), division.unit)
}

/**
 * The current wall clock, refreshed on an interval so relative times stay
 * fresh while a view is mounted.
 */
export function useNow(intervalMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}
