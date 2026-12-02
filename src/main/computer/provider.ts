import type { FileEntry } from '../../shared/types'
import type { FileReadResult } from '../../shared/workspace'

/** Read-only file access exposed to the workspace pane. */
export interface FileCapability {
  list(path?: string): Promise<FileEntry[]>
  read(path: string): Promise<FileReadResult>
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
