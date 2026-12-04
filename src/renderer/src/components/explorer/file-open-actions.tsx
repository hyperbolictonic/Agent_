import { ExternalLinkIcon, FolderOpenIcon } from 'lucide-react'
import { HintText } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { nameOf } from '@/lib/file-kind'
import { label } from '../../../../shared/labels'
import type { FileOsActions, OsActionError } from './use-file-open'

/**
 * When to use: offer Open and Open file location for the selected file in the
 * viewer header, regardless of its kind or loading state.
 */
export function FileOpenActions({
  actions,
  path
}: {
  actions: FileOsActions
  path: string
}): React.JSX.Element {
  const name = nameOf(path)

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={label('explorer.open')}
              disabled={actions.pending !== null}
              onClick={() => void actions.open(path, name)}
            >
              <ExternalLinkIcon />
            </Button>
          }
        />
        <TooltipContent>{label('explorer.open')}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={label('explorer.openLocation')}
              disabled={actions.pending !== null}
              onClick={() => void actions.reveal(path, name)}
            >
              <FolderOpenIcon />
            </Button>
          }
        />
        <TooltipContent>{label('explorer.openLocation')}</TooltipContent>
      </Tooltip>
      {actions.pending ? (
        <span className="text-xs text-muted-foreground">{label('explorer.opening')}</span>
      ) : null}
    </div>
  )
}

/** The inline failure for one OS action, below the header or beside the tree. */
export function OsErrorLine({ error }: { error: OsActionError | null }): React.JSX.Element | null {
  if (!error) return null
  return (
    <div role="alert" className="px-3">
      <HintText tone="danger">{error.message}</HintText>
    </div>
  )
}
