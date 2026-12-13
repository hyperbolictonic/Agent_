/**
 * The marker that tells the model who wrote the last reply. Assistant messages
 * carry their `agent`, but the runtime does not put that into the model's context,
 * so a specialist turn is otherwise indistinguishable from the lead's.
 *
 * It rides on the next user message: the only channel that reaches the model
 * without starting a run of its own. The transcript keeps it; `stripAgentContext`
 * removes it before the user sees their own message.
 */
const OPEN = '[agent-context: '
const CLOSE = '] '
const END = '\n\n'

/** Prefix a message with the agent that wrote the reply before it. */
export function withAgentContext(text: string, agent: string): string {
  return (
    `${OPEN}${agent}${CLOSE}` +
    `The assistant reply immediately before this message was written by ${agent}, ` +
    `a specialist agent, not by you.${END}${text}`
  )
}

/** The user's text without the marker, or the text unchanged when there is none. */
export function stripAgentContext(text: string): string {
  const match = /^\[agent-context: [^\]]+\] [^\n]*\n\n/.exec(text)
  return match ? text.slice(match[0].length) : text
}
