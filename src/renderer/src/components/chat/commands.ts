/** One slash command the composer offers. */
export interface SlashCommand {
  name: string
  summary: string
}

/** Commands the composer knows. Add one here; the menu and parser follow. */
export const SLASH_COMMANDS: SlashCommand[] = [
  {
    name: 'tell',
    summary: 'Send this message to another session: /tell <session> <message>'
  }
]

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
