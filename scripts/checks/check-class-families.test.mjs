/** Unit tests for the near-duplicate className family gate. */

import { describe, expect, it } from 'vitest'

import {
  countFamilies,
  familiesIn,
  familyOf,
  familyToken,
  repeatedFamilies
} from './check-class-families.mjs'

describe('familyToken', () => {
  it('drops an opacity suffix but keeps the rest of the token', () => {
    expect(familyToken('border-border/60')).toBe('border-border')
    expect(familyToken('bg-muted/40')).toBe('bg-muted')
    expect(familyToken('text-sm')).toBe('text-sm')
  })
})

describe('familyOf', () => {
  it('sorts tokens and normalises opacity variants into one family', () => {
    expect(familyOf('border-border/60 bg-muted p-3')).toBe('bg-muted border-border p-3')
    expect(familyOf('bg-muted/40 border-border p-3')).toBe('bg-muted border-border p-3')
  })
})

describe('familiesIn and countFamilies', () => {
  it('counts the same family across files', () => {
    const first = 'const a = <div className="bg-muted border-border p-3" />'
    const second = 'const b = <div className="p-3 border-border/60 bg-muted/40" />'
    expect(familiesIn(first)).toHaveLength(1)
    const counts = countFamilies([
      { file: 'a.tsx', source: first },
      { file: 'b.tsx', source: second }
    ])
    expect(counts.get('bg-muted border-border p-3')?.count).toBe(2)
  })

  it('reports only families at the threshold', () => {
    const repeated = repeatedFamilies(
      new Map([
        ['a b', { count: 3, file: 'x.tsx', line: 1 }],
        ['c d', { count: 2, file: 'y.tsx', line: 1 }]
      ])
    )
    expect(repeated.map(([family]) => family)).toEqual(['a b'])
  })
})
