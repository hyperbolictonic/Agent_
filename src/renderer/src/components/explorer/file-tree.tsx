import { PanelLeftCloseIcon, RefreshCwIcon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { TreeRows, type TreeDirs } from './tree-rows'

/** The workspace a tree browses: exactly one of an agent or a chat. */
export type TreeTarget = { chatID: string } | { botID: string }

/** The tree's header: its scope, refresh, and the fold-away control. */
function TreeHeader({
  chatScoped,
  onRefresh,
  onCollapse
}: {
  chatScoped: boolean
  onRefresh: () => void
  onCollapse?: () => void
}): React.JSX.Element {
  return (
    <div className="flex h-9 shrink-0 items-center gap-1 border-b border-border/60 px-2">
      <span className="truncate text-xs font-medium text-muted-foreground">
        {chatScoped ? 'Chat workspace' : 'Workspace'}
      </span>
      <Button
        variant="ghost"
        size="icon-sm"
        className="ms-auto"
        aria-label="Refresh files"
        onClick={onRefresh}
      >
        <RefreshCwIcon />
      </Button>
      {onCollapse ? (
        <Button variant="ghost" size="icon-sm" aria-label="Hide files" onClick={onCollapse}>
          <PanelLeftCloseIcon />
        </Button>
      ) : null}
    </div>
  )
}

/**
 * Lazy workspace tree: a folder asks for its children the first time it opens,
 * so a big workspace costs only what has been looked at.
 */
export function FileTree({
  target,
  chatScoped,
  selectedPath,
  onSelectFile,
  onCollapse
}: {
  target: TreeTarget
  chatScoped: boolean
  selectedPath: string | null
  onSelectFile: (path: string) => void
  onCollapse?: () => void
}): React.JSX.Element {
  const [dirs, setDirs] = useState<TreeDirs>({})
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  // A folder with no entry yet is the one being fetched.
  const load = useCallback(
    (path: string) => {
      void window.api
        .listFiles({ ...target, path })
        .then((entries) => setDirs((current) => ({ ...current, [path]: { entries, error: null } })))
        .catch((cause: unknown) =>
          setDirs((current) => ({
            ...current,
            [path]: {
              entries: [],
              error: cause instanceof Error ? cause.message : String(cause)
            }
          }))
        )
    },
    [target]
  )

  useEffect(() => {
    load('')
  }, [load])

  const toggle = (path: string): void => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(path)) {
        next.delete(path)
      } else {
        next.add(path)
        if (!dirs[path] || dirs[path].error) load(path)
      }
      return next
    })
  }

  const refresh = (): void => {
    setDirs({})
    setExpanded(new Set())
    load('')
  }

  return (
    <div className="panel-column">
      <TreeHeader chatScoped={chatScoped} onRefresh={refresh} onCollapse={onCollapse} />
      <ScrollArea className="pane-fill">
        <div className="flex min-w-0 flex-col gap-0.5 p-2">
          <TreeRows
            dirs={dirs}
            expanded={expanded}
            selectedPath={selectedPath}
            onToggle={toggle}
            onSelect={onSelectFile}
          />
        </div>
      </ScrollArea>
    </div>
  )
}
