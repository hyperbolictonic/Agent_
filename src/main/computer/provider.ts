import type { FileEntry } from '../../shared/types'
import type { FileInfo, FileReadResult } from '../../shared/workspace'

/** Read-only file access exposed to the workspace pane. */
export interface FileCapability {
  list(path?: string): Promise<FileEntry[]>
  read(path: string): Promise<FileReadResult>
  /** Size and type only, so the header never decodes the file for it. */
  info(path: string): Promise<FileInfo>
  /** Opens one file with the OS handler; folders are refused. */
  open(path: string): Promise<void>
  /** Shows one file or folder selected in its parent folder. */
  reveal(path: string): Promise<void>
}

/** The OS file calls only the main process may make. */
export interface OsFileApi {
  /** Opens a path with the default handler; returns '' or an error string. */
  openPath(path: string): Promise<string>
  /** Shows one item selected in its parent folder. */
  showItemInFolder(path: string): void
}

/** Describe what a computer backend can currently do. */
export interface ComputerCapabilities {
  files: boolean
  browser: boolean
}

/** The seam for a bot computer; v1 implements the workspace only. */
export interface ComputerProvider {
  readonly id: string
  capabilities(): ComputerCapabilities
  files: FileCapability
}
