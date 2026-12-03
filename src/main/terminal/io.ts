import type { WebContents } from 'electron'
import type { TerminalTabs } from './tabs'

/** Input and resize calls from a screen; they never create or close tabs. */
export class TerminalIO {
  constructor(private readonly tabs: TerminalTabs) {}

  input(id: string, data: string): void {
    this.tabs.sessions.get(id)?.input(data)
  }

  resize(id: string, cols: number, rows: number): void {
    this.tabs.sessions.get(id)?.resize(cols, rows)
  }

  detach(id: string, sender: WebContents, attachID: string): void {
    this.tabs.sessions.get(id)?.detach(sender, attachID)
  }
}
