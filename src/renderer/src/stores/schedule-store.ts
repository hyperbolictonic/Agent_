import { create } from 'zustand'
import { label } from '../../../shared/labels'
import type { Schedule, ScheduleRun } from '../../../shared/schedule-types'

/** Per-row feedback the list needs; every other field comes from the schedule. */
export interface ScheduleRowState {
  /** True while runScheduleNow is in flight for this row. */
  runPending: boolean
  /** True until the authoritative refresh after a successful manual run. */
  runRequested: boolean
  /** True while the enable switch is updating this row. */
  togglePending: boolean
  /** A named failure for this row's last action. */
  error: string | null
}

/** The neutral row state used before any action and for unknown rows. */
export const EMPTY_ROW: ScheduleRowState = {
  runPending: false,
  runRequested: false,
  togglePending: false,
  error: null
}

type ScheduleSet = (partial: Partial<ScheduleStoreState>) => void
type ScheduleGet = () => ScheduleStoreState

/** Schedules sorted by name (case-insensitive, id tie-breaker). */
function sorted(list: Schedule[]): Schedule[] {
  return [...list].sort(
    (a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.id.localeCompare(b.id)
  )
}

let requestID = 0
let unsubscribe: (() => void) | null = null
let loadedOnce = false
const seenErrors = new Map<string, string>()
const runRequestIDs = new Map<string, number>()

interface ScheduleStoreState {
  /** The authoritative list sorted by name, or null before the first load. */
  schedules: Schedule[] | null
  /** True once the first load resolves either way. */
  loaded: boolean
  /** True when the last fetch failed; rows loaded earlier stay visible. */
  loadError: boolean
  /** Per-row action feedback, keyed by schedule id. */
  rowState: Record<string, ScheduleRowState>
  /** Schedule IDs whose lastError appeared while mounted and should be announced. */
  announcedErrorIDs: ReadonlySet<string>
  /** True while the delete confirmation is awaiting the API. */
  deletePending: boolean
  /** The delete failure shown inside the confirmation dialog. */
  deleteError: string | null
  /** Shared create-dialog state: the sidebar entry opens the manager's dialog. */
  createOpen: boolean
  /** The schedule whose edit dialog should be open, when one is. */
  openEditID: string | null
  /** The schedule whose log dialog should be open, when one is. */
  openLogID: string | null
  /** Database-backed run history per schedule, newest first. */
  runs: Record<string, ScheduleRun[]>
  /** Schedule IDs whose run history is loading. */
  runsLoading: Record<string, boolean>
  /** Schedule IDs whose last run-history fetch failed. */
  runsError: Record<string, boolean>
  setCreateOpen(open: boolean): void
  openEdit(id: string | null): void
  openLog(id: string | null): void
  /** Fetch one schedule's run history from the database log. */
  loadRuns(id: string): void
  clearDeleteError(): void
  /** Forget which failures were announced so a remount does not re-announce them. */
  clearAnnouncements(): void
  /** Fetch the list once and keep the push subscription for the app lifetime. */
  refresh(): void
  runNow(schedule: Schedule): Promise<void>
  setEnabled(schedule: Schedule, enabled: boolean): Promise<void>
  /** Delete one schedule; resolves false (keeping the dialog open) on failure. */
  remove(id: string, name: string, deleteSessions?: boolean): Promise<boolean>
  /** Show a named failure on one row, without a fetch. */
  fail(id: string, message: string): void
}

/**
 * The one home for schedule data: a single fetch path with a stale-response
 * guard, a single `schedules:changed` subscription, and per-row mutation
 * state. The schedules page, the sidebar, and the Projects view all read it,
 * so no view refetches on its own.
 */
function patchRow(
  set: ScheduleSet,
  get: ScheduleGet,
  id: string,
  patch: Partial<ScheduleRowState>
): void {
  const rowState = {
    ...get().rowState,
    [id]: { ...EMPTY_ROW, ...get().rowState[id], ...patch }
  }
  set({ rowState })
}

/** Apply an authoritative list: keep per-row state, drop deleted rows. */
function apply(set: ScheduleSet, get: ScheduleGet, list: Schedule[]): void {
  const nextRows: Record<string, ScheduleRowState> = {}
  for (const schedule of sorted(list)) {
    nextRows[schedule.id] = {
      ...EMPTY_ROW,
      ...get().rowState[schedule.id],
      runRequested: false
    }
  }

  // Only failures that appeared after the first load are announced;
  // pre-existing errors never re-announce.
  const announced = new Set<string>()
  const firstApply = !loadedOnce
  loadedOnce = true
  for (const schedule of list) {
    if (!schedule.lastError) {
      seenErrors.delete(schedule.id)
      continue
    }
    if (!firstApply && seenErrors.get(schedule.id) !== schedule.lastError) {
      announced.add(schedule.id)
    }
    seenErrors.set(schedule.id, schedule.lastError)
  }
  for (const id of [...seenErrors.keys()]) {
    if (!list.some((schedule) => schedule.id === id)) seenErrors.delete(id)
  }

  set({
    schedules: sorted(list),
    loaded: true,
    loadError: false,
    rowState: nextRows,
    announcedErrorIDs: announced
  })
}

function fetchRuns(set: ScheduleSet, get: ScheduleGet, id: string): void {
  const token = (runRequestIDs.get(id) ?? 0) + 1
  runRequestIDs.set(id, token)
  set({
    runsLoading: { ...get().runsLoading, [id]: true },
    runsError: { ...get().runsError, [id]: false }
  })
  window.api
    .listScheduleRuns(id)
    .then((list) => {
      if (runRequestIDs.get(id) !== token) return
      set({ runs: { ...get().runs, [id]: list } })
    })
    .catch(() => {
      if (runRequestIDs.get(id) !== token) return
      set({ runsError: { ...get().runsError, [id]: true } })
    })
    .finally(() => {
      if (runRequestIDs.get(id) !== token) return
      set({ runsLoading: { ...get().runsLoading, [id]: false } })
    })
}

function fetchList(set: ScheduleSet, get: ScheduleGet): void {
  const token = ++requestID
  window.api
    .listSchedules()
    .then((list) => {
      if (token !== requestID) return
      apply(set, get, list)
      const open = get().openLogID
      if (open) fetchRuns(set, get, open)
    })
    .catch(() => {
      if (token !== requestID) return
      set({ loaded: true, loadError: true })
    })
}

async function runNow(set: ScheduleSet, get: ScheduleGet, schedule: Schedule): Promise<void> {
  if (get().rowState[schedule.id]?.runPending) return
  patchRow(set, get, schedule.id, { runPending: true, error: null, runRequested: false })
  try {
    await window.api.runScheduleNow(schedule.id)
    // The scheduler pushes schedules:changed when the run starts and when it
    // settles, so the flag survives until that authoritative refresh. If a
    // push landed while the request was in flight, force one more refresh so
    // the acknowledgement cannot get stuck on screen.
    patchRow(set, get, schedule.id, { runPending: false, runRequested: true })
    setTimeout(() => {
      if (get().rowState[schedule.id]?.runRequested) get().refresh()
    }, 1200)
  } catch {
    patchRow(set, get, schedule.id, {
      runPending: false,
      error: label('schedules.runError', { name: schedule.name })
    })
  }
}

async function setEnabled(
  set: ScheduleSet,
  get: ScheduleGet,
  schedule: Schedule,
  enabled: boolean
): Promise<void> {
  if (get().rowState[schedule.id]?.togglePending) return
  patchRow(set, get, schedule.id, { togglePending: true, error: null })
  try {
    await window.api.updateSchedule({ id: schedule.id, enabled })
  } catch {
    patchRow(set, get, schedule.id, {
      error: label('schedules.updateError', { name: schedule.name })
    })
  } finally {
    patchRow(set, get, schedule.id, { togglePending: false })
    get().refresh()
  }
}

async function remove(
  set: ScheduleSet,
  get: ScheduleGet,
  id: string,
  name: string,
  deleteSessions = false
): Promise<boolean> {
  if (get().deletePending) return false
  set({ deletePending: true, deleteError: null })
  try {
    await window.api.deleteSchedule(id, deleteSessions)
    return true
  } catch {
    set({ deleteError: label('schedules.delete.error', { name }) })
    return false
  } finally {
    set({ deletePending: false })
    get().refresh()
  }
}

/** Unread run notifications on one schedule. */
export function unreadCount(schedule: Schedule): number {
  return schedule.notifications.filter((entry) => entry.readAt === null).length
}

/** Schedules with an unread notification aimed at this session. */
export function unreadForSession(schedules: Schedule[] | null, sessionID: string): Schedule[] {
  return (schedules ?? []).filter((schedule) =>
    schedule.notifications.some(
      (entry) => entry.readAt === null && entry.targetSessionID === sessionID
    )
  )
}

/** The one home for schedule data; every schedule surface reads this store. */
export const useScheduleStore = create<ScheduleStoreState>()((set, get) => ({
  schedules: null,
  loaded: false,
  loadError: false,
  rowState: {},
  announcedErrorIDs: new Set<string>(),
  deletePending: false,
  deleteError: null,
  createOpen: false,
  openEditID: null,
  openLogID: null,
  runs: {},
  runsLoading: {},
  runsError: {},

  setCreateOpen: (createOpen) => set({ createOpen }),
  openEdit: (openEditID) => set({ openEditID }),
  openLog: (openLogID) => {
    set({ openLogID })
    if (!openLogID) return
    fetchRuns(set, get, openLogID)
    void window.api
      .markScheduleNotificationsRead(openLogID)
      .then(() => useScheduleStore.getState().refresh())
      .catch(() => undefined)
  },
  loadRuns: (id) => fetchRuns(set, get, id),
  clearDeleteError: () => set({ deleteError: null }),
  clearAnnouncements: () => set({ announcedErrorIDs: new Set<string>() }),

  refresh() {
    if (!unsubscribe) {
      unsubscribe = window.api.onSchedulesChanged(() => useScheduleStore.getState().refresh())
    }
    fetchList(set, get)
  },

  runNow: (schedule) => runNow(set, get, schedule),
  setEnabled: (schedule, enabled) => setEnabled(set, get, schedule, enabled),
  remove: (id, name, deleteSessions) => remove(set, get, id, name, deleteSessions),
  fail: (id, message) => patchRow(set, get, id, { error: message })
}))
