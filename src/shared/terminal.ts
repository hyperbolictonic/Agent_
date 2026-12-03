/** The workspace a terminal runs in: exactly one agent or chat. */
export type TerminalTarget = { botID: string } | { chatID: string }

/** One terminal tab in a workspace. */
export interface TerminalTabInfo {
  id: string
  title: string
  cwd: string
  /** True when the shell has already ended. */
  exited: boolean
  exitCode: number | null
}

/** Create a terminal tab in one workspace. */
export interface TerminalCreateInput {
  target: TerminalTarget
  cols: number
  rows: number
  /** Identifies this screen, so a stale detach cannot unhook a newer one. */
  attachID: string
}

/** Attach a screen to an existing tab, sizing the shell to fit it. */
export interface TerminalAttachInput {
  id: string
  cols: number
  rows: number
  attachID: string
}

/** The tab's current state, replayed when the pane mounts again. */
export interface TerminalOpened extends TerminalTabInfo {
  shell: string
  /** Recent output, including escape sequences, for the new screen. */
  buffer: string
  /** The sequence number of the last chunk included in `buffer`. */
  seq: number
}

/** One chunk of terminal output. */
export interface TerminalDataEvent {
  id: string
  data: string
  /** Monotonic per session; lets a reattached screen drop already-replayed chunks. */
  seq: number
}

/** The shell ended; the pane offers a restart. */
export interface TerminalExitEvent {
  id: string
  exitCode: number
}

/** A background shell produced output; the strip marks it unread. */
export interface TerminalActivityEvent {
  id: string
}
