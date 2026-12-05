import { ipcMain } from 'electron'
import {
  createToolInputSchema,
  listToolsSchema,
  runToolInputSchema,
  toolIDSchema,
  updateToolInputSchema
} from '../../../shared/tool-contracts'
import type { Services } from '../../composition'

/** Register Toolbox listing, detail, create, edit, archive/restore and run. */
export function registerToolHandlers(services: Services): void {
  ipcMain.handle('tool:list', (_event, input: unknown) => {
    const parsed = listToolsSchema.parse(input)
    return services.toolbox.list(parsed)
  })
  ipcMain.handle('tool:get', (_event, input: unknown) => {
    const parsed = toolIDSchema.parse(input)
    return services.toolbox.get(parsed.id)
  })
  ipcMain.handle('tool:create', (_event, input: unknown) => {
    const parsed = createToolInputSchema.parse(input)
    return services.toolbox.create(parsed)
  })
  ipcMain.handle('tool:update', (_event, input: unknown) => {
    const parsed = updateToolInputSchema.parse(input)
    return services.toolbox.update(parsed)
  })
  ipcMain.handle('tool:archive', (_event, input: unknown) => {
    const parsed = toolIDSchema.parse(input)
    return services.toolbox.archive(parsed.id)
  })
  ipcMain.handle('tool:restore', (_event, input: unknown) => {
    const parsed = toolIDSchema.parse(input)
    return services.toolbox.restore(parsed.id)
  })
  ipcMain.handle('tool:run', (_event, input: unknown) => {
    const parsed = runToolInputSchema.parse(input)
    return services.toolbox.run(parsed)
  })
}
