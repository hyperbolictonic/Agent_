import { ChevronRightIcon, FileIcon, FolderIcon, RefreshCwIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useAppStore } from '@/stores/app-store'
import type { FileEntry } from '../../../../shared/types'

interface ExplorerResult {
  entries: FileEntry[]
  error: string | null
}

function formatBytes(size?: number): string {
  if (size === undefined) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

async function loadFiles(botID: string, path: string): Promise<ExplorerResult> {
  try {
    return { entries: await window.api.listFiles({ botID, path }), error: null }
  } catch (cause) {
    return { entries: [], error: cause instanceof Error ? cause.message : String(cause) }
  }
}

function ExplorerBreadcrumb({
  path,
  onNavigate
}: {
  path: string
  onNavigate: (path: string) => void
}): React.JSX.Element {
  const segments = path.split('/').filter(Boolean)

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 text-[11px] text-muted-foreground">
      <button
        className="max-w-24 truncate rounded px-1 py-0.5 hover:bg-muted hover:text-foreground"
        onClick={() => onNavigate('')}
      >
        Workspace
      </button>
      {segments.map((segment, index) => {
        const next = segments.slice(0, index + 1).join('/')
        return (
          <span key={next} className="flex min-w-0 items-center gap-0.5">
            <ChevronRightIcon className="size-3 shrink-0" />
            <button
              className="max-w-24 truncate rounded px-1 py-0.5 hover:bg-muted hover:text-foreground"
              onClick={() => onNavigate(next)}
            >
              {segment}
            </button>
          </span>
        )
      })}
    </div>
  )
}

function ExplorerRow({
  entry,
  onOpen
}: {
  entry: FileEntry
  onOpen: (entry: FileEntry) => void
}): React.JSX.Element {
  return (
    <button
      onClick={() => onOpen(entry)}
      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted/50"
    >
      {entry.type === 'directory' ? (
        <FolderIcon className="size-3.5 shrink-0" />
      ) : (
        <FileIcon className="size-3.5 shrink-0" />
      )}
      <span className="truncate">{entry.name}</span>
      {entry.size !== undefined ? (
        <span className="ms-auto shrink-0 text-muted-foreground">{formatBytes(entry.size)}</span>
      ) : null}
    </button>
  )
}

/** Browse the active agent's workspace one folder at a time. */
export function ExplorerView({ botID }: { botID: string | null }): React.JSX.Element {
  const [path, setPath] = useState('')
  const [version, setVersion] = useState(0)
  const [entries, setEntries] = useState<FileEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const selectFile = useAppStore((state) => state.selectFile)
  const setToolPanelTab = useAppStore((state) => state.setToolPanelTab)

  useEffect(() => {
    if (!botID) return
    let active = true
    void loadFiles(botID, path).then((result) => {
      if (!active) return
      setEntries(result.entries)
      setError(result.error)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [botID, path, version])

  const navigate = (next: string): void => {
    setLoading(true)
    setPath(next)
  }

  const refresh = (): void => {
    setLoading(true)
    setVersion((value) => value + 1)
  }

  const openEntry = (entry: FileEntry): void => {
    if (entry.type === 'directory') {
      navigate(entry.path)
      return
    }
    selectFile(entry.path)
    setToolPanelTab('preview')
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-1 px-2 py-1">
        <ExplorerBreadcrumb path={path} onNavigate={navigate} />
        <Button variant="ghost" size="icon-sm" aria-label="Refresh explorer" onClick={refresh}>
          <RefreshCwIcon />
        </Button>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-0.5 p-2">
          {!botID ? <p className="p-2 text-xs text-muted-foreground">No agent selected.</p> : null}
          {botID && loading ? <p className="p-2 text-xs text-muted-foreground">Loading…</p> : null}
          {error ? <p className="p-2 text-xs text-destructive">{error}</p> : null}
          {!loading && !error && entries.length === 0 ? (
            <p className="p-2 text-xs text-muted-foreground">Empty folder.</p>
          ) : null}
          {entries.map((entry) => (
            <ExplorerRow key={entry.path} entry={entry} onOpen={openEntry} />
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}
