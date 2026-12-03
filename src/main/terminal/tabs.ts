import { randomUUID } from 'node:crypto'
import type { WebContents } from 'electron'
import type { TerminalOpened, TerminalTabInfo, TerminalTarget } from '../../shared/terminal'
import { defaultShell, nextTitle } from './shell'
import { TerminalSession } from './session'
import { workspaceFor, type TerminalServices } from './workspace'

function scopeOf(target: TerminalTarget): string {
  return 'chatID' in target ? `chat:${target.chatID}` : `bot:${target.botID}`
}

/** Insert a tab at an index; -1 appends. */
function insertTab(map: Map<string, string[]>, session: TerminalSession, index: number): void {
  const ids = map.get(session.scope) ?? []
  if (ids.includes(session.id)) return
  if (index < 0 || index > ids.length) ids.push(session.id)
  else ids.splice(index, 0, session.id)
  map.set(session.scope, ids)
}

/** The newest tab in a workspace, or the one that should host a reattach. */
function newest(
  sessions: Map<string, TerminalSession>,
  ids: string[]
): TerminalSession | undefined {
  const id = ids.at(-1)
  return id ? sessions.get(id) : undefined
}

function requireNewest(sessions: Map<string, TerminalSession>, ids: string[]): TerminalSession {
  const session = newest(sessions, ids)
  if (!session) throw new Error('The terminal did not start')
  return session
}

/**
 * One PTY per tab. Tabs belong to a workspace; the shell and its scrollback
 * survive the pane unmounting, so reopening resumes where the user left off.
 */
export class TerminalTabs {
  readonly sessions = new Map<string, TerminalSession>()
  private readonly tabs = new Map<string, string[]>()
  private readonly opening = new Map<string, Promise<TerminalSession>>()

  constructor(private readonly services: TerminalServices) {}

  /** Every tab in one workspace, in strip order. */
  list(target: TerminalTarget): TerminalTabInfo[] {
    const ids = this.tabs.get(scopeOf(target)) ?? []
    return ids.flatMap((id) => {
      const session = this.sessions.get(id)
      return session ? [session.info()] : []
    })
  }

  /** Attach to the newest tab, creating the first tab when there is none. */
  async ensure(
    target: TerminalTarget,
    cols: number,
    rows: number,
    sender: WebContents,
    attachID: string
  ): Promise<TerminalOpened> {
    const scope = scopeOf(target)
    const existing = newest(this.sessions, this.tabs.get(scope) ?? [])
    if (existing) return existing.attach(sender, cols, rows, attachID)

    const inFlight = this.opening.get(scope)
    if (inFlight) {
      await inFlight
      return requireNewest(this.sessions, this.tabs.get(scope) ?? []).attach(
        sender,
        cols,
        rows,
        attachID
      )
    }

    const creation = this.createTab(scope, target, cols, rows, sender, attachID)
    this.opening.set(scope, creation)
    try {
      await creation
    } finally {
      this.opening.delete(scope)
    }
    return requireNewest(this.sessions, this.tabs.get(scope) ?? []).attach(
      sender,
      cols,
      rows,
      attachID
    )
  }

  /** Add one more tab to a workspace and attach to it. */
  async create(
    target: TerminalTarget,
    cols: number,
    rows: number,
    sender: WebContents,
    attachID: string
  ): Promise<TerminalOpened> {
    const session = await this.createTab(scopeOf(target), target, cols, rows, sender, attachID)
    return session.attach(sender, cols, rows, attachID)
  }

  /** Attach a screen to an existing tab, resizing the shell to fit it. */
  attach(
    id: string,
    cols: number,
    rows: number,
    sender: WebContents,
    attachID: string
  ): TerminalOpened {
    const session = this.sessions.get(id)
    if (!session) throw new Error('Terminal not found')
    return session.attach(sender, cols, rows, attachID)
  }

  rename(id: string, title: string): void {
    const session = this.sessions.get(id)
    if (session) session.title = title
  }

  close(id: string): void {
    const session = this.sessions.get(id)
    if (!session) return
    session.stop()
    this.sessions.delete(id)
    const ids = (this.tabs.get(session.scope) ?? []).filter((tab) => tab !== id)
    if (ids.length > 0) this.tabs.set(session.scope, ids)
    else this.tabs.delete(session.scope)
  }

  /** Replace a dead or stuck shell, keeping the same id, title, and order. */
  restart(id: string, sender: WebContents, attachID: string): TerminalOpened | null {
    const session = this.sessions.get(id)
    if (!session) return null
    const cols = session.cols
    const rows = session.rows
    session.stop()
    const next = new TerminalSession({
      id: session.id,
      scope: session.scope,
      target: session.target,
      title: session.title,
      cwd: session.cwd,
      shell: defaultShell(),
      cols,
      rows,
      sender,
      attachID,
      onOutput: this.services.notifyActivity
    })
    this.sessions.set(id, next)
    return next.snapshot()
  }

  /** Kill every shell; used when the app quits. */
  disposeAll(): void {
    for (const session of this.sessions.values()) session.stop()
    this.sessions.clear()
    this.tabs.clear()
    this.opening.clear()
  }

  private async createTab(
    scope: string,
    target: TerminalTarget,
    cols: number,
    rows: number,
    sender: WebContents,
    attachID: string
  ): Promise<TerminalSession> {
    const cwd = await workspaceFor(this.services, target)
    const shell = defaultShell()
    const titles = (this.tabs.get(scope) ?? []).flatMap((id) => {
      const tab = this.sessions.get(id)
      return tab ? [tab.title] : []
    })
    const session = new TerminalSession({
      id: randomUUID(),
      scope,
      target,
      title: nextTitle(titles, shell.file),
      cwd,
      shell,
      cols,
      rows,
      sender,
      attachID,
      onOutput: this.services.notifyActivity
    })
    this.sessions.set(session.id, session)
    insertTab(this.tabs, session, -1)
    return session
  }
}
