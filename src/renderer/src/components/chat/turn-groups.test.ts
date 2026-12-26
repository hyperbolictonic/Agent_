import { describe, expect, it } from 'vitest'
import type { ChatTurn, Part } from '../../../../shared/types'
import { awaitingReply, groupTurns } from './turn-groups'
import type { TurnSpeaker } from './turn-speaker'

/** The speaker a turn's `agent` field names, for grouping tests. */
function speakerOf(turn: ChatTurn): TurnSpeaker | undefined {
  if (!turn.agent) return undefined
  return {
    key: `agent:${turn.agent}`,
    kind: 'agent',
    id: turn.agent,
    name: turn.agent,
    color: '#6366f1'
  }
}

/** One text part, so a grouped bubble's turns can be read back in order. */
function text(id: string): Part {
  return { type: 'text', id, text: id, streaming: false }
}

function turn(
  id: string,
  role: ChatTurn['role'],
  agent?: string,
  parts: Part[] = [text(`${id}-part`)]
): ChatTurn {
  return { id, role, createdAt: 0, parts, ...(agent ? { agent } : {}) }
}

describe('groupTurns', () => {
  it('merges consecutive replies from one speaker into one group', () => {
    const turns = [
      turn('msg_ask', 'user'),
      turn('msg_one', 'assistant', 'build'),
      turn('msg_two', 'assistant', 'build'),
      turn('msg_three', 'assistant', 'build')
    ]

    const groups = groupTurns(turns, speakerOf)

    expect(groups).toHaveLength(2)
    expect(groups[1].turns.map((item) => item.id)).toEqual(['msg_one', 'msg_two', 'msg_three'])
    expect(groups[1].turns[0].id).toBe('msg_one')
    expect(groups[1].turns.flatMap((item) => item.parts.map((part) => part.id))).toEqual([
      'msg_one-part',
      'msg_two-part',
      'msg_three-part'
    ])
    expect(groups[1].speaker?.key).toBe('agent:build')
    expect(groups[1].start).toBe(1)
  })

  it('keeps a user turn as its own group and never groups across it', () => {
    const turns = [
      turn('msg_one', 'assistant', 'build'),
      turn('msg_ask', 'user'),
      turn('msg_two', 'assistant', 'build')
    ]

    const groups = groupTurns(turns, speakerOf)

    expect(groups.map((group) => group.turns.map((item) => item.id))).toEqual([
      ['msg_one'],
      ['msg_ask'],
      ['msg_two']
    ])
    expect(groups[1].speaker).toBeUndefined()
  })

  it('starts a new group when a different agent speaks', () => {
    const turns = [
      turn('msg_one', 'assistant', 'build'),
      turn('msg_two', 'assistant', 'build'),
      turn('msg_three', 'assistant', 'plan'),
      turn('msg_four', 'assistant', 'plan')
    ]

    const groups = groupTurns(turns, speakerOf)

    expect(groups.map((group) => group.speaker?.id)).toEqual(['build', 'plan'])
    expect(groups.map((group) => group.turns[0].id)).toEqual(['msg_one', 'msg_three'])
    expect(groups[1].start).toBe(2)
  })

  it('collapses replies whose speaker cannot be resolved', () => {
    const groups = groupTurns(
      [turn('msg_one', 'assistant'), turn('msg_two', 'assistant')],
      speakerOf
    )

    expect(groups).toHaveLength(1)
    expect(groups[0].speaker).toBeUndefined()
  })

  it('returns no groups for an empty transcript', () => {
    expect(groupTurns([], speakerOf)).toEqual([])
  })

  it('leaves the transcript untouched, so grouping twice gives the same groups', () => {
    const turns = [turn('msg_one', 'assistant', 'build'), turn('msg_two', 'assistant', 'build')]

    const first = groupTurns(turns, speakerOf)
    const second = groupTurns(turns, speakerOf)

    expect(first[0].turns.map((item) => item.id)).toEqual(['msg_one', 'msg_two'])
    expect(second[0].turns.map((item) => item.id)).toEqual(['msg_one', 'msg_two'])
    expect(turns[0].parts).toHaveLength(1)
    expect(first[0].turns[0]).toBe(turns[0])
  })
})

describe('awaitingReply', () => {
  it('is true until the assistant has started a turn after the user', () => {
    expect(awaitingReply([])).toBe(true)
    expect(awaitingReply([turn('msg_ask', 'user')])).toBe(true)
    expect(awaitingReply([turn('msg_ask', 'user'), turn('msg_reply', 'assistant', 'build')])).toBe(
      false
    )
    expect(
      awaitingReply([
        turn('msg_reply', 'assistant', 'build'),
        turn('msg_ask', 'user')
      ])
    ).toBe(true)
  })
})
