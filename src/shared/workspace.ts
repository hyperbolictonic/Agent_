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
}
