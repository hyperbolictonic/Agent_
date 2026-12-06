import { useEffect, useRef } from 'react'
import { label } from '../../../../shared/labels'
import type { Schedule } from '../../../../shared/schedule-types'
import type { Bot } from '../../../../shared/types'
import {
  HintText,
  MetaText,
  PageColumn,
  PageHeader,
  Row,
  Title,
  ToggleSwitch
} from '@/components/common'
import { ConfirmDialog } from '@/components/settings/confirm-dialog'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/stores/app-store'
import {
  EMPTY_ROW,
  unreadCount,
  useScheduleStore,
  type ScheduleRowState
} from '@/stores/schedule-store'
import { useProjectStore } from '@/stores/project-store'
import { useToolPresenceStore } from '@/stores/tool-presence-store'
import { ScheduleDialog } from './schedule-dialog'
import { ScheduleLogDialog } from './schedule-log-dialog'
import { ScheduleProposalsEntry } from './schedule-proposals-entry'
import { ScheduleRow } from './schedule-row'
import { ScheduleToolConvert } from './schedule-tool-convert'
import { useNow } from './schedule-time'
import { useScheduleConvert } from './use-schedule-convert'
import { useScheduleDeleteFlow } from './use-schedule-delete'

function SchedulesHeader({
  canCreate,
  newButtonRef,
  onNew
}: {
  canCreate: boolean
  newButtonRef: React.RefObject<HTMLButtonElement | null>
  onNew: () => void
}): React.JSX.Element {
  return (
    <PageHeader title={label('schedules.title')} description={label('schedules.description')}>
      <Row>
        <ScheduleProposalsEntry />
        <Button onClick={onNew} disabled={!canCreate} ref={newButtonRef}>
          {label('schedules.new')}
        </Button>
      </Row>
    </PageHeader>
  )
}

/** Loading, load-failure-with-retry, and the empty state. */
function SchedulesStatus({
  schedules,
  loading,
  loadFailed,
  canCreate,
  onRetry,
  onNew
}: {
  schedules: Schedule[] | null
  loading: boolean
  loadFailed: boolean
  canCreate: boolean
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
        <Button className="mt-2 w-fit" onClick={onNew} disabled={!canCreate}>
          {label('schedules.new')}
        </Button>
      </div>
    )
  }
  return null
}

/** The row actions every list layer passes through unchanged. */
interface ScheduleActions {
  onToggle: (schedule: Schedule) => void
  onRun: (schedule: Schedule) => void
  onEdit: (schedule: Schedule) => void
  onConvert: (schedule: Schedule) => void
  onOpenLog: (schedule: Schedule) => void
  onDelete: (schedule: Schedule) => void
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
  actions
}: {
  schedules: Schedule[]
  bots: Bot[]
  projects: { id: string; name: string }[]
  reportTitles: Map<string, string>
  now: number
  rowState: Record<string, ScheduleRowState>
  announcedErrorIDs: ReadonlySet<string>
  actionButtonsRef: React.RefObject<Map<string, HTMLButtonElement>>
  actions: ScheduleActions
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
          onToggle={() => actions.onToggle(schedule)}
          onRun={() => actions.onRun(schedule)}
          onEdit={() => actions.onEdit(schedule)}
          onConvert={() => actions.onConvert(schedule)}
          onOpenLog={() => actions.onOpenLog(schedule)}
          onDelete={() => actions.onDelete(schedule)}
        />
      ))}
    </ul>
  )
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
  canCreate,
  rowState,
  announcedErrorIDs,
  bots,
  projects,
  reportTitles,
  now,
  actionButtonsRef,
  actions,
  onNew,
  onRetry
}: {
  schedules: Schedule[] | null
  loading: boolean
  loadFailed: boolean
  canCreate: boolean
  rowState: Record<string, ScheduleRowState>
  announcedErrorIDs: ReadonlySet<string>
  bots: Bot[]
  projects: { id: string; name: string }[]
  reportTitles: Map<string, string>
  now: number
  actionButtonsRef: React.RefObject<Map<string, HTMLButtonElement>>
  actions: ScheduleActions
  onNew: () => void
  onRetry: () => void
}): React.JSX.Element {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-6 py-6">
        {!canCreate ? <MetaText>{label('schedules.needAgentOrTool')}</MetaText> : null}
        <SchedulesStatus
          schedules={schedules}
          loading={loading}
          loadFailed={loadFailed}
          canCreate={canCreate}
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
            actions={actions}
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

/**
 * The full schedules page: header, list, row actions, and dialogs.
 */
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
  const toolCount = useToolPresenceStore((state) => state.toolCount)
  // A tool run needs no agent, so either kind of runner unlocks creation.
  const canCreate = bots.length > 0 || (toolCount ?? 0) > 0
  const reportTitles = new Map(sessions.map((session) => [session.id, session.title]))
  const dialogs = useScheduleDialogs(schedules, bots, actionButtonsRef, newButtonRef)
  const conversion = useScheduleConvert(actionButtonsRef)
  const actions: ScheduleActions = {
    onToggle: (schedule) =>
      void useScheduleStore.getState().setEnabled(schedule, !schedule.enabled),
    onRun: (schedule) => void useScheduleStore.getState().runNow(schedule),
    onEdit: (schedule) => useScheduleStore.getState().openEdit(schedule.id),
    onConvert: conversion.open,
    onOpenLog: (schedule) => useScheduleStore.getState().openLog(schedule.id),
    onDelete: dialogs.openDelete
  }

  // Load once on mount and keep the shared subscription alive.
  useEffect(() => {
    useScheduleStore.getState().refresh()
    void useToolPresenceStore.getState().load()
    return () => useScheduleStore.getState().clearAnnouncements()
  }, [])

  return (
    <PageColumn>
      <SchedulesHeader
        canCreate={canCreate}
        newButtonRef={newButtonRef}
        onNew={() => useScheduleStore.getState().setCreateOpen(true)}
      />

      <SchedulesContent
        schedules={schedules}
        loading={!loaded && !loadError}
        loadFailed={loadError}
        canCreate={canCreate}
        rowState={rowState}
        announcedErrorIDs={announcedErrorIDs}
        bots={bots}
        projects={projects}
        reportTitles={reportTitles}
        now={now}
        actionButtonsRef={actionButtonsRef}
        actions={actions}
        onNew={() => useScheduleStore.getState().setCreateOpen(true)}
        onRetry={() => {
          useScheduleStore.getState().refresh()
          void useToolPresenceStore.getState().load()
        }}
      />

      {dialogs.dialogs}
      <ScheduleToolConvert
        schedule={conversion.target}
        onClose={conversion.close}
        onConverted={conversion.converted}
        onFailed={conversion.failed}
      />
    </PageColumn>
  )
}
