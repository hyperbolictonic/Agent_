import { ArrowLeftIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'

/**
 * Show a list until an item is selected, then its detail.
 * The list stays mounted so its scroll position survives the round trip.
 */
export function PanelFlow({
  list,
  detail
}: {
  list: React.ReactNode
  detail: React.ReactNode | null
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className={detail ? 'hidden' : undefined}>{list}</div>
      {detail}
    </div>
  )
}

/** Back control at the top of a detail panel; focuses itself on open. */
export function DetailHeader({
  backLabel,
  onBack,
  actions
}: {
  backLabel: string
  onBack: () => void
  actions?: React.ReactNode
}): React.JSX.Element {
  const backButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    backButton.current?.focus()
    backButton.current?.scrollIntoView({ block: 'start' })
  }, [])

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        ref={backButton}
        type="button"
        variant="ghost"
        size="lg"
        className="-ms-2 text-muted-foreground"
        onClick={onBack}
      >
        <ArrowLeftIcon className="size-5" />
        {backLabel}
      </Button>
      {actions ? <div className="ms-auto">{actions}</div> : null}
    </div>
  )
}
