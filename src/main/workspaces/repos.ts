import { ensureWorkspaceRepo } from './git'

/** The workspaces the app owns, grouped by the store that holds them. */
export interface WorkspaceRoots {
  bots: Array<{ workspace: string }>
  chats: Array<{ workspace: string }>
  projects: Array<{ folder: string }>
}

/**
 * Give workspaces created before git became mandatory their own repo, so
 * OpenCode can snapshot and diff in them again. New workspaces already have
 * one, so startup only pays for the legacy agent homes.
 */
export async function backfillWorkspaceRepos(roots: WorkspaceRoots): Promise<void> {
  const workspaces = [
    ...roots.bots.map((bot) => bot.workspace),
    ...roots.chats.map((chat) => chat.workspace),
    ...roots.projects.map((project) => project.folder)
  ]
  await Promise.allSettled(workspaces.map((workspace) => ensureWorkspaceRepo(workspace)))
}
