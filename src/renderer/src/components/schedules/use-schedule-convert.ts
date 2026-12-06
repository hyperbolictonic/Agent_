import { useRef, useState } from 'react'
import type { Schedule } from '../../../../shared/schedule-types'
import { useScheduleStore } from '@/stores/schedule-store'

/** The conversion target and the ways its dialog can settle. */
export interface ConvertFlow {
  target: Schedule | null
  open(schedule: Schedule): void
  close(): void
  converted(): void
  failed(message: string): void
}

/**
 * When to use: own the "turn an agent schedule into a tool schedule" flow,
 * including returning focus to the row action once the dialog closes.
 */
export function useScheduleConvert(
  actionButtonsRef: React.RefObject<Map<string, HTMLButtonElement>>
): ConvertFlow {
  const [target, setTarget] = useState<Schedule | null>(null)
  const targetID = useRef<string | null>(null)

  const settle = (): void => {
    const id = targetID.current
    targetID.current = null
    setTarget(null)
    if (id === null) return
    // The nested toolbox dialog restores focus late; run after that restore.
    requestAnimationFrame(() => actionButtonsRef.current.get(id)?.focus())
  }

  return {
    target,
    open: (schedule) => {
      targetID.current = schedule.id
      setTarget(schedule)
    },
    close: settle,
    converted: () => {
      useScheduleStore.getState().refresh()
      settle()
    },
    failed: (message) => {
      const id = targetID.current
      if (id !== null) useScheduleStore.getState().fail(id, message)
      settle()
    }
  }
}
