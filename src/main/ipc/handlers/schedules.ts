import { ipcMain } from 'electron'
import {
  createScheduleSchema,
  decideScheduleProposalSchema,
  estimateScheduleSchema,
  listScheduleProposalsSchema,
  removeScheduleSchema,
  repinScheduleProposalSchema,
  scheduleIDSchema,
  scheduleNextSchema,
  scheduleProposalIDSchema,
  scheduleReadSchema,
  updateScheduleSchema
} from '../../../shared/schedule-contracts'
import type { Services } from '../../composition'
import { nextRunAfter } from '../../schedules/cron'

/** Refuse a project the schedule cannot belong to. */
async function assertProject(
  services: Services,
  projectID: string | null | undefined
): Promise<void> {
  if (!projectID) return
  if (!(await services.projects.get(projectID))) throw new Error('Project not found')
}

/** Register schedule listing, editing, manual runs and cron previews. */
export function registerScheduleHandlers(services: Services): void {
  ipcMain.handle('schedule:list', () => services.scheduler.list())
  ipcMain.handle('schedule:create', async (_event, input: unknown) => {
    const parsed = createScheduleSchema.parse(input)
    await assertProject(services, parsed.projectID)
    return services.scheduler.create(parsed)
  })
  ipcMain.handle('schedule:update', async (_event, input: unknown) => {
    const parsed = updateScheduleSchema.parse(input)
    await assertProject(services, parsed.projectID)
    return services.scheduler.update(parsed)
  })
  ipcMain.handle('schedule:remove', async (_event, input: unknown) => {
    const parsed = removeScheduleSchema.parse(input)
    await services.scheduler.remove(parsed.id, parsed.deleteSessions)
  })
  ipcMain.handle('schedule:run', async (_event, input: unknown) => {
    const parsed = scheduleIDSchema.parse(input)
    return services.scheduler.runNow(parsed.id)
  })
  ipcMain.handle('schedule:next', (_event, input: unknown) => {
    const parsed = scheduleNextSchema.parse(input)
    try {
      return nextRunAfter(parsed.cron, Date.now())
    } catch {
      // An invalid expression is a null preview, not a transport failure.
      return null
    }
  })
  ipcMain.handle('schedule:estimate', async (_event, input: unknown) => {
    const parsed = estimateScheduleSchema.parse(input)
    return services.scheduleEstimator.estimate({ ...parsed, prompt: parsed.prompt ?? '' })
  })
  ipcMain.handle('schedule:runs', (_event, input: unknown) => {
    const parsed = scheduleIDSchema.parse(input)
    return services.scheduleLog.runs(parsed.id)
  })
  ipcMain.handle('schedule:readNotifications', async (_event, input: unknown) => {
    const parsed = scheduleReadSchema.parse(input)
    return services.scheduler.markNotificationsRead(parsed.id)
  })
  ipcMain.handle('schedule:proposals', (_event, input: unknown) => {
    const parsed = listScheduleProposalsSchema.parse(input)
    return services.scheduleProposals.list(parsed?.status)
  })
  ipcMain.handle('schedule:proposal', (_event, input: unknown) => {
    const parsed = scheduleProposalIDSchema.parse(input)
    return services.scheduleProposals.get(parsed.id)
  })
  ipcMain.handle('schedule:repinProposal', async (_event, input: unknown) => {
    const parsed = repinScheduleProposalSchema.parse(input)
    return services.scheduleProposals.repin(parsed)
  })
  ipcMain.handle('schedule:decideProposal', async (_event, input: unknown) => {
    const parsed = decideScheduleProposalSchema.parse(input)
    return services.scheduleProposals.decide(parsed)
  })
}
