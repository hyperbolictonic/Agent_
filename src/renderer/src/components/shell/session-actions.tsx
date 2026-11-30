import { MoreHorizontalIcon, PencilIcon, Trash2Icon, FolderInputIcon } from 'lucide-react'
import { useState } from 'react'
import { label } from '../../../../shared/labels'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { SessionSummary } from '../../../../shared/types'
import { SessionDeleteDialog } from './session-delete-dialog'
import { SessionMoveDialog } from './session-move-dialog'
import { SessionRenameDialog } from './session-rename-dialog'

/** Offer rename, move, and delete actions for a session. */
export function SessionActions({ session }: { session: SessionSummary }): React.JSX.Element {
  const [renaming, setRenaming] = useState(false)
  const [moving, setMoving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const actionLabel = label('sessions.actionsFor', { title: session.title })

  return (
    <>
      <DropdownMenu>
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
