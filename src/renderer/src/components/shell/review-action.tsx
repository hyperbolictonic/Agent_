import { ArrowUpRightIcon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/** Hover action that opens a session waiting for a review or an answer. */
export function ReviewAction({
  title,
  question = false,
  onOpen
}: {
  title: string
  question?: boolean
  onOpen: () => void
}): React.JSX.Element {
  const text = question ? label('sessions.answer') : label('sessions.review')
  const accessible = question
    ? label('sessions.answerFor', { title })
    : label('sessions.reviewFor', { title })

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={accessible}
            className={
              question ? 'text-amber-500 hover:bg-amber-500/10' : 'text-primary hover:bg-primary/10'
            }
            onClick={onOpen}
          >
            <ArrowUpRightIcon />
          </Button>
        }
      />
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  )
}
