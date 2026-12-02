import { ipcMain } from 'electron'
import {
  createProjectSchema,
  projectIDSchema,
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
  ipcMain.handle('project:create', (_event, input: unknown) =>
    createProject(services, createProjectSchema.parse(input))
  )
  ipcMain.handle('project:update', async (_event, input: unknown) => {
    const { projectID, ...patch } = updateProjectSchema.parse(input)
    const project = await services.projects.update(projectID, patch)
    return services.chatRunner.syncProject(project)
  })
  ipcMain.handle('project:remove', async (_event, input: unknown) => {
    const { id } = projectIDSchema.parse(input)
    const linked = (await services.chats.list()).filter((chat) => chat.projectID === id)
    if (linked.length > 0) {
      throw new Error('Move or delete the project’s chats before removing it')
    }
    const project = await services.projects.get(id)
    if (project) {
      await removeProjectConfig(project).catch(() => {})
    }
    return services.projects.remove(id)
  })

  ipcMain.handle('handoff:write', async (_event, input: unknown) => {
    const parsed = handoffBriefSchema.parse(input)
    await writeHandoffBrief(parsed.directory, parsed.content)
  })
}
