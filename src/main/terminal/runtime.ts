import { TerminalIO } from './io'
import { TerminalTabs } from './tabs'
import type { TerminalServices } from './workspace'

export type { TerminalServices } from './workspace'

/** The terminal services the IPC layer and app shutdown consume. */
export interface TerminalRuntime {
  tabs: TerminalTabs
  io: TerminalIO
}

/** Build the tab registry and its input surface. */
export function createTerminal(services: TerminalServices): TerminalRuntime {
  const tabs = new TerminalTabs(services)
  return { tabs, io: new TerminalIO(tabs) }
}
