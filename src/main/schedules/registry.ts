import { randomUUID } from 'node:crypto'
import type { CreateScheduleInput, ScheduleRecord } from '../../shared/schedule-types'
import { JsonStore } from '../storage/json-store'

/** The persisted schedule file. */
interface ScheduleData {
  version: 1
  schedules: ScheduleRecord[]
}

/** A change to a persisted schedule; the service validates cron and ids. */
export type SchedulePatch = Partial<
  Pick<
    ScheduleRecord,
    | 'name'
    | 'botID'
    | 'runKind'
    | 'toolID'
    | 'toolVersion'
    | 'toolInput'
    | 'projectID'
    | 'reportSessionID'
    | 'reportMode'
    | 'lastReportStatus'
    | 'lastReportError'
    | 'notifications'
    | 'sessionRotationDays'
    | 'sessionStartedAt'
    | 'retiredSessionIDs'
    | 'sessionRetention'
    | 'prompt'
    | 'cron'
    | 'enabled'
    | 'lastRunAt'
    | 'lastStatus'
    | 'lastError'
    | 'lastSessionID'
  >
>

/** The schedule storage the scheduler service depends on. */
export interface ScheduleStore {
  list(): Promise<ScheduleRecord[]>
  get(id: string): Promise<ScheduleRecord | null>
  create(input: CreateScheduleInput): Promise<ScheduleRecord>
  update(id: string, patch: SchedulePatch): Promise<ScheduleRecord>
  remove(id: string): Promise<void>
}

/** Fill in fields saved by older or hand-edited files. */
function normalize(record: ScheduleRecord): ScheduleRecord {
  return {
    id: record.id,
    name: record.name,
    botID: record.botID,
    runKind: record.runKind ?? 'agent',
    toolID: record.toolID ?? null,
    toolVersion: record.toolVersion ?? null,
    toolInput: record.toolInput ?? null,
    projectID: record.projectID ?? null,
    reportSessionID: record.reportSessionID ?? null,
    reportMode: record.reportMode ?? (record.reportSessionID ? 'message' : 'none'),
    lastReportStatus: record.lastReportStatus ?? null,
    lastReportError: record.lastReportError ?? null,
    notifications: record.notifications ?? [],
    sessionRotationDays:
      record.sessionRotationDays != null && record.sessionRotationDays >= 0
        ? record.sessionRotationDays
        : null,
    sessionStartedAt: record.sessionStartedAt ?? null,
    retiredSessionIDs: record.retiredSessionIDs ?? [],
    sessionRetention:
      record.sessionRetention != null && record.sessionRetention >= 0 ? record.sessionRetention : 3,
    prompt: record.prompt ?? '',
    cron: record.cron,
    enabled: record.enabled ?? true,
    createdAt: record.createdAt,
    createdBy: record.createdBy?.sessionID ? { sessionID: record.createdBy.sessionID } : null,
    updatedAt: record.updatedAt,
    lastRunAt: record.lastRunAt ?? null,
    lastStatus: record.lastStatus ?? null,
    lastError: record.lastError ?? null,
    lastSessionID: record.lastSessionID ?? null
  }
}

/** Persist schedules atomically and serialize overlapping writes. */
export class ScheduleRegistry implements ScheduleStore {
  private readonly store: JsonStore<ScheduleData>
  private queue: Promise<unknown> = Promise.resolve()

  constructor(file: string) {
    this.store = new JsonStore(file, () => ({ version: 1, schedules: [] }))
  }

  async list(): Promise<ScheduleRecord[]> {
    const data = await this.store.read()
    return data.schedules.map(normalize)
  }

  async get(id: string): Promise<ScheduleRecord | null> {
    return (await this.list()).find((schedule) => schedule.id === id) ?? null
  }

  async create(input: CreateScheduleInput): Promise<ScheduleRecord> {
    return this.mutate((data) => {
      const now = Date.now()
      const record: ScheduleRecord = {
        id: randomUUID(),
        name: input.name,
        botID: input.botID ?? '',
        runKind: input.runKind ?? 'agent',
        toolID: input.toolID ?? null,
        toolVersion: input.toolVersion ?? null,
        toolInput: input.toolInput ?? null,
        projectID: input.projectID ?? null,
        reportSessionID: input.reportSessionID ?? null,
        reportMode: input.reportMode ?? (input.reportSessionID ? 'notify' : 'none'),
        lastReportStatus: null,
        lastReportError: null,
        notifications: [],
        sessionRotationDays: input.sessionRotationDays ?? 0,
        sessionStartedAt: null,
        retiredSessionIDs: [],
        sessionRetention: input.sessionRetention ?? 3,
        prompt: input.prompt ?? '',
        cron: input.cron,
        enabled: input.enabled ?? true,
        createdAt: now,
        createdBy: input.createdBy?.sessionID ? { sessionID: input.createdBy.sessionID } : null,
        updatedAt: now,
        lastRunAt: null,
        lastStatus: null,
        lastError: null,
        lastSessionID: null
      }
      data.schedules.push(record)
      return record
    })
  }

  async update(id: string, patch: SchedulePatch): Promise<ScheduleRecord> {
    return this.mutate((data) => {
      const index = data.schedules.findIndex((schedule) => schedule.id === id)
      if (index < 0) throw new Error('Schedule not found')
      const next: ScheduleRecord = {
        ...normalize(data.schedules[index]),
        ...patch,
        updatedAt: Date.now()
      }
      data.schedules[index] = next
      return next
    })
  }

  async remove(id: string): Promise<void> {
    await this.mutate((data) => {
      data.schedules = data.schedules.filter((schedule) => schedule.id !== id)
    })
  }

  /** Run one read-modify-write at a time so a tick and the UI cannot clobber each other. */
  private mutate<T>(change: (data: ScheduleData) => T): Promise<T> {
    const next = this.queue.then(async () => {
      const data = await this.store.read()
      const result = change(data)
      await this.store.write(data)
      return result
    })
    this.queue = next.catch(() => undefined)
    return next
  }
}
