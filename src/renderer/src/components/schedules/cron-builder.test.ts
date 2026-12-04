import { describe, expect, it } from 'vitest'
import { buildCron, parseCron, shapeForKind, summarizeCron } from './cron-builder'

describe('parseCron', () => {
  it('reads an every-few-hours expression', () => {
    expect(parseCron('0 */6 * * *')).toMatchObject({ kind: 'hours', minute: 0, every: 6 })
  })

  it('reads every selected weekday', () => {
    expect(parseCron('30 8 * * 1,3,5')).toMatchObject({
      kind: 'weekly',
      minute: 30,
      hour: 8,
      weekdays: [1, 3, 5]
    })
  })

  it('reads every selected day of the month', () => {
    expect(parseCron('0 9 1,15,28 * *')).toMatchObject({
      kind: 'monthly',
      days: [1, 15, 28]
    })
  })

  it('falls back to custom for expressions the builder cannot express', () => {
    expect(parseCron('0 0 1 1 *')).toMatchObject({ kind: 'custom', raw: '0 0 1 1 *' })
  })
})

describe('buildCron', () => {
  it('writes a multi-day week as one comma list', () => {
    const shape = parseCron('0 9 * * 1')
    expect(buildCron({ ...shape, weekdays: [5, 1, 3, 3] })).toBe('0 9 * * 1,3,5')
  })

  it('keeps at least one weekday when every day is cleared', () => {
    expect(buildCron({ ...parseCron('0 9 * * 1'), weekdays: [] })).toBe('0 9 * * 1')
  })

  it('writes a multi-day month as one comma list', () => {
    expect(buildCron({ ...parseCron('0 9 1 * *'), days: [28, 1, 15] })).toBe('0 9 1,15,28 * *')
  })
})

describe('shapeForKind', () => {
  it('keeps the chosen time when switching from daily to weekly', () => {
    expect(shapeForKind('weekly', parseCron('30 8 * * *'))).toMatchObject({
      kind: 'weekly',
      minute: 30,
      hour: 8,
      weekdays: [1]
    })
  })
})

describe('summarizeCron', () => {
  it('names one weekday', () => {
    expect(summarizeCron('0 9 * * 1')).toBe('Every Monday at 09:00')
  })

  it('names several weekdays', () => {
    expect(summarizeCron('0 9 * * 1,3,5')).toBe('Every week on Monday, Wednesday, Friday at 09:00')
  })

  it('names several days of the month', () => {
    expect(summarizeCron('0 9 1,15 * *')).toBe('On days 1, 15 of each month at 09:00')
  })

  it('summarizes every few hours', () => {
    expect(summarizeCron('0 */6 * * *')).toBe('Every 6 hours at :00')
  })

  it('leaves an unexpressible expression raw', () => {
    expect(summarizeCron('0 0 1 1 *')).toBe('0 0 1 1 *')
  })
})
