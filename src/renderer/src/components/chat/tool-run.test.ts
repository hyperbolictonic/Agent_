import { describe, expect, it } from 'vitest'
import type { Part, ToolPart } from '../../../../shared/types'
import { groupToolRuns, isStandaloneTool, toolRunSummary } from './tool-run'

function tool(id: string, name: string, extra: Partial<ToolPart> = {}): ToolPart {
  return { type: 'tool', id, name, status: 'completed', ...extra }
}

describe('groupToolRuns', () => {
  it('folds consecutive tools into one run and breaks on text and reasoning', () => {
    const parts: Part[] = [
      { type: 'reasoning', id: 'r1', text: 'think', streaming: false },
      tool('t1', 'shell'),
      tool('t2', 'read'),
      { type: 'text', id: 'x1', text: 'Done', streaming: false },
      tool('t3', 'edit'),
      tool('t4', 'edit')
    ]
    const groups = groupToolRuns(parts)
    expect(groups.map((group) => group.kind)).toEqual(['part', 'tools', 'part', 'tools'])
    expect(groups[1]).toMatchObject({ kind: 'tools', parts: [{ id: 't1' }, { id: 't2' }] })
    expect(groups[3]).toMatchObject({ kind: 'tools', parts: [{ id: 't3' }, { id: 't4' }] })
  })

  it('keeps question cards and image tools visible and breaks the run around them', () => {
    const question = tool('q1', 'question', {
      input: { questions: [{ question: 'Which one?' }] }
    })
    const image = tool('i1', 'generate', { images: [{ src: 'data:image/png;base64,AA' }] })
    const groups = groupToolRuns([tool('t1', 'shell'), question, tool('t2', 'read'), image])
    expect(groups.map((group) => group.kind)).toEqual(['tools', 'part', 'tools', 'part'])
    expect(isStandaloneTool(question)).toBe(true)
    expect(isStandaloneTool(image)).toBe(true)
    expect(isStandaloneTool(tool('t3', 'shell'))).toBe(false)
  })

  it('treats a malformed question tool as an ordinary tool', () => {
    expect(isStandaloneTool(tool('q2', 'question', { input: {} }))).toBe(false)
  })
})

describe('toolRunSummary', () => {
  it('lists tool names once with a count when repeated', () => {
    expect(
      toolRunSummary([
        tool('1', 'shell'),
        tool('2', 'read'),
        tool('3', 'shell'),
        tool('4', 'shell')
      ])
    ).toBe('shell ×3, read')
    expect(toolRunSummary([tool('1', 'edit')])).toBe('edit')
  })
})
