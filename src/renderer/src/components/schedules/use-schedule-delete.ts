import { useEffect, useRef, useState } from 'react'
import type { Schedule } from '../../../../shared/schedule-types'
import { useScheduleStore } from '@/stores/schedule-store'

/** What the page needs from the delete flow. */
export interface DeleteFlow {
  deleteTarget: Schedule | null
  deleteName: string
  deleteSessions: boolean
  setDeleteSessions: (value: boolean) => void
  deletePending: boolean
  deleteError: string | null
  openDelete(schedule: Schedule): void
  closeDelete(): void
  confirmDelete(): Promise<void>
}

/**
 * When to use: run the delete confirmation flow for one schedule list, with the
 * refocus to the neighbouring row's actions after the authoritative refetch.
 */
export function useScheduleDeleteFlow(
  schedules: Schedule[] | null,
  actionButtonsRef: React.RefObject<Map<string, HTMLButtonElement>>,
  newButtonRef: React.RefObject<HTMLButtonElement | null>
): DeleteFlow {
  const [deleteTarget, setDeleteTarget] = useState<Schedule | null>(null)
  const [deleteName, setDeleteName] = useState('')
  const [deleteSessions, setDeleteSessions] = useState(false)
  const [focusTick, setFocusTick] = useState(0)
  const focusAfterDeleteRef = useRef<{ id: string; index: number } | null>(null)
  const deletePending = useScheduleStore((state) => state.deletePending)
  const deleteError = useScheduleStore((state) => state.deleteError)
  const clearDeleteError = useScheduleStore((state) => state.clearDeleteError)

  useEffect(() => {
    const request = focusAfterDeleteRef.current
    if (!request || !schedules || deletePending) return
    // Wait for the authoritative list to drop the deleted row, otherwise this
    // would focus the action button that is about to disappear.
    if (schedules.some((schedule) => schedule.id === request.id)) return
    focusAfterDeleteRef.current = null
    const target =
      request.index < schedules.length ? schedules[request.index] : schedules[schedules.length - 1]
    if (target) actionButtonsRef.current.get(target.id)?.focus()
    else newButtonRef.current?.focus()
  }, [schedules, deletePending, focusTick, actionButtonsRef, newButtonRef])

  const openDelete = (schedule: Schedule): void => {
    setDeleteName(schedule.name)
    setDeleteSessions(false)
    setDeleteTarget(schedule)
  }

  const closeDelete = (): void => {
    setDeleteTarget(null)
    setDeleteName('')
    setDeleteSessions(false)
    clearDeleteError()
  }

  const confirmDelete = async (): Promise<void> => {
    const target = deleteTarget
    if (!target) return
    const index = schedules?.findIndex((item) => item.id === target.id) ?? -1
    const removed = await useScheduleStore.getState().remove(target.id, target.name, deleteSessions)
    if (!removed) return
    setDeleteTarget(null)
    setDeleteName('')
    setDeleteSessions(false)
    if (index >= 0) {
      focusAfterDeleteRef.current = { id: target.id, index }
      setFocusTick((tick) => tick + 1)
    }
  }

  return {
    deleteTarget,
    deleteName,
    deleteSessions,
    setDeleteSessions,
    deletePending,
    deleteError,
    openDelete,
    closeDelete,
    confirmDelete
  }
}
