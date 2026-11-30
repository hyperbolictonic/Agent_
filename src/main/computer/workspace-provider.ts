import { readdir, stat } from 'node:fs/promises'
import { relative, resolve, sep } from 'node:path'
import type { FileEntry } from '../../shared/types'
import type { ComputerProvider } from './provider'

/** Which dot-prefixed entries a workspace exposes; everything else stays hidden. */
export interface WorkspaceOptions {
  includeHidden?: string[]
}

/** Expose one bot or chat workspace directory through the computer port. */
export class WorkspaceProvider implements ComputerProvider {
  readonly id = 'workspace'
  readonly files = {
    list: (path = ''): Promise<FileEntry[]> => this.list(path)
  }

  constructor(
    private readonly root: string,
    private readonly options: WorkspaceOptions = {}
  ) {}

  capabilities(): { files: boolean; browser: boolean } {
    return { files: true, browser: false }
  }

  private resolveInside(path: string): string {
    const root = resolve(this.root)
    const target = resolve(root, path)
    if (target !== root && !target.startsWith(`${root}${sep}`)) {
      throw new Error('Path escapes the workspace')
    }
    return target
  }

  private async list(path: string): Promise<FileEntry[]> {
    const directory = this.resolveInside(path)
    const entries = await readdir(directory, { withFileTypes: true })
    const result: FileEntry[] = []
    for (const entry of entries) {
      if (this.isHidden(entry.name)) continue
      const absolute = resolve(directory, entry.name)
      const relativePath = relative(resolve(this.root), absolute).split(sep).join('/')
      const info = await stat(absolute)
      result.push({
        name: entry.name,
        path: relativePath,
        type: entry.isDirectory() ? 'directory' : 'file',
        size: entry.isDirectory() ? undefined : info.size
      })
    }
    return result.sort((left, right) => {
      if (left.type !== right.type) return left.type === 'directory' ? -1 : 1
      return left.name.localeCompare(right.name)
    })
  }

  private isHidden(name: string): boolean {
    return name.startsWith('.') && !this.options.includeHidden?.includes(name)
  }
}
