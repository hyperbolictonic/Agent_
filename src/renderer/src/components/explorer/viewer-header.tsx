import { CodeBlockCopyButton } from '@/components/ui/code-block'
import { FileActions } from './file-actions'
import type { Mode, ViewOption } from '@/lib/view-options'

function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

/** The viewer's header: the path, one-click file work, and the view switch. */
export function ViewerHeader({
  path,
  size,
  options = [],
  active,
  canAct,
  onMode,
  os
}: {
  path: string
  size?: number
  options?: ViewOption[]
  active?: Mode
  canAct: boolean
  onMode?: (mode: Mode) => void
  /** Open and Open file location, for every selected file. */
  os: React.ReactNode
}): React.JSX.Element {
  const title = size === undefined ? path : `${path} · ${formatBytes(size)}`

  return (
    <div className="flex min-h-9 shrink-0 flex-wrap items-center gap-2 border-b border-border/60 px-3 py-1">
      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={title}>
        {path}
      </span>
      {size === undefined ? null : (
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground/70">
          {formatBytes(size)}
        </span>
      )}
      <div className="ms-auto flex shrink-0 items-center gap-1">
        <CodeBlockCopyButton value={path} label="Copy path" title="Copy path" />
        {os}
        {canAct ? <FileActions path={path} /> : null}
        {options.length > 1 ? (
          <div
            role="group"
            aria-label="File view"
            className="flex items-center gap-0.5 rounded-md bg-muted p-0.5"
          >
            {options.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={active === option.id}
                onClick={() => onMode?.(option.id)}
                className={`rounded px-1.5 py-0.5 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
                  active === option.id
                    ? 'bg-background text-foreground shadow-sm ring-1 ring-border/60'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
