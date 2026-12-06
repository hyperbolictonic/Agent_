import { useCallback, useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import { Button } from '@/components/ui/button'
import { useScheduleStore } from '@/stores/schedule-store'
import { ScheduleProposalsDialog } from './schedule-proposals-dialog'

/** The pending count behind the Proposals button; null while unknown. */
function usePendingCount(): { count: number | null; refresh(): Promise<void> } {
  const [count, setCount] = useState<number | null>(null)
  const latest = useRef(0)

  const refresh = useCallback(async (): Promise<void> => {
    const request = ++latest.current
    try {
      const rows = await window.api.listScheduleProposals('pending')
      if (request === latest.current) setCount(rows.length)
    } catch {
      // A failed read leaves the count unknown, not zero: the button stays
      // usable and simply drops the number.
      if (request === latest.current) setCount(null)
    }
  }, [])

  return { count, refresh }
}

/** The button's text: counted once the count is known, bare while unknown. */
function buttonText(count: number | null): string {
  return count === null
    ? label('schedules.proposals.button')
    : label('schedules.proposals.count', { count })
}

/**
 * The Schedules header's review entry: a counted Proposals button that opens
 * the pending review dialog. It owns the count, the decision announcement and
 * the schedule-list refresh, so a decision here shows up in the list at once.
 */
export function ScheduleProposalsEntry(): React.JSX.Element {
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const { count, refresh } = usePendingCount()
  const [open, setOpen] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const wasOpen = useRef(false)

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Closing the dialog hands focus back to the button that opened it.
  useEffect(() => {
    if (!open && wasOpen.current) buttonRef.current?.focus()
    wasOpen.current = open
  }, [open])

  const openDialog = (): void => {
    void refresh()
    setOpen(true)
  }

  const onDecided = (outcome: 'approved' | 'rejected' | 'gone'): void => {
    if (outcome !== 'gone') {
      setAnnouncement(
        label(
          outcome === 'approved' ? 'schedules.proposals.approved' : 'schedules.proposals.rejected'
        )
      )
    }
    void useScheduleStore.getState().refresh()
    void refresh()
  }

  return (
    <>
      <Button ref={buttonRef} variant="outline" onClick={openDialog}>
        {buttonText(count)}
      </Button>
      <div role="status" className="sr-only">
        {announcement}
      </div>
      {open ? (
        <ScheduleProposalsDialog onClose={() => setOpen(false)} onDecided={onDecided} />
      ) : null}
    </>
  )
}
