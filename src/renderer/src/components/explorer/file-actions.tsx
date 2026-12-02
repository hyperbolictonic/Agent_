import { BookOpenIcon, EyeIcon, FilePenLineIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { actionsFor, type FileAction } from '@/lib/file-action'
import { languageForPath } from '@/lib/file-language'
import { useAppStore } from '@/stores/app-store'

const ICONS: Record<FileAction, typeof EyeIcon> = {
  review: EyeIcon,
  explain: BookOpenIcon,
  document: FilePenLineIcon
}

/**
 * One-click work on the file in front of you: review it, explain it, or add
 * documentation, sent to the session that is already open. Auto-commenting is
 * offered only for code and scripts, never for prose or data files.
 */
export function FileActions({ path }: { path: string }): React.JSX.Element {
  const sessionID = useAppStore((state) => state.activeSessionID)
  const send = useAppStore((state) => state.send)
  const actions = actionsFor(languageForPath(path))

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {actions.map((action) => {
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
