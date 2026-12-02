import { FileDiffIcon } from 'lucide-react'
import { useState } from 'react'
import type { GitChange, TurnFileDiff } from '../../../../shared/git'
import { ChangeList } from './changes-list'
import { ChangesLayout } from './changes-layout'
import { DiffView } from './diff-view'
import { useReplyDiff, type ReplyDiffRequest } from './use-reply-diff'

/** One reply's changes, read from its snapshot pair. */
export function ReplyChanges({
  reply,
  wide,
  onWorking
}: {
  reply: ReplyDiffRequest
  wide: boolean
  onWorking: () => void
}): React.JSX.Element {
  const { files, error, loaded } = useReplyDiff(reply)
  const [selected, setSelected] = useState<string | null>(null)

  const changes: GitChange[] = files.map((file) => ({
    path: file.file,
    status: file.status
  }))
  const active = selected && files.some((file) => file.file === selected) ? selected : null
  const file: TurnFileDiff | undefined = files.find((item) => item.file === active)

  return (
    <div className="panel-column">
      <div className="flex h-8 shrink-0 items-center gap-1 border-b border-border/60 px-2 text-[11px]">
        <button
          type="button"
          onClick={onWorking}
          className="rounded px-1.5 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          Uncommitted
        </button>
        <span className="rounded bg-muted px-1.5 py-0.5 text-foreground">
          This reply · {reply.paths.length}
        </span>
      </div>
      <div className="pane-fill min-h-0">
        <ChangesLayout
          wide={wide}
          showBody={active !== null}
          list={
            <ChangeList
              files={changes}
              loaded={loaded}
              repo
              error={error}
              active={active}
              onSelect={setSelected}
              onRefresh={() => setSelected(null)}
            />
          }
          body={
            file ? (
              <DiffView
                diff={{
                  path: file.file,
                  patch: file.patch,
                  truncated: Boolean(file.more)
                }}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                <FileDiffIcon className="size-5 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">Pick a file to see its diff.</p>
              </div>
            )
          }
        />
      </div>
    </div>
  )
}
