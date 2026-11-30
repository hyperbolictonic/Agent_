import { isAbsolute, join } from 'node:path'
import { label } from '../../shared/labels'
import type { WorkspaceInfo } from '../../shared/workspace'
import type { SettingsService } from '../settings'

/** Turn a display name into a safe single-folder name. */
export function folderName(value: string): string {
  const printable = [...value]
    .map((character) => (character.charCodeAt(0) < 32 ? ' ' : character))
    .join('')
  const cleaned = printable
    .replace(/[<>:"/\\|?*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
  return cleaned || 'workspace'
}

/** A stable, readable folder for one workspace, suffixed to avoid collisions. */
export function workspaceFolder(name: string, id: string): string {
  const slug = folderName(name)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return `${slug || 'workspace'}-${id.slice(0, 8)}`
}

/** Resolve the configured or default workspace root and its subfolders. */
export class WorkspaceLocations {
  constructor(
    private readonly documents: string,
    private readonly settings: SettingsService
  ) {}

  async info(): Promise<WorkspaceInfo> {
    const configured = (await this.settings.read()).workspaceRoot?.trim()
    const override = configured && isAbsolute(configured) ? configured : undefined
    const root = override ?? join(this.documents, folderName(label('app.name')))
    return {
      root,
      configuredRoot: override,
      agents: join(root, 'agents'),
      chats: join(root, 'chats'),
      projects: join(root, 'projects')
    }
  }

  /** Parent for a new agent workspace. */
  async agentParent(): Promise<string> {
    return (await this.info()).agents
  }

  /** Parent for a new chat workspace, or the per-chat override. */
  async chatParent(override?: string): Promise<string> {
    const trimmed = override?.trim()
    if (trimmed) {
      if (!isAbsolute(trimmed)) {
        throw new Error('Workspace folder must be an absolute path')
      }
      return trimmed
    }
    return (await this.info()).chats
  }
}
