import { describe, expect, it } from 'vitest'
import { assertCron, nextRunAfter } from './cron'

describe('cron expressions', () => {
  it('accepts the five-field presets the form offers', () => {
    for (const expression of [
      '*/15 * * * *',
      '0 * * * *',
      '0 9 * * *',
      '0 9 * * 1-5',
      '0 9 * * 1'
    ]) {
      expect(() => assertCron(expression)).not.toThrow()
    }
  })

  it('refuses seconds, malformed, and empty expressions', () => {
    for (const expression of ['0 9 * * * *', 'not a cron', '', '61 * * * *']) {
      expect(() => assertCron(expression)).toThrow(/five-field/)
    }
  })

  it('finds the next quarter hour after the current minute', () => {
    const from = new Date(2026, 11, 4, 10, 7, 0).getTime()
    const next = nextRunAfter('*/15 * * * *', from)
    expect(next).not.toBeNull()
    const date = new Date(next as number)
    expect(date.getHours()).toBe(10)
    expect(date.getMinutes()).toBe(15)
  })

  it('rolls a daily schedule to tomorrow once today has passed', () => {
    const from = new Date(2026, 11, 4, 10, 0, 0).getTime()
    const next = nextRunAfter('0 9 * * *', from)
    expect(next).not.toBeNull()
    const date = new Date(next as number)
    expect(date.getDate()).toBe(5)
    expect(date.getHours()).toBe(9)
    expect(date.getMinutes()).toBe(0)
  })
})
