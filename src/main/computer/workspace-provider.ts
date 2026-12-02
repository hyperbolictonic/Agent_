import { open, readdir, stat } from 'node:fs/promises'
import { relative, resolve, sep } from 'node:path'
import type { FileEntry } from '../../shared/types'
import type { FileReadResult } from '../../shared/workspace'
import type { ComputerProvider } from './provider'

/** The most the viewer will show; longer files arrive truncated. */
const MAX_READ_BYTES = 512 * 1024
/** How much of a file to sniff before deciding it is binary. */
const SNIFF_BYTES = 8192

/** Which dot-prefixed entries a workspace exposes; everything else stays hidden. */
export interface WorkspaceOptions {
  includeHidden?: string[]
}

/** Expose one bot or chat workspace directory through the computer port. */
export class WorkspaceProvider implements ComputerProvider {
  readonly id = 'workspace'
  readonly files = {
    list: (path = ''): Promise<FileEntry[]> => this.list(path),
    read: (path: string): Promise<FileReadResult> => this.read(path)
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

  /**
   * Read a file for the viewer: up to a cap, decoded as UTF-8 unless the head
   * looks binary. Reading a folder is refused rather than guessing.
   */
  private async read(path: string): Promise<FileReadResult> {
    const file = this.resolveInside(path)
    const info = await stat(file)
    if (info.isDirectory()) throw new Error('That path is a folder')
    const handle = await open(file, 'r')
    try {
      const length = Math.min(info.size, MAX_READ_BYTES + 1)
      const buffer = Buffer.alloc(length)
      const { bytesRead } = await handle.read(buffer, 0, length, 0)
      const head = buffer.subarray(0, Math.min(bytesRead, SNIFF_BYTES))
      const binary = head.includes(0)
      if (binary) {
        return { path, size: info.size, text: null, binary: true, truncated: false }
      }
      const truncated = bytesRead > MAX_READ_BYTES
      const body = buffer.subarray(0, Math.min(bytesRead, MAX_READ_BYTES))
      return {
        path,
        size: info.size,
        text: body.toString('utf8'),
        binary: false,
        truncated
      }
    } finally {
      await handle.close()
    }
  }
}
