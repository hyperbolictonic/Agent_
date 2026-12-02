import type { ComposerCommand } from './commands'
import type { SessionCandidate } from './session-candidates'

/** What a local slash command needs from the app. */
export interface CommandContext {
  activeSessionID: string | null
  targets: SessionCandidate[]
  interrupt(): void
  openNewSession(): void
  rename(sessionID: string, title: string): void
  send(text: string): void
  link(ownerID: string, sessionID: string, title: string): void
  forkLinked(): void
}

/** Run one local slash command. An unknown name is ignored. */
export function runComposerCommand(
  name: ComposerCommand,
  args: string,
  context: CommandContext
): void {
  if (name === 'stop') context.interrupt()
  else if (name === 'new') context.openNewSession()
  else if (name === 'rename' && context.activeSessionID) {
    context.rename(context.activeSessionID, args)
  } else if (name === 'review') {
    context.send('Review the current changes and report correctness issues with file and line.')
  } else if (name === 'link' && context.activeSessionID) {
    const ref = args.replace(/^#/, '').trim().toLowerCase()
    const target = context.targets.find(
      (item) => item.handle === ref || item.title.toLowerCase() === ref
    )
    if (target) context.link(context.activeSessionID, target.id, target.title)
  } else if (name === 'fork') {
    context.forkLinked()
  }
}
