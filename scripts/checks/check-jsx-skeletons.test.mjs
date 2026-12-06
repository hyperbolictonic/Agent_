/** Unit tests for the advisory JSX skeleton duplicate arm. */

import { describe, expect, it } from 'vitest'

import { repeatedSkeletons, skeletonTokens, windowsOf } from './check-jsx-skeletons.mjs'

describe('skeletonTokens', () => {
  it('keeps components and structural tags, ignoring attributes and text', () => {
    const source = `<main className="x"><Header title="Hi" /><section><p>text</p></section></main>`
    expect(skeletonTokens(source)).toEqual(['main', 'Header', 'section'])
  })
})

describe('windowsOf', () => {
  it('emits every fixed-size window in order', () => {
    expect(windowsOf(['A', 'B', 'C', 'D'], 2)).toEqual(['A > B', 'B > C', 'C > D'])
  })
})

describe('repeatedSkeletons', () => {
  it('reports a window shared by two files only once per file', () => {
    const source = '<Header /><section /><footer />'
    const repeated = repeatedSkeletons(
      [
        { file: 'a.tsx', source },
        { file: 'b.tsx', source: `${source}\n${source}` }
      ],
      3
    )
    expect(repeated).toHaveLength(1)
    expect(repeated[0][1]).toEqual(['a.tsx', 'b.tsx'])
  })
})
