import { describe, expect, it } from 'vitest'
import type { ChatTurn, Part } from '../../../../shared/types'
import { findDelegationTurn } from './delegation-anchor'

const CHILD = 'ses_d944ffaffffeKrQc8rN9z3qYIe'
const OTHER = 'ses_aaaabbbbccccDdddEeeeFfffGggg'

/** A `subagent` tool part whose output is the real spawn notice. */
function spawn(output: unknown, name = 'subagent'): Part {
  return {
    type: 'tool',
    id: `tool-${name}`,
    name,
    status: 'completed',
    output: output as unknown as string | undefined
  }
}

function turn(id: string, parts: Part[]): ChatTurn {
  return { id, role: 'assistant', createdAt: 0, parts }
}

function notice(childID: string): string {
  return `The subagent is working in the background (sessionID: ${childID}). You will receive a <subagent> message when it finishes.`
}

describe('findDelegationTurn', () => {
  it('returns the turn whose subagent output names the child id', () => {
    const turns = [
      turn('msg_user', [{ type: 'text', id: 't1', text: 'delegate this', streaming: false }]),
      turn('msg_spawn', [spawn(notice(CHILD))]),
      turn('msg_after', [{ type: 'text', id: 't2', text: 'done', streaming: false }])
    ]
    expect(findDelegationTurn(turns, CHILD)).toBe('msg_spawn')
  })

  it('returns null when no turn carries a subagent part', () => {
    const turns = [
      turn('msg_one', [{ type: 'text', id: 't1', text: CHILD, streaming: false }]),
      turn('msg_two', [spawn(notice(CHILD), 'bash')])
    ]
    expect(findDelegationTurn(turns, CHILD)).toBeNull()
  })

  it('ignores a subagent output that names a different session', () => {
    const turns = [turn('msg_spawn', [spawn(notice(OTHER))])]
    expect(findDelegationTurn(turns, CHILD)).toBeNull()
  })

  it('ignores a subagent part whose output is not a string', () => {
    const turns = [
      turn('msg_spawn', [spawn(undefined)]),
      turn('msg_second', [spawn({ sessionID: CHILD })]),
      turn('msg_third', [spawn(42)])
    ]
    expect(findDelegationTurn(turns, CHILD)).toBeNull()
  })

  it('returns the first match in transcript order', () => {
    const turns = [
      turn('msg_first', [spawn(notice(CHILD))]),
      turn('msg_second', [spawn(notice(CHILD))])
    ]
    expect(findDelegationTurn(turns, CHILD)).toBe('msg_first')
  })

  it('does not match an id that only appears as a title or input', () => {
    const turns = [
      turn('msg_titled', [
        { type: 'text', id: 't1', text: `Delegating ${CHILD}`, streaming: false },
        {
          type: 'tool',
          id: 'tool-input',
          name: 'subagent',
          status: 'completed',
          input: { description: CHILD },
          output: `Working in the background (sessionID: ${OTHER}).`
        }
      ])
    ]
    expect(findDelegationTurn(turns, CHILD)).toBeNull()
  })

  it('does not match a longer session id that contains the child id', () => {
    const turns = [turn('msg_spawn', [spawn(notice(`${CHILD}Zx`))])]
    expect(findDelegationTurn(turns, CHILD)).toBeNull()
  })

  it('returns null for an empty transcript or an empty id', () => {
    expect(findDelegationTurn([], CHILD)).toBeNull()
    expect(findDelegationTurn([turn('msg_spawn', [spawn(notice(CHILD))])], '')).toBeNull()
  })
})
