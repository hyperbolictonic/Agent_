import { describe, expect, it } from 'vitest'
import { parseChanges } from './status'

describe('parseChanges', () => {
  it('maps porcelain codes onto the change words', () => {
    const output = [
      ' M src/main.ts',
      'A  new file.ts',
      ' D gone.ts',
      '?? notes.md',
      'R  old.ts -> renamed.ts',
      'UU conflict.ts'
    ].join('\n')

    expect(parseChanges(output)).toEqual([
      { path: 'conflict.ts', status: 'conflicted' },
      { path: 'gone.ts', status: 'deleted' },
      { path: 'new file.ts', status: 'added' },
      { path: 'notes.md', status: 'untracked' },
      { path: 'renamed.ts', status: 'renamed' },
      { path: 'src/main.ts', status: 'modified' }
    ])
  })

  it('decodes paths git quoted because of spaces or unicode', () => {
    const output = [' M "diff test.txt"', '?? "caf\\303\\251.txt"'].join('\n')

    expect(parseChanges(output)).toEqual([
      { path: 'café.txt', status: 'untracked' },
      { path: 'diff test.txt', status: 'modified' }
    ])
  })

  it('ignores blank output', () => {
    expect(parseChanges('')).toEqual([])
  })
})
