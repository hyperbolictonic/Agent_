import { ChevronDownIcon, ChevronRightIcon, FileIcon, FolderIcon } from 'lucide-react'
import { useRef, type CSSProperties } from 'react'
import { HintText } from '@/components/common'
import type { GitChange } from '../../../../shared/git'
import type { FileEntry } from '../../../../shared/types'
import { RowMenu } from './row-menu'
import { statusLabel, statusMark, statusTone } from './status-mark'
import type { FileOsActions, OsPending } from './use-file-open'

/** The children loaded for one workspace folder. */
export interface TreeDirs {
  [path: string]: { entries: FileEntry[]; error: string | null }
}

/** One tree row: folder disclosure, or a file with its change mark. */
function TreeRow({
  entry,
  open,
  selected,
  status,
  inset,
  pending,
  onToggle,
  onSelect,
  onOpen,
  onReveal
}: {
  entry: FileEntry
  open: boolean
  selected: boolean
  status?: GitChange['status']
  inset: CSSProperties
  /** The OS action in flight, if any, for the menu items. */
  pending: OsPending | null
  onToggle: (path: string) => void
  onSelect: (path: string) => void
  onOpen: (entry: FileEntry) => void
  onReveal: (entry: FileEntry) => void
}): React.JSX.Element {
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <RowMenu
      name={entry.name}
      kind={entry.type}
      pending={pending}
      restoreRef={buttonRef}
      onOpen={() => onOpen(entry)}
      onReveal={() => onReveal(entry)}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={entry.type === 'directory' ? open : undefined}
        aria-current={selected ? 'true' : undefined}
        title={entry.path}
        onClick={() => (entry.type === 'directory' ? onToggle(entry.path) : onSelect(entry.path))}
        className={`flex w-full items-center gap-1.5 rounded-md py-1 pe-2 text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
          selected
            ? 'bg-muted text-foreground ring-1 ring-border/70 ring-inset'
            : 'text-muted-foreground hover:bg-muted/50'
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
          <>
            <span
              aria-hidden="true"
              title={statusLabel(status)}
              className={`ms-auto shrink-0 font-mono text-[10px] uppercase ${statusTone(status)}`}
            >
              {statusMark(status)}
            </span>
            <span className="sr-only">{statusLabel(status)}</span>
          </>
        ) : null}
      </button>
    </RowMenu>
  )
}

/** Render the loaded part of the tree: rows, inline loading and inline errors. */
export function TreeRows({
  os,
  dirs,
  expanded,
  statuses,
  selectedPath,
  onToggle,
  onSelect
}: {
  /** Shared OS actions from the tree frame, so one error is always visible. */
  os: FileOsActions
  dirs: TreeDirs
  expanded: Set<string>
  /** Working-tree status by workspace path, for the row marks. */
  statuses: Record<string, GitChange['status']>
  selectedPath: string | null
  onToggle: (path: string) => void
  onSelect: (path: string) => void
}): React.JSX.Element {
  const openFile = (entry: FileEntry): void => {
    if (entry.type === 'file') void os.open(entry.path, entry.name)
  }
  const revealItem = (entry: FileEntry): void => {
    void os.reveal(entry.path, entry.name)
  }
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
      rows.push(
        <TreeRow
          key={entry.path}
          entry={entry}
          open={open}
          selected={entry.type === 'file' && entry.path === selectedPath}
          status={entry.type === 'file' ? statuses[entry.path] : undefined}
          inset={inset}
          pending={os.pending}
          onToggle={onToggle}
          onSelect={onSelect}
          onOpen={openFile}
          onReveal={revealItem}
        />
      )
      if (open) walk(entry.path, depth + 1)
    }
  }

  walk('', 0)

  return <>{rows}</>
}
