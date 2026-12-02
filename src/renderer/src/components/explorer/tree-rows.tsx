import { ChevronDownIcon, ChevronRightIcon, FileIcon, FolderIcon } from 'lucide-react'
import { HintText } from '@/components/common'
import type { FileEntry } from '../../../../shared/types'

/** The children loaded for one workspace folder. */
export interface TreeDirs {
  [path: string]: { entries: FileEntry[]; error: string | null }
}

/** Render the loaded part of the tree: rows, inline loading and inline errors. */
export function TreeRows({
  dirs,
  expanded,
  selectedPath,
  onToggle,
  onSelect
}: {
  dirs: TreeDirs
  expanded: Set<string>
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
        </button>
      )
      if (open) walk(entry.path, depth + 1)
    }
  }

  walk('', 0)

  return <>{rows}</>
}
