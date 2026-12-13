import {
  MoreHorizontalIcon,
  PencilIcon,
  Trash2Icon,
  FolderInputIcon,
  HistoryIcon,
  SparklesIcon
} from 'lucide-react'
import { useState } from 'react'
import { label } from '../../../../shared/labels'
import type { SessionForkMode } from '../../../../shared/fork-types'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { SessionSummary } from '../../../../shared/types'
import { SessionDeleteDialog } from './session-delete-dialog'
import { SessionMoveDialog } from './session-move-dialog'
import { SessionRenameDialog } from './session-rename-dialog'
import { useSessionFork } from './use-session-fork'

/**
 * One fork choice: both choices stay disabled while either runs, and the one
 * that is running carries its busy label so a second click cannot fork twice.
 */
function ForkItem({
  mode,
  forking,
  onFork
}: {
  mode: SessionForkMode
  forking: SessionForkMode | null
  onFork: (mode: SessionForkMode) => void
}): React.JSX.Element {
  const busy = forking === mode
  const text = busy
    ? label('threads.forking')
    : label(mode === 'history' ? 'threads.forkHistory' : 'threads.forkBriefing')

  return (
    <DropdownMenuItem
      disabled={forking !== null}
      aria-busy={busy}
      closeOnClick={false}
      onClick={() => onFork(mode)}
    >
      {mode === 'history' ? <HistoryIcon /> : <SparklesIcon />}
      {text}
    </DropdownMenuItem>
  )
}

/**
 * Offer rename, move, and delete actions for a session, plus the two fork
 * choices on a delegated thread. A fork is a root session the app records a
 * source for, so it opens as its own workspace rather than as a child here.
 */
export function SessionActions({ session }: { session: SessionSummary }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [moving, setMoving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const fork = useSessionFork(session.id)
  const actionLabel = label('sessions.actionsFor', { title: session.title })

  // The menu stays open while a fork is prepared so its busy label is visible,
  // and closes here whatever the outcome.
  const forkThread = (mode: SessionForkMode): void => {
    void fork.start(mode).finally(() => setOpen(false))
  }

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <Tooltip>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                aria-label={actionLabel}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <MoreHorizontalIcon className="size-4" />
              </DropdownMenuTrigger>
            }
          />
          <TooltipContent>{actionLabel}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setRenaming(true)}>
            <PencilIcon />
            {label('sessions.rename')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setMoving(true)}>
            <FolderInputIcon />
            {label('sessions.moveToProject')}
          </DropdownMenuItem>
          {session.parentID ? (
            <>
              <DropdownMenuSeparator />
              <ForkItem mode="history" forking={fork.forking} onFork={forkThread} />
              <ForkItem mode="briefing" forking={fork.forking} onFork={forkThread} />
            </>
          ) : null}
          <DropdownMenuItem variant="destructive" onClick={() => setDeleting(true)}>
            <Trash2Icon />
            {label('sessions.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SessionRenameDialog session={session} open={renaming} onOpenChange={setRenaming} />
      <SessionMoveDialog session={session} open={moving} onOpenChange={setMoving} />
      <SessionDeleteDialog session={session} open={deleting} onOpenChange={setDeleting} />
    </>
  )
}
