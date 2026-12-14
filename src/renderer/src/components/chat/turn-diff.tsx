import { ChevronRightIcon, FileDiffIcon } from 'lucide-react'
import { useState } from 'react'
import { DiffView } from '@/components/common'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { AudioView, ImageView, VideoView } from '@/components/viewer'
import { useWorkspaceTarget } from '@/hooks/use-workspace-target'
import { fileKind, isMediaKind } from '@/lib/file-kind'
import { fileUrl, type FileTarget } from '@/lib/file-url'
import { useAppStore } from '@/stores/app-store'
import type { TurnFileDiff } from '../../../../shared/git'
import { useReplyDiff } from './use-reply-diff'

/** The letter a change row shows, in git's own vocabulary. */
function statusLetter(status: TurnFileDiff['status']): string {
  if (status === 'added') return 'A'
  if (status === 'deleted') return 'D'
  return 'M'
}

/** What that letter means, for the row's accessible name. */
function statusLabel(status: TurnFileDiff['status']): string {
  if (status === 'added') return 'Added'
  if (status === 'deleted') return 'Deleted'
  return 'Modified'
}

/** Added and removed line counts for the whole reply. */
function totals(files: TurnFileDiff[]): { additions: number; deletions: number } {
  return files.reduce(
    (sum, file) => ({
      additions: sum.additions + file.additions,
      deletions: sum.deletions + file.deletions
    }),
    { additions: 0, deletions: 0 }
  )
}

/** The disclosure row: how many files, the totals once known, and the panel link. */
function DiffHeader({
  count,
  additions,
  deletions,
  showTotals
}: {
  count: number
  additions: number
  deletions: number
  showTotals: boolean
}): React.JSX.Element {
  return (
    <div className="flex w-full min-w-0 items-center gap-1 text-muted-foreground">
      <CollapsibleTrigger className="group/diff flex w-fit max-w-full min-w-0 items-center gap-1 rounded-md text-left text-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
        <FileDiffIcon className="size-4 shrink-0" />
        <span className="truncate">
          {count} {count === 1 ? 'file changed' : 'files changed'}
        </span>
        {showTotals ? (
          <span className="shrink-0 tabular-nums">
            {/* The reply bubble is a dark surface in both themes, so the diff
                accents stay on their light tints rather than following the
                app's theme. */}
            <span className="text-emerald-300">+{additions}</span>{' '}
            <span className="text-rose-300">−{deletions}</span>
          </span>
        ) : null}
        <span className="flex size-4 shrink-0 items-center justify-center">
          <ChevronRightIcon className="size-4 transition-transform group-aria-expanded/diff:rotate-90" />
        </span>
      </CollapsibleTrigger>
    </div>
  )
}

/** One changed file, with its patch underneath when the row is open. */
function DiffFile({
  file,
  expanded,
  target,
  onToggle
}: {
  file: TurnFileDiff
  expanded: boolean
  target: FileTarget | null
  onToggle: () => void
}): React.JSX.Element {
  const kind = fileKind(file.file)
  const media = isMediaKind(kind)
  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={expanded}
        title={file.file}
        onClick={onToggle}
        className="flex min-h-8 w-full min-w-0 items-center gap-1 rounded-md text-left text-xs outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="flex size-4 shrink-0 items-center justify-center">
          <ChevronRightIcon
            className={`size-3.5 transition-transform ${expanded ? 'rotate-90' : ''}`}
          />
        </span>
        <span
          aria-hidden="true"
          className="w-3 shrink-0 font-mono text-[11px] text-muted-foreground"
        >
          {statusLetter(file.status)}
        </span>
        <span className="sr-only">{statusLabel(file.status)}</span>
        <span className="min-w-0 flex-1 truncate">{file.file}</span>
        <span className="shrink-0 pe-1 tabular-nums text-[11px] text-muted-foreground">
          {file.additions > 0 ? `+${file.additions}` : null}
          {file.additions > 0 && file.deletions > 0 ? ' ' : null}
          {file.deletions > 0 ? `−${file.deletions}` : null}
        </span>
      </button>
      {expanded ? (
        media && target ? (
          <div className="my-1 h-56 min-w-0 overflow-hidden rounded-md border border-border/60">
            {kind === 'image' ? (
              <ImageView src={fileUrl(target, file.file)} alt={file.file} />
            ) : kind === 'video' ? (
              <VideoView src={fileUrl(target, file.file)} name={file.file} />
            ) : (
              <AudioView src={fileUrl(target, file.file)} name={file.file} />
            )}
          </div>
        ) : (
          <div
            role="region"
            aria-label={`Diff for ${file.file}`}
            tabIndex={0}
            className="my-1 max-h-64 min-w-0 overflow-auto rounded-md border border-border/60 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <DiffView
              diff={{ path: file.file, patch: file.patch, truncated: Boolean(file.more) }}
            />
          </div>
        )
      ) : null}
    </div>
  )
}

/** The expanded list: loading, failure, empty, or the reply's files. */
function DiffFiles({
  files,
  loaded,
  error,
  selected,
  target,
  onSelect
}: {
  files: TurnFileDiff[]
  loaded: boolean
  error: string | null
  selected: string | null
  target: FileTarget | null
  onSelect: (path: string | null) => void
}): React.JSX.Element {
  return (
    <div className="mt-2 mb-1 ml-[calc(--spacing(2)-1px)] min-w-0 border-l border-border/60 pr-1 pl-4">
      {!loaded && !error ? (
        <p aria-live="polite" className="py-1 text-xs text-muted-foreground">
          Loading changes…
        </p>
      ) : null}
      {error ? (
        <p aria-live="polite" className="py-1 text-xs text-destructive">
          Couldn’t load changes.
        </p>
      ) : null}
      {loaded && !error && files.length === 0 ? (
        <p className="py-1 text-xs text-muted-foreground">No changed files found.</p>
      ) : null}
      {files.map((file) => (
        <DiffFile
          key={file.file}
          file={file}
          expanded={selected === file.file}
          target={target}
          onToggle={() => onSelect(selected === file.file ? null : file.file)}
        />
      ))}
    </div>
  )
}

/** The file names under the summary, so a reply's changes read without expanding. */
function CompactFileList({ paths }: { paths: string[] }): React.JSX.Element {
  const shown = paths.slice(0, 4)
  return (
    <div className="ml-[calc(--spacing(2)-1px)] flex min-w-0 flex-col gap-0.5 border-l border-border/60 pr-1 pl-4">
      {shown.map((path) => (
        <span key={path} className="truncate text-xs text-muted-foreground" title={path}>
          {path}
        </span>
      ))}
      {paths.length > shown.length ? (
        <span className="text-xs text-muted-foreground">+{paths.length - shown.length} more</span>
      ) : null}
    </div>
  )
}

/**
 * A reply's changes, expanded in the transcript: the file list and each patch
 * inline, with media changed by the reply shown in its wrapper instead.
 * @primitive Collapsible per-reply file list with inline patches.
 */
export function TurnDiff({
  from,
  to,
  paths
}: {
  from: string
  to?: string
  paths: string[]
}): React.JSX.Element | null {
  const sessionID = useAppStore((state) => state.activeSessionID)
  const target = useWorkspaceTarget()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)

  // Nothing is fetched until the section is opened.
  const request = sessionID ? { sessionID, from, ...(to ? { to } : {}), paths } : null
  const { files, error, loaded } = useReplyDiff(open ? request : null)
  const { additions, deletions } = totals(files)

  if (!sessionID || paths.length === 0) return null

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex w-full min-w-0 flex-col gap-1">
      <DiffHeader
        count={paths.length}
        additions={additions}
        deletions={deletions}
        showTotals={loaded && !error && files.length > 0}
      />
      {!open ? <CompactFileList paths={paths} /> : null}
      <CollapsibleContent className="min-w-0">
        <DiffFiles
          files={files}
          loaded={loaded}
          error={error}
          selected={selected}
          target={target}
          onSelect={setSelected}
        />
      </CollapsibleContent>
    </Collapsible>
  )
}
