import { FileIcon, FolderIcon, RefreshCwIcon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { FileEntry } from '../../../../shared/types'

interface FilesResult {
  files: FileEntry[]
  error: string | null
}

function formatBytes(size?: number): string {
  if (size === undefined) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

async function loadFiles(botID: string): Promise<FilesResult> {
  try {
    return { files: await window.api.listFiles({ botID }), error: null }
  } catch (cause) {
    return { files: [], error: cause instanceof Error ? cause.message : String(cause) }
  }
}

/** List the active bot's workspace files without exposing writes. */
export function FilesList({ botID }: { botID: string | null }): React.JSX.Element {
  const [files, setFiles] = useState<FileEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!botID) return
    let active = true
    void loadFiles(botID).then((result) => {
      if (!active) return
      setFiles(result.files)
      setError(result.error)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [botID])

  const refresh = useCallback(async (): Promise<void> => {
    if (!botID) return
    setLoading(true)
    const result = await loadFiles(botID)
    setFiles(result.files)
    setError(result.error)
    setLoading(false)
  }, [botID])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-xs text-muted-foreground">Workspace</span>
        <Button variant="ghost" size="icon-sm" aria-label="Refresh files" onClick={refresh}>
          <RefreshCwIcon />
        </Button>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-1 p-2">
          {loading ? <p className="p-2 text-xs text-muted-foreground">Loading…</p> : null}
          {error ? <p className="p-2 text-xs text-destructive">{error}</p> : null}
          {!loading && !error && files.length === 0 ? (
            <p className="p-2 text-xs text-muted-foreground">No files yet.</p>
          ) : null}
          {files.map((file) => (
            <div
              key={file.path}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted/50"
            >
              {file.type === 'directory' ? (
                <FolderIcon className="size-3.5" />
              ) : (
                <FileIcon className="size-3.5" />
              )}
              <span className="truncate">{file.name}</span>
              {file.size !== undefined ? (
                <span className="ms-auto text-muted-foreground">{formatBytes(file.size)}</span>
              ) : null}
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}
