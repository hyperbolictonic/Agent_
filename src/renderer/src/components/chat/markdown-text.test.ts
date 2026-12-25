import { describe, expect, it } from 'vitest'
import { isLabelText, isQuestionText, markdownText } from './markdown-text'

describe('markdownText', () => {
  it('collects text through nested inline elements', () => {
    const node = {
      type: 'element',
      tagName: 'p',
      children: [
        { type: 'text', value: 'Run ' },
        {
          type: 'element',
          tagName: 'code',
          children: [{ type: 'text', value: 'pnpm gates' }]
        },
        { type: 'text', value: ' now.' }
      ]
    }
    expect(markdownText(node)).toBe('Run pnpm gates now.')
  })

  it('turns a hard break into a newline and tolerates junk', () => {
    const node = {
      type: 'element',
      tagName: 'p',
      children: [
        { type: 'text', value: 'First' },
        { type: 'element', tagName: 'br' },
        { type: 'text', value: 'Second' }
      ]
    }
    expect(markdownText(node)).toBe('First\nSecond')
    expect(markdownText(null)).toBe('')
    expect(markdownText(42)).toBe('')
  })
})

describe('isLabelText', () => {
  it('recognises standalone section labels', () => {
    expect(isLabelText('What landed:')).toBe(true)
    expect(isLabelText('Still manual (installer doesn\u2019t own these files):')).toBe(true)
  })

  it('rejects sentences, empty text and long paragraphs', () => {
    expect(isLabelText('Doctor check: kit 125 files.')).toBe(false)
    expect(isLabelText(':')).toBe(false)
    expect(isLabelText('It is done')).toBe(false)
    expect(isLabelText(`${'x'.repeat(81)}:`)).toBe(false)
  })
})

describe('isQuestionText', () => {
  it('detects a paragraph that ends on a question', () => {
    expect(isQuestionText('Want me to paste the AGENTS.md block now?')).toBe(true)
    expect(isQuestionText('  Which option?  ')).toBe(true)
  })

  it('rejects statements and lone punctuation', () => {
    expect(isQuestionText('Done.')).toBe(false)
    expect(isQuestionText('?')).toBe(false)
  })
})
