import { HintText } from '@/components/common'
import type { GitChange } from '../../../../shared/git'
import { statusLabel, statusMark, statusTone } from './status-mark'

/** The changed-file list: status letter and path, with its loading and empty states. */
export function ChangeList({
  files,
  loaded,
  repo,
  error,
  active,
  onSelect
}: {
  files: GitChange[]
  loaded: boolean
  /** False when the workspace has no repository to compare against. */
  repo: boolean
  error: string | null
  active: string | null
  onSelect: (path: string) => void
}): React.JSX.Element {
  return (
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
          title={file.path}
          aria-current={file.path === active ? 'true' : undefined}
          onClick={() => onSelect(file.path)}
          className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${
            file.path === active
              ? 'bg-muted text-foreground ring-1 ring-border/70 ring-inset'
              : 'hover:bg-muted/50'
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-4 shrink-0 text-center text-[10px] uppercase ${statusTone(file.status)}`}
          >
            {statusMark(file.status)}
          </span>
          <span className="sr-only">{statusLabel(file.status)}, </span>
          <span className="truncate">{file.path}</span>
        </button>
      ))}
    </div>
  )
}
