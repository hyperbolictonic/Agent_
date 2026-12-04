import { open, readdir, realpath, stat } from 'node:fs/promises'
import { relative, resolve, sep } from 'node:path'
import type { FileEntry } from '../../shared/types'
import type { FileInfo, FileReadResult } from '../../shared/workspace'
import { insideRoot } from './contained'
import type { ComputerProvider, OsFileApi } from './provider'

/** The most the viewer will show; longer files arrive truncated. */
const MAX_READ_BYTES = 512 * 1024
/** How much of a file to sniff before deciding it is binary. */
const SNIFF_BYTES = 8192

/** The one internal entry the explorer never shows; its objects are not files to browse. */
const HIDDEN = new Set(['.git'])

/**
 * When to use: expose a bot or chat workspace to the explorer and viewer,
 * showing dotfiles and hiding only .git.
 */
export class WorkspaceProvider implements ComputerProvider {
  readonly id = 'workspace'
  readonly files = {
    list: (path = ''): Promise<FileEntry[]> => this.list(path),
    read: (path: string): Promise<FileReadResult> => this.read(path),
    info: (path: string): Promise<FileInfo> => this.info(path),
    open: (path: string): Promise<void> => this.open(path),
    reveal: (path: string): Promise<void> => this.reveal(path)
  }

  constructor(
    private readonly root: string,
    /** The OS executor, wired in main only; without it OS actions refuse. */
    private readonly os?: OsFileApi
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

  /**
   * The real path of a workspace target: traversal, absolute paths, missing
   * targets and anything resolving outside the workspace are all refused
   * before any file work happens.
   */
  private async realInside(path: string): Promise<string> {
    const [realRoot, realTarget] = await Promise.all([
      realpath(this.root),
      realpath(this.resolveInside(path))
    ])
    if (!insideRoot(realRoot, realTarget)) throw new Error('Path escapes the workspace')
    return realTarget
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
    return HIDDEN.has(name.toLowerCase())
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

  /** Size and type without contents, for headers and menus. */
  private async info(path: string): Promise<FileInfo> {
    const target = await this.realInside(path)
    const stats = await stat(target)
    return {
      path,
      type: stats.isDirectory() ? 'directory' : 'file',
      size: stats.isDirectory() ? 0 : stats.size
    }
  }

  /** Open one file with the OS handler; folders and missing OS wiring refuse. */
  private async open(path: string): Promise<void> {
    if (!this.os) throw new Error('OS file actions are unavailable')
    const target = await this.realInside(path)
    if ((await stat(target)).isDirectory()) throw new Error('That path is a folder')
    const failure = await this.os.openPath(target)
    if (failure) throw new Error(failure)
  }

  /** Show one file or folder selected in its parent folder. */
  private async reveal(path: string): Promise<void> {
    if (!this.os) throw new Error('OS file actions are unavailable')
    const target = await this.realInside(path)
    const stats = await stat(target)
    if (!stats.isFile() && !stats.isDirectory()) {
      throw new Error('That path is not a file or folder')
    }
    this.os.showItemInFolder(target)
  }
}
