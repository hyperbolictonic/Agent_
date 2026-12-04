import { PanelLeftCloseIcon, RefreshCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { GitChange } from '../../../../shared/git'
import { ChangeList } from './change-list'
import { OsErrorLine } from './file-open-actions'
import type { TreeTarget } from './target'
import { useFileOsActions } from './use-file-open'
import { useTreeDirs } from './use-tree-dirs'
import type { WorkspaceChangesResult } from './use-workspace-changes'
import { TreeRows } from './tree-rows'

export type { TreeTarget } from './target'

/** The two things the explorer pane can show: the tree, or git's change list. */
export type ExplorerMode = 'files' | 'changed'

const MODES: Array<{ id: ExplorerMode; label: string }> = [
  { id: 'files', label: 'Files' },
  { id: 'changed', label: 'Changed' }
]

/** The explorer's header: view switch, change count, refresh, fold-away. */
function TreeHeader({
  mode,
  changes,
  onMode,
  onRefresh,
  onCollapse
}: {
  mode: ExplorerMode
  changes: WorkspaceChangesResult
  onMode: (mode: ExplorerMode) => void
  onRefresh: () => void
  onCollapse?: () => void
}): React.JSX.Element {
  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border/60 px-2">
      <div
        role="group"
        aria-label="Explorer view"
        className="flex items-center gap-0.5 rounded-md bg-muted p-0.5"
      >
        {MODES.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={mode === option.id}
            onClick={() => onMode(option.id)}
            className={`rounded px-1.5 py-0.5 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
              mode === option.id
                ? 'bg-background text-foreground shadow-sm ring-1 ring-border/60'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="ms-auto flex shrink-0 items-center gap-1">
        {mode === 'changed' && changes.loaded && changes.repo ? (
          <span className="tabular-nums text-[11px] text-muted-foreground">
            {changes.files.length} changed
          </span>
        ) : null}
        <Button variant="ghost" size="icon-sm" aria-label="Refresh" onClick={onRefresh}>
          <RefreshCwIcon />
        </Button>
        {onCollapse ? (
          <Button variant="ghost" size="icon-sm" aria-label="Hide files" onClick={onCollapse}>
            <PanelLeftCloseIcon />
          </Button>
        ) : null}
      </div>
    </div>
  )
}

/**
 * Lazy workspace tree with a git view beside it: a folder asks for its children
 * the first time it opens, and the Changed view lists what git reports.
 */
export function FileTree({
  target,
  selectedPath,
  statuses,
  changes,
  mode,
  onMode,
  onSelectFile,
  onSelectChanged,
  onCollapse
}: {
  target: TreeTarget
  selectedPath: string | null
  statuses: Record<string, GitChange['status']>
  changes: WorkspaceChangesResult
  mode: ExplorerMode
  onMode: (mode: ExplorerMode) => void
  onSelectFile: (path: string) => void
  onSelectChanged: (path: string) => void
  onCollapse?: () => void
}): React.JSX.Element {
  const { dirs, expanded, toggle, refresh } = useTreeDirs(target)
  const os = useFileOsActions(target)

  const onRefresh = (): void => {
    refresh()
    changes.refresh()
  }

  // Opening Changed should show the workspace as it is now, not a stale error
  // from an earlier failed scan.
  const selectMode = (next: ExplorerMode): void => {
    onMode(next)
    if (next === 'changed') changes.refresh()
  }

  return (
    <div className="panel-column">
      <TreeHeader
        mode={mode}
        changes={changes}
        onMode={selectMode}
        onRefresh={onRefresh}
        onCollapse={onCollapse}
      />
      <OsErrorLine error={os.error} />
      <ScrollArea className="pane-fill">
        {mode === 'changed' ? (
          <ChangeList
            files={changes.files}
            loaded={changes.loaded}
            repo={changes.repo}
            error={changes.error}
            active={selectedPath}
            onSelect={onSelectChanged}
          />
        ) : (
          <div className="flex min-w-0 flex-col gap-0.5 p-2">
            <TreeRows
              os={os}
              dirs={dirs}
              expanded={expanded}
              statuses={statuses}
              selectedPath={selectedPath}
              onToggle={toggle}
              onSelect={onSelectFile}
            />
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
