import { ipcMain } from 'electron'
import { createRoleSchema, roleIDSchema, updateRoleSchema } from '../../../shared/role-contracts'
import type { Services } from '../../composition'

/** Register role library reads and mutations. */
export function registerRoleHandlers(services: Services): void {
  ipcMain.handle('role:list', () => services.roles.list())
  ipcMain.handle('role:create', async (_event, input: unknown) => {
    const parsed = createRoleSchema.parse(input)
    return services.roles.create(parsed)
  })
  ipcMain.handle('role:update', async (_event, input: unknown) => {
    const { id, ...patch } = updateRoleSchema.parse(input)
    return services.roles.update(id, patch)
  })
  ipcMain.handle('role:remove', async (_event, input: unknown) => {
    const { id } = roleIDSchema.parse(input)
    return services.roles.remove(id)
  })
}
