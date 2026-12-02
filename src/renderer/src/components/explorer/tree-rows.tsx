import { ChevronDownIcon, ChevronRightIcon, FileIcon, FolderIcon } from 'lucide-react'
import { HintText } from '@/components/common'
import type { GitChange } from '../../../../shared/git'
import type { FileEntry } from '../../../../shared/types'

/** The children loaded for one workspace folder. */
export interface TreeDirs {
  [path: string]: { entries: FileEntry[]; error: string | null }
}

/** The mark colour: additions green, deletions red, the rest neutral. */
function markTone(status: GitChange['status']): string {
  if (status === 'added') return 'text-emerald-600 dark:text-emerald-300'
  if (status === 'deleted' || status === 'conflicted') return 'text-rose-600 dark:text-rose-300'
  if (status === 'renamed') return 'text-sky-600 dark:text-sky-300'
  return 'text-muted-foreground'
}

/** The letter a changed file shows in the tree. */
function markOf(status: GitChange['status']): string {
  if (status === 'untracked') return '?'
  if (status === 'conflicted') return '!'
  return status.slice(0, 1).toUpperCase()
}

/** Render the loaded part of the tree: rows, inline loading and inline errors. */
export function TreeRows({
  dirs,
  expanded,
  statuses,
  selectedPath,
  onToggle,
  onSelect
}: {
  dirs: TreeDirs
  expanded: Set<string>
  /** Working-tree status by workspace path, for the row marks. */
  statuses: Record<string, GitChange['status']>
  selectedPath: string | null
  onToggle: (path: string) => void
  onSelect: (path: string) => void
}): React.JSX.Element {
  const rows: React.ReactNode[] = []

  const walk = (path: string, depth: number): void => {
    const dir = dirs[path]
    const inset = { paddingLeft: 8 + depth * 12 }
    if (!dir) {
      rows.push(
        <div key={`${path}:loading`} style={inset}>
          <HintText>Loading…</HintText>
        </div>
      )
      return
    }
    if (dir.error) {
      rows.push(
        <div key={`${path}:error`} style={inset}>
          <HintText tone="danger">{dir.error}</HintText>
        </div>
      )
      return
    }
    if (dir.entries.length === 0 && depth === 0) {
      rows.push(
        <div key={`${path}:empty`} style={{ paddingLeft: 8 }}>
          <HintText>Empty folder.</HintText>
        </div>
      )
      return
    }
    for (const entry of dir.entries) {
      const open = entry.type === 'directory' && expanded.has(entry.path)
      const selected = entry.type === 'file' && entry.path === selectedPath
      const status = entry.type === 'file' ? statuses[entry.path] : undefined
      rows.push(
        <button
          key={entry.path}
          type="button"
          aria-expanded={entry.type === 'directory' ? open : undefined}
          onClick={() => (entry.type === 'directory' ? onToggle(entry.path) : onSelect(entry.path))}
          className={`flex w-full items-center gap-1.5 rounded-md py-1 pe-2 text-left text-xs ${
            selected ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/50'
          }`}
          style={inset}
        >
          {entry.type === 'directory' ? (
            <>
              {open ? (
                <ChevronDownIcon className="size-3 shrink-0" />
              ) : (
                <ChevronRightIcon className="size-3 shrink-0" />
              )}
              <FolderIcon className="size-3.5 shrink-0" />
            </>
          ) : (
            <>
              <span className="size-3 shrink-0" />
              <FileIcon className="size-3.5 shrink-0" />
            </>
          )}
          <span className="truncate">{entry.name}</span>
          {status ? (
            <span
              title={status}
              className={`ms-auto shrink-0 font-mono text-[10px] uppercase ${markTone(status)}`}
            >
              {markOf(status)}
            </span>
          ) : null}
        </button>
      )
      if (open) walk(entry.path, depth + 1)
    }
  }

  walk('', 0)

  return <>{rows}</>
}
