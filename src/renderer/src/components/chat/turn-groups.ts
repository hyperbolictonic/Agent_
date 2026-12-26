import type { ChatTurn } from '../../../../shared/types'
import type { TurnSpeaker } from './turn-speaker'

/** The turns one chat bubble shows. */
export interface TurnGroup {
  /** The group's first turn, as an index into the transcript it came from. */
  start: number
  /** The turns the bubble shows, in transcript order; never empty. */
  turns: ChatTurn[]
  /** Who speaks the bubble, resolved once from its first turn. */
  speaker?: TurnSpeaker
}

/** Whether the transcript ends on the user's message, so a reply is still owed. */
export function awaitingReply(turns: ChatTurn[]): boolean {
  const last = turns[turns.length - 1]
  return last === undefined || last.role === 'user'
}

/** The identity two consecutive assistant turns must share to keep one bubble. */
function speakerKey(speaker: TurnSpeaker | undefined): string | undefined {
  return speaker?.key
}

/**
 * When to use: render a transcript as bubbles instead of one bubble per turn.
 * OpenCode emits one assistant turn per message, but the reader wants one reply
 * from the agent between two human messages, so consecutive assistant turns
 * from the same speaker collapse into a single group. A user turn always stands
 * alone, and a different agent speaking starts a new group so the header under
 * that bubble still names who wrote it.
 *
 * Grouping is render-time only: schedules, usage and delegation keep reading the
 * individual turns. Two assistant turns whose speaker cannot be resolved share
 * the "unknown" key, so an unidentified transcript still collapses rather than
 * scattering one bubble per message.
 *
 * @param turns - the session's turns, in order
 * @param speakerOf - who speaks a turn; only assistant turns are asked
 * @returns one group per bubble, in transcript order
 */
export function groupTurns(
  turns: ChatTurn[],
  speakerOf: (turn: ChatTurn) => TurnSpeaker | undefined
): TurnGroup[] {
  const groups: TurnGroup[] = []
  let open: TurnGroup | null = null

  for (const [index, turn] of turns.entries()) {
    const speaker = turn.role === 'assistant' ? speakerOf(turn) : undefined
    const merges =
      turn.role === 'assistant' &&
      open !== null &&
      open.turns[0].role === 'assistant' &&
      speakerKey(open.speaker) === speakerKey(speaker)
    if (open !== null && merges) {
      open.turns.push(turn)
      continue
    }
    open = {
      start: index,
      turns: [turn],
      ...(speaker ? { speaker } : {})
    }
    groups.push(open)
  }

  return groups
}
