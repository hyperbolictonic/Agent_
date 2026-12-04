import { useEffect, useRef, useState } from 'react'
import { label } from '../../../../shared/labels'
import type { Schedule } from '../../../../shared/schedule-types'
import type { Bot } from '../../../../shared/types'
import { HintText, MetaText, PageColumn, Row, Title, ToggleSwitch } from '@/components/common'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'
import { Button } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { useAppStore } from '@/stores/app-store'
import {
  EMPTY_ROW,
  unreadCount,
  useScheduleStore,
  type ScheduleRowState
} from '@/stores/schedule-store'
import { useProjectStore } from '@/stores/project-store'
import { ScheduleDialog } from './schedule-dialog'
import { ScheduleLogDialog } from './schedule-log-dialog'
import { ScheduleRow } from './schedule-row'
import { useNow } from './schedule-time'

function SchedulesHeader({
  hasBots,
  newButtonRef,
  onNew
}: {
  hasBots: boolean
  newButtonRef: React.RefObject<HTMLButtonElement | null>
  onNew: () => void
}): React.JSX.Element {
  return (
    <header className="flex h-12 shrink-0 items-center border-b border-border/60 px-6">
      <SidebarTrigger className="me-3" />
      <div className="min-w-0 flex-1">
        <Title as="h1" truncate>
          {label('schedules.title')}
        </Title>
        <p className="truncate text-[11px] text-muted-foreground">
          {label('schedules.description')}
        </p>
      </div>
      <Button onClick={onNew} disabled={!hasBots} ref={newButtonRef}>
        {label('schedules.new')}
      </Button>
    </header>
  )
}

/** Loading, load-failure-with-retry, and the empty state. */
function SchedulesStatus({
  schedules,
  loading,
  loadFailed,
  hasBots,
  onRetry,
  onNew
}: {
  schedules: Schedule[] | null
  loading: boolean
  loadFailed: boolean
  hasBots: boolean
  onRetry: () => void
  onNew: () => void
}): React.JSX.Element | null {
  if (loading) return <MetaText>{label('schedules.loading')}</MetaText>
  if (loadFailed) {
    return (
      <Row>
        <HintText tone="danger" className="p-0">
          {label('schedules.loadError')}
        </HintText>
        <Button variant="outline" size="sm" onClick={onRetry}>
          {label('schedules.retry')}
        </Button>
      </Row>
    )
  }
  if (schedules !== null && schedules.length === 0) {
    return (
      <div className="flex flex-col gap-1">
        <Title as="h2">{label('schedules.empty.title')}</Title>
        <MetaText>{label('schedules.empty.description')}</MetaText>
        <Button className="mt-2 w-fit" onClick={onNew} disabled={!hasBots}>
          {label('schedules.new')}
        </Button>
      </div>
    )
  }
  return null
}

function ScheduleList({
  schedules,
  bots,
  projects,
  reportTitles,
  now,
  rowState,
  announcedErrorIDs,
  actionButtonsRef,
  onToggle,
  onRun,
  onEdit,
  onOpenLog,
  onDelete
}: {
  schedules: Schedule[]
  bots: Bot[]
  projects: { id: string; name: string }[]
  reportTitles: Map<string, string>
  now: number
  rowState: Record<string, ScheduleRowState>
  announcedErrorIDs: ReadonlySet<string>
  actionButtonsRef: React.RefObject<Map<string, HTMLButtonElement>>
  onToggle: (schedule: Schedule) => void
  onRun: (schedule: Schedule) => void
  onEdit: (schedule: Schedule) => void
  onOpenLog: (schedule: Schedule) => void
  onDelete: (schedule: Schedule) => void
}): React.JSX.Element {
  return (
    <ul className="flex flex-col space-y-2">
      {schedules.map((schedule) => (
        <ScheduleRow
          key={schedule.id}
          schedule={schedule}
          bot={bots.find((bot) => bot.id === schedule.botID)}
          projectName={projects.find((project) => project.id === schedule.projectID)?.name ?? null}
          reportTitle={
            schedule.reportSessionID
              ? (reportTitles.get(schedule.reportSessionID) ?? label('schedules.reportUnavailable'))
              : null
          }
          now={now}
          state={rowState[schedule.id] ?? EMPTY_ROW}
          unread={unreadCount(schedule)}
          announceError={announcedErrorIDs.has(schedule.id)}
          actionRef={(element) => {
            const buttons = actionButtonsRef.current
            if (element) buttons.set(schedule.id, element)
            else buttons.delete(schedule.id)
          }}
          onToggle={() => onToggle(schedule)}
          onRun={() => onRun(schedule)}
          onEdit={() => onEdit(schedule)}
          onOpenLog={() => onOpenLog(schedule)}
          onDelete={() => onDelete(schedule)}
        />
      ))}
    </ul>
  )
}

/** What the page needs from the delete flow. */
interface DeleteFlow {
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
 * The delete confirmation flow: pending/error state, focus restore to the
 * neighbouring row's actions or the New schedule button after the refetch.
 */
function useScheduleDeleteFlow(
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

/** The create/edit dialog plus the delete confirmation, both page-owned. */
function SchedulesDialogs({
  createOpen,
  editing,
  bots,
  onCloseDialog,
  deleteTarget,
  deleteName,
  deleteSessions,
  setDeleteSessions,
  deletePending,
  deleteError,
  onCloseDelete,
  onConfirmDelete
}: {
  createOpen: boolean
  editing: Schedule | null
  bots: Bot[]
  onCloseDialog: () => void
  deleteTarget: Schedule | null
  deleteName: string
  deleteSessions: boolean
  setDeleteSessions: (value: boolean) => void
  deletePending: boolean
  deleteError: string | null
  onCloseDelete: () => void
  onConfirmDelete: () => void
}): React.JSX.Element {
  return (
    <>
      <ScheduleDialog
        key={editing ? editing.id : createOpen ? 'create-open' : 'create-closed'}
        open={createOpen || editing !== null}
        schedule={editing}
        bots={bots}
        onClose={onCloseDialog}
      />
      {deleteTarget ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open && deletePending) return
            if (!open) onCloseDelete()
          }}
          title={label('schedules.delete.title')}
          description={label('schedules.delete.description', { name: deleteName })}
          confirmLabel={label('schedules.delete.confirm')}
          cancelLabel={label('common.cancel')}
          destructive
          pending={deletePending}
          error={deleteError}
          onConfirm={onConfirmDelete}
        >
          <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
            <div className="min-w-0">
              <div className="font-medium">{label('schedules.delete.alsoSessions')}</div>
              <HintText className="p-0">{label('schedules.delete.alsoSessionsHint')}</HintText>
            </div>
            <ToggleSwitch
              checked={deleteSessions}
              labelText={label('schedules.delete.alsoSessions')}
              onChange={() => setDeleteSessions(!deleteSessions)}
            />
          </div>
        </ConfirmDialog>
      ) : null}
    </>
  )
}

/** The page body: agent hint, load/empty states, and the schedule list. */
function SchedulesContent({
  schedules,
  loading,
  loadFailed,
  hasBots,
  rowState,
  announcedErrorIDs,
  bots,
  projects,
  reportTitles,
  now,
  actionButtonsRef,
  onToggle,
  onRun,
  onEdit,
  onOpenLog,
  onDelete,
  onNew,
  onRetry
}: {
  schedules: Schedule[] | null
  loading: boolean
  loadFailed: boolean
  hasBots: boolean
  rowState: Record<string, ScheduleRowState>
  announcedErrorIDs: ReadonlySet<string>
  bots: Bot[]
  projects: { id: string; name: string }[]
  reportTitles: Map<string, string>
  now: number
  actionButtonsRef: React.RefObject<Map<string, HTMLButtonElement>>
  onToggle: (schedule: Schedule) => void
  onRun: (schedule: Schedule) => void
  onEdit: (schedule: Schedule) => void
  onOpenLog: (schedule: Schedule) => void
  onDelete: (schedule: Schedule) => void
  onNew: () => void
  onRetry: () => void
}): React.JSX.Element {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-6 py-6">
        {!hasBots ? <MetaText>{label('schedules.noAgents')}</MetaText> : null}
        <SchedulesStatus
          schedules={schedules}
          loading={loading}
          loadFailed={loadFailed}
          hasBots={hasBots}
          onRetry={onRetry}
          onNew={onNew}
        />
        {schedules !== null && schedules.length > 0 ? (
          <ScheduleList
            schedules={schedules}
            bots={bots}
            projects={projects}
            reportTitles={reportTitles}
            now={now}
            rowState={rowState}
            announcedErrorIDs={announcedErrorIDs}
            actionButtonsRef={actionButtonsRef}
            onToggle={onToggle}
            onRun={onRun}
            onEdit={onEdit}
            onOpenLog={onOpenLog}
            onDelete={onDelete}
          />
        ) : null}
      </div>
    </div>
  )
}

/** The schedule currently open in the edit dialog, clearing stale ids. */
function useEditingSchedule(
  schedules: Schedule[] | null,
  openEditID: string | null,
  openEdit: (id: string | null) => void
): Schedule | null {
  const editing = schedules?.find((schedule) => schedule.id === openEditID) ?? null
  useEffect(() => {
    if (openEditID !== null && schedules !== null && editing === null) openEdit(null)
  }, [openEditID, schedules, editing, openEdit])
  return editing
}

/** The create/edit, delete, and log dialogs plus their shared state. */
function useScheduleDialogs(
  schedules: Schedule[] | null,
  bots: Bot[],
  actionButtonsRef: React.RefObject<Map<string, HTMLButtonElement>>,
  newButtonRef: React.RefObject<HTMLButtonElement | null>
): { openDelete: (schedule: Schedule) => void; dialogs: React.JSX.Element } {
  const createOpen = useScheduleStore((state) => state.createOpen)
  const openEditID = useScheduleStore((state) => state.openEditID)
  const openLogID = useScheduleStore((state) => state.openLogID)
  const setCreateOpen = useScheduleStore((state) => state.setCreateOpen)
  const openEdit = useScheduleStore((state) => state.openEdit)
  const openLog = useScheduleStore((state) => state.openLog)
  const editing = useEditingSchedule(schedules, openEditID, openEdit)
  const logSchedule = schedules?.find((schedule) => schedule.id === openLogID) ?? null
  const flow = useScheduleDeleteFlow(schedules, actionButtonsRef, newButtonRef)

  return {
    openDelete: flow.openDelete,
    dialogs: (
      <>
        <SchedulesDialogs
          createOpen={createOpen}
          editing={editing}
          bots={bots}
          onCloseDialog={() => {
            setCreateOpen(false)
            openEdit(null)
          }}
          deleteTarget={flow.deleteTarget}
          deleteName={flow.deleteName}
          deleteSessions={flow.deleteSessions}
          setDeleteSessions={flow.setDeleteSessions}
          deletePending={flow.deletePending}
          deleteError={flow.deleteError}
          onCloseDelete={flow.closeDelete}
          onConfirmDelete={() => void flow.confirmDelete()}
        />
        <ScheduleLogDialog schedule={logSchedule} onClose={() => openLog(null)} />
      </>
    )
  }
}

/** The full schedules page: header, list, row actions, and dialogs. */
export function SchedulesManager(): React.JSX.Element {
  const bots = useAppStore((state) => state.bots)
  const sessions = useAppStore((state) => state.sessions)
  const schedules = useScheduleStore((state) => state.schedules)
  const loaded = useScheduleStore((state) => state.loaded)
  const loadError = useScheduleStore((state) => state.loadError)
  const rowState = useScheduleStore((state) => state.rowState)
  const announcedErrorIDs = useScheduleStore((state) => state.announcedErrorIDs)
  const projects = useProjectStore((state) => state.projects)
  const newButtonRef = useRef<HTMLButtonElement | null>(null)
  const actionButtonsRef = useRef(new Map<string, HTMLButtonElement>())
  const now = useNow()
  const hasBots = bots.length > 0
  const reportTitles = new Map(sessions.map((session) => [session.id, session.title]))
  const dialogs = useScheduleDialogs(schedules, bots, actionButtonsRef, newButtonRef)

  // Load once on mount and keep the shared subscription alive.
  useEffect(() => {
    useScheduleStore.getState().refresh()
    return () => useScheduleStore.getState().clearAnnouncements()
  }, [])

  return (
    <PageColumn>
      <SchedulesHeader
        hasBots={hasBots}
        newButtonRef={newButtonRef}
        onNew={() => useScheduleStore.getState().setCreateOpen(true)}
      />

      <SchedulesContent
        schedules={schedules}
        loading={!loaded && !loadError}
        loadFailed={loadError}
        hasBots={hasBots}
        rowState={rowState}
        announcedErrorIDs={announcedErrorIDs}
        bots={bots}
        projects={projects}
        reportTitles={reportTitles}
        now={now}
        actionButtonsRef={actionButtonsRef}
        onToggle={(schedule) =>
          void useScheduleStore.getState().setEnabled(schedule, !schedule.enabled)
        }
        onRun={(schedule) => void useScheduleStore.getState().runNow(schedule)}
        onEdit={(schedule) => useScheduleStore.getState().openEdit(schedule.id)}
        onOpenLog={(schedule) => useScheduleStore.getState().openLog(schedule.id)}
        onDelete={dialogs.openDelete}
        onNew={() => useScheduleStore.getState().setCreateOpen(true)}
        onRetry={() => useScheduleStore.getState().refresh()}
      />

      {dialogs.dialogs}
    </PageColumn>
  )
}
