import { RefreshCwIcon } from 'lucide-react'
import { HintText } from '@/components/common'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { GitChange } from '../../../../shared/git'

/** The changed-file list: status letter, path, and a refresh control. */
export function ChangeList({
  files,
  loaded,
  repo,
  error,
  active,
  onSelect,
  onRefresh
}: {
  files: GitChange[]
  loaded: boolean
  /** False when the workspace has no repository to compare against. */
  repo: boolean
  error: string | null
  active: string | null
  onSelect: (path: string) => void
  onRefresh: () => void
}): React.JSX.Element {
  return (
    <div className="panel-column">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border/60 px-2">
        <span className="truncate text-xs font-medium text-muted-foreground">
          {loaded && repo ? `${files.length} changed` : 'Changes'}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ms-auto"
          aria-label="Refresh changes"
          onClick={onRefresh}
        >
          <RefreshCwIcon />
        </Button>
      </div>
      <ScrollArea className="pane-fill">
        <div className="flex flex-col gap-0.5 p-2">
          {!loaded ? <HintText>Loading…</HintText> : null}
          {error ? <HintText tone="danger">{error}</HintText> : null}
          {loaded && !error && !repo ? (
            <HintText>This workspace is not a git repository.</HintText>
          ) : null}
          {loaded && !error && repo && files.length === 0 ? (
            <HintText>No uncommitted changes.</HintText>
          ) : null}
          {files.map((file) => (
            <button
              key={file.path}
              type="button"
              onClick={() => onSelect(file.path)}
              className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs ${
                file.path === active ? 'bg-muted text-foreground' : 'hover:bg-muted/50'
              }`}
            >
              <span className="w-4 shrink-0 text-center text-[10px] uppercase text-muted-foreground">
                {file.status.slice(0, 1)}
              </span>
              <span className="truncate">{file.path}</span>
            </button>
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}
