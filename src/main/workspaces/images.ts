import { stat } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import type { WorkspaceInfo } from '../../shared/workspace'
import type { SettingsService } from '../settings'

/** What resolving a folder needs: the saved setting and the folder layout. */
export interface ImagesFolderDeps {
  settings: Pick<SettingsService, 'read'>
  locations: { info(): Promise<WorkspaceInfo> }
}

/** Resolve the folder for one agent, optionally inside a project. */
export type ImagesFolderResolver = (projectFolder?: string) => Promise<string>

/** True when the path names a directory; a missing path or a file is not one. */
async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

/**
 * The folder an agent should save a generated image to. A project's own
 * `images` folder wins, so a project can keep its assets with the project; then
 * the saved setting; then the default beside the other workspace folders.
 * Resolving reads the disk but never creates anything.
 */
export async function resolveImagesFolder(
  deps: ImagesFolderDeps,
  projectFolder?: string
): Promise<string> {
  const project = projectFolder?.trim()
  if (project) {
    const own = join(project, 'images')
    if (await isDirectory(own)) return own
  }
  const saved = (await deps.settings.read()).imagesRoot?.trim()
  if (saved && isAbsolute(saved)) return saved
  return (await deps.locations.info()).images
}

/** The one bullet that tells an agent where images belong, or nothing. */
export function imagesRule(folder?: string): string {
  const path = folder?.trim()
  return path ? `- Save images you generate to \`${path}\`.\n` : ''
}

/** Bind the resolver to one settings store and folder layout. */
export function imagesFolderOf(deps: ImagesFolderDeps): ImagesFolderResolver {
  return (projectFolder) => resolveImagesFolder(deps, projectFolder)
}
