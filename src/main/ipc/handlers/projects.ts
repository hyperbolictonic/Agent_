import { ipcMain } from 'electron'
import {
  createProjectSchema,
  removeProjectSchema,
  updateProjectSchema,
  type CreateProjectInput
} from '../../../shared/project-contracts'
import { handoffBriefSchema } from '../../../shared/handoff-contracts'
import type { Project } from '../../../shared/project-types'
import type { Services } from '../../composition'
import { removeProjectConfig } from '../../projects/config'
import { writeHandoffBrief } from '../../projects/handoff'

/** Write the project files, then drop the record if anything conflicts. */
async function createProject(services: Services, input: CreateProjectInput): Promise<Project> {
  const project = await services.projects.create(input)
  try {
    return await services.chatRunner.syncProject(project)
  } catch (error) {
    await services.projects.remove(project.id)
    throw error
  }
}

/** Register project list, create, update, and remove handlers. */
export function registerProjectHandlers(services: Services): void {
  ipcMain.handle('project:list', () => services.projects.list())
  ipcMain.handle('project:create', async (_event, input: unknown) => {
    const project = await createProject(services, createProjectSchema.parse(input))
    try {
      await services.mcpConfig.applyTo(project.folder)
    } catch (error) {
      console.error('[mcp] materialize failed', error)
    }
    return project
  })
  ipcMain.handle('project:update', async (_event, input: unknown) => {
    const { projectID, ...patch } = updateProjectSchema.parse(input)
    const project = await services.projects.update(projectID, patch)
    return services.chatRunner.syncProject(project)
  })
  ipcMain.handle('project:remove', async (_event, input: unknown) => {
    const parsed = removeProjectSchema.parse(input)
    const { id } = parsed
    const linked = (await services.chats.list()).filter((chat) => chat.projectID === id)

    if (parsed.deleteSessions) {
      for (const chat of linked) {
        if (chat.sessionID) await services.port.removeSession(chat.sessionID)
        await services.chats.remove(chat.id)
      }
    } else {
      // Keeping the sessions means unlinking them from the project; their
      // folders and transcripts stay, and they appear as standalone sessions.
      for (const chat of linked) await services.chats.remove(chat.id)
    }

    const project = await services.projects.get(id)
    if (project) {
      await removeProjectConfig(project).catch(() => {})
    }
    if (parsed.deleteSchedules) await services.scheduler.removeProject(id, true)
    else await services.scheduler.removeProject(id)
    return services.projects.remove(id)
  })

  ipcMain.handle('handoff:write', async (_event, input: unknown) => {
    const parsed = handoffBriefSchema.parse(input)
    await writeHandoffBrief(parsed.directory, parsed.content)
  })
}
