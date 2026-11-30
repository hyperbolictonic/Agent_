import { ChevronRightIcon, FileIcon, FolderIcon, RefreshCwIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { HintText, PageColumn } from '@/components/common'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { label } from '../../../../shared/labels'
import { useAppStore } from '@/stores/app-store'
import { useChatStore } from '@/stores/chat-store'
import type { FileEntry } from '../../../../shared/types'

interface ExplorerResult {
  entries: FileEntry[]
  error: string | null
}

type WorkspaceTarget = { botID: string } | { chatID: string }

function formatBytes(size?: number): string {
  if (size === undefined) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

async function loadFiles(target: WorkspaceTarget, path: string): Promise<ExplorerResult> {
  try {
    return { entries: await window.api.listFiles({ ...target, path }), error: null }
  } catch (cause) {
    return { entries: [], error: cause instanceof Error ? cause.message : String(cause) }
  }
}

function ExplorerBreadcrumb({
  path,
  rootLabel,
  onNavigate
}: {
  path: string
  rootLabel: string
  onNavigate: (path: string) => void
}): React.JSX.Element {
  const segments = path.split('/').filter(Boolean)

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5 text-[11px] text-muted-foreground">
      <button
        className="max-w-24 truncate rounded px-1 py-0.5 hover:bg-muted hover:text-foreground"
        onClick={() => onNavigate('')}
      >
        {rootLabel}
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

interface WorkspaceFiles {
  path: string
  entries: FileEntry[]
  loading: boolean
  error: string | null
  navigate: (path: string) => void
  refresh: () => void
}

/** Load one workspace folder, keyed to the active chat or agent. */
function useWorkspaceFiles(chatID: string | null, botID: string | null): WorkspaceFiles {
  const scope = chatID ? `chat:${chatID}` : botID ? `bot:${botID}` : null
  const [location, setLocation] = useState<{ scope: string | null; path: string }>({
    scope: null,
    path: ''
  })
  const path = location.scope === scope ? location.path : ''
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<{
    scope: string | null
    entries: FileEntry[]
    error: string | null
  }>({ scope: null, entries: [], error: null })
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (!chatID && !botID) return
    let active = true
    const target: WorkspaceTarget = chatID ? { chatID } : { botID: botID as string }
    void loadFiles(target, path).then((loaded) => {
      if (!active) return
      setResult({ scope, entries: loaded.entries, error: loaded.error })
      setPending(false)
    })
    return () => {
      active = false
    }
  }, [botID, chatID, path, scope, version])

  const current = result.scope === scope ? result : null

  return {
    path,
    entries: current?.entries ?? [],
    loading: pending || !current,
    error: current?.error ?? null,
    navigate: (next) => {
      setPending(true)
      setLocation({ scope, path: next })
    },
    refresh: () => {
      setPending(true)
      setVersion((value) => value + 1)
    }
  }
}

/** Browse the active agent or chat workspace one folder at a time.  * @surface panel.explorer - Browse the active agent or chat workspace files.
 */
export function ExplorerView(): React.JSX.Element {
  const botID = useAppStore((state) => state.activeBotID)
  const activeSessionID = useAppStore((state) => state.activeSessionID)
  const chat = useChatStore((state) =>
    state.chats.find((item) => item.sessionID === activeSessionID)
  )
  const chatID = chat?.id ?? null
  const files = useWorkspaceFiles(chatID, botID)
  const selectFile = useAppStore((state) => state.selectFile)
  const setToolPanelTab = useAppStore((state) => state.setToolPanelTab)

  const openEntry = (entry: FileEntry): void => {
    if (entry.type === 'directory') {
      files.navigate(entry.path)
      return
    }
    selectFile(entry.path)
    setToolPanelTab('preview')
  }

  const hasWorkspace = Boolean(chatID ?? botID)

  return (
    <PageColumn>
      <div className="flex items-center gap-1 px-2 py-1">
        <ExplorerBreadcrumb
          path={files.path}
          rootLabel={chatID ? label('module.explorer.chatWorkspace') : label('agents.workspace')}
          onNavigate={files.navigate}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Refresh explorer"
          onClick={files.refresh}
        >
          <RefreshCwIcon />
        </Button>
      </div>
      <ScrollArea className="pane-fill">
        <div className="flex flex-col gap-0.5 p-2">
          {!hasWorkspace ? <HintText>No agent selected.</HintText> : null}
          {hasWorkspace && files.loading ? <HintText>Loading…</HintText> : null}
          {files.error ? <HintText tone="danger">{files.error}</HintText> : null}
          {!files.loading && !files.error && files.entries.length === 0 ? (
            <HintText>Empty folder.</HintText>
          ) : null}
          {files.entries.map((entry) => (
            <ExplorerRow key={entry.path} entry={entry} onOpen={openEntry} />
          ))}
        </div>
      </ScrollArea>
    </PageColumn>
  )
}
