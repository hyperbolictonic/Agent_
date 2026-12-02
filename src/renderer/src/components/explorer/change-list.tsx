import { HintText } from '@/components/common'
import type { GitChange } from '../../../../shared/git'

/** The row's mark colour: additions green, deletions red, the rest neutral. */
function statusTone(status: GitChange['status']): string {
  if (status === 'added') return 'text-emerald-600 dark:text-emerald-300'
  if (status === 'deleted' || status === 'conflicted') return 'text-rose-600 dark:text-rose-300'
  if (status === 'renamed') return 'text-sky-600 dark:text-sky-300'
  return 'text-muted-foreground'
}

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
          onClick={() => onSelect(file.path)}
          className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs ${
            file.path === active ? 'bg-muted text-foreground' : 'hover:bg-muted/50'
          }`}
        >
          <span
            className={`w-4 shrink-0 text-center text-[10px] uppercase ${statusTone(file.status)}`}
          >
            {file.status.slice(0, 1).toUpperCase()}
          </span>
          <span className="truncate">{file.path}</span>
        </button>
      ))}
    </div>
  )
}
