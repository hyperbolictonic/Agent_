/** Commands the composer runs itself. */
export type ComposerCommand = 'stop' | 'new' | 'rename' | 'review' | 'link' | 'fork' | 'handoff'

/** One slash command the composer offers. */
export interface SlashCommand {
  name: ComposerCommand | 'tell'
  summary: string
  usage?: string
}

/** Commands the composer knows. Add one here; the menu and parser follow. */
export const SLASH_COMMANDS: SlashCommand[] = [
  {
    name: 'tell',
    summary: 'Send this message to another session',
    usage: '/tell <session> <message>'
  },
  { name: 'stop', summary: 'Stop the active run' },
  { name: 'new', summary: 'Start a new session' },
  { name: 'rename', summary: 'Rename the active session', usage: '/rename <title>' },
  { name: 'review', summary: 'Ask the active session to review the current changes' },
  { name: 'link', summary: 'Link this chat to another session', usage: '/link <session>' },
  { name: 'fork', summary: 'Fork the linked session and link the copy' },
  {
    name: 'handoff',
    summary: 'Create a session in a project and hand it this goal',
    usage: '/handoff <project> [team] <goal>'
  }
]

/** True when the composer, not the model, executes the command. */
export function isComposerCommand(name: string): name is ComposerCommand {
  return name !== 'tell' && SLASH_COMMANDS.some((command) => command.name === name)
}

/** Commands whose name starts with the query, in list order. */
export function matchCommands(query: string, commands = SLASH_COMMANDS): SlashCommand[] {
  const needle = query.toLowerCase()
  return commands.filter((command) => command.name.startsWith(needle))
}

/**
 * Split a leading `/name args` into its parts, or null for ordinary text.
 *
 * A path such as `/usr/bin` is not a command: the name has to end at the
 * whitespace or the end of the message.
 */
export function parseCommand(value: string): { name: string; args: string } | null {
  const match = /^\/([a-z][a-z0-9-]*)(?:\s+([\s\S]*))?$/i.exec(value.trim())
  if (!match) return null
  return { name: match[1].toLowerCase(), args: (match[2] ?? '').trim() }
}
