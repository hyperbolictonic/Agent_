import { ipcMain } from 'electron'
import { createTeamSchema, teamIDSchema, updateTeamSchema } from '../../../shared/team-contracts'
import type { Services } from '../../composition'

/** Register team list, create, update, and delete handlers. */
export function registerTeamHandlers(services: Services): void {
  ipcMain.handle('team:list', () => services.teams.list())
  ipcMain.handle('team:create', async (_event, input: unknown) => {
    const parsed = createTeamSchema.parse(input)
    return services.teams.create(parsed)
  })
  ipcMain.handle('team:update', async (_event, input: unknown) => {
    const { teamID, ...patch } = updateTeamSchema.parse(input)
    return services.teams.update(teamID, patch)
  })
  ipcMain.handle('team:remove', async (_event, input: unknown) => {
    const { id } = teamIDSchema.parse(input)
    return services.teams.remove(id)
  })
}
