import { BookOpenIcon, EyeIcon, FilePenLineIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { FILE_ACTIONS, type FileAction } from '@/lib/file-action'
import { useAppStore } from '@/stores/app-store'

const ICONS: Record<FileAction, typeof EyeIcon> = {
  review: EyeIcon,
  explain: BookOpenIcon,
  document: FilePenLineIcon
}

/**
 * One-click work on the file in front of you: review it, explain it, or add
 * documentation, sent to the session that is already open.
 */
export function FileActions({ path }: { path: string }): React.JSX.Element {
  const sessionID = useAppStore((state) => state.activeSessionID)
  const send = useAppStore((state) => state.send)

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {FILE_ACTIONS.map((action) => {
        const Icon = ICONS[action.id]
        return (
          <Tooltip key={action.id}>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={action.label}
                  disabled={!sessionID}
                  onClick={() => void send(action.prompt(path))}
                >
                  <Icon />
                </Button>
              }
            />
            <TooltipContent>{sessionID ? action.label : 'Open a session first'}</TooltipContent>
          </Tooltip>
        )
      })}
    </div>
  )
}
