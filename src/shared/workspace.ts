/** Where new workspaces are created, resolved for Settings and New session. */
export interface WorkspaceInfo {
  /** Effective parent root. */
  root: string
  /** The Settings override, when one is saved. */
  configuredRoot?: string
  /** Parent for new agent workspaces. */
  agents: string
  /** Parent for new chat workspaces. */
  chats: string
  /** Parent for projects created from scratch. */
  projects: string
  /** The default images folder, beside the other workspace folders. */
  images: string
  /** The Settings override for the images folder, when one is saved. */
  configuredImages?: string
}

/** One workspace file's contents as the viewer receives them. */
export interface FileReadResult {
  path: string
  size: number
  /** UTF-8 text, or null when the file is binary or cannot be shown. */
  text: string | null
  binary: boolean
  /** True when the file exceeded the viewer's limit and only the head is here. */
  truncated: boolean
}

/** Metadata about one workspace file, without its contents. */
export interface FileInfo {
  path: string
  type: 'file' | 'directory'
  size: number
}

/** One workspace-relative path scoped to an agent or a chat. */
export type WorkspaceFileRef = { botID: string; path: string } | { chatID: string; path: string }
