import { describe, expect, it } from 'vitest'
import { actionsFor, canAutoComment, FILE_ACTIONS } from './file-action'

describe('file actions', () => {
  it('offers review, explain and document in that order', () => {
    expect(FILE_ACTIONS.map((action) => action.id)).toEqual(['review', 'explain', 'document'])
  })

  it('names the file in every instruction', () => {
    for (const action of FILE_ACTIONS) {
      expect(action.prompt('src/main/index.ts')).toContain('`src/main/index.ts`')
    }
  })

  it('keeps review read-only and document behaviour-preserving', () => {
    const review = FILE_ACTIONS.find((action) => action.id === 'review')
    const document = FILE_ACTIONS.find((action) => action.id === 'document')
    expect(review?.prompt('a.ts')).toMatch(/Do not change files/)
    expect(document?.prompt('a.ts')).toMatch(/without changing behaviour/)
  })
})

describe('auto-comment availability', () => {
  it('is offered for code and scripts', () => {
    expect(canAutoComment('typescript')).toBe(true)
    expect(canAutoComment('python')).toBe(true)
    expect(canAutoComment('bash')).toBe(true)
    expect(canAutoComment('yaml')).toBe(true)
    expect(actionsFor('typescript').map((action) => action.id)).toEqual([
      'review',
      'explain',
      'document'
    ])
  })

  it('stays away from prose, data and diffs', () => {
    expect(canAutoComment('markdown')).toBe(false)
    expect(canAutoComment('json')).toBe(false)
    expect(canAutoComment('diff')).toBe(false)
    expect(canAutoComment(null)).toBe(false)
    expect(actionsFor('markdown').map((action) => action.id)).toEqual(['review', 'explain'])
    expect(actionsFor(null).map((action) => action.id)).toEqual(['review', 'explain'])
  })
})
