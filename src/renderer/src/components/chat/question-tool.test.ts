import { describe, expect, it } from 'vitest'
import { toolQuestions } from './question-tool'

describe('toolQuestions', () => {
  it('reads headers, questions and options with descriptions', () => {
    const input = {
      questions: [
        {
          header: 'Which repo?',
          question: 'Which GitHub repo do you mean?',
          options: [
            { label: 'The private one', description: 'Use my local git credentials.' },
            { label: 'Search again' }
          ]
        }
      ]
    }
    expect(toolQuestions(input)).toEqual([
      {
        header: 'Which repo?',
        question: 'Which GitHub repo do you mean?',
        options: [
          { label: 'The private one', description: 'Use my local git credentials.' },
          { label: 'Search again' }
        ]
      }
    ])
  })

  it('falls back to the header when the question text is missing', () => {
    expect(toolQuestions({ questions: [{ header: 'Scope' }] })).toEqual([
      { header: 'Scope', question: 'Scope', options: [] }
    ])
  })

  it('ignores malformed inputs and drops incomplete entries', () => {
    expect(toolQuestions(undefined)).toEqual([])
    expect(toolQuestions('question')).toEqual([])
    expect(toolQuestions({ questions: 'nope' })).toEqual([])
    expect(
      toolQuestions({
        questions: [
          null,
          { question: '   ' },
          { question: 'Real?', options: [{ label: '' }, null] }
        ]
      })
    ).toEqual([{ question: 'Real?', options: [] }])
  })
})
