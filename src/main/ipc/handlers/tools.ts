import { ipcMain } from 'electron'
import {
  checkToolInputSchema,
  createToolInputSchema,
  decideToolProposalSchema,
  listToolProposalsSchema,
  listToolsSchema,
  runToolInputSchema,
  searchToolsInputSchema,
  toolIDSchema,
  toolProposalIDSchema,
  updateToolInputSchema
} from '../../../shared/tool-contracts'
import type { Services } from '../../composition'

/** Register Toolbox listing, detail, search, check, create, edit, archive/restore, run and proposals. */
export function registerToolHandlers(services: Services): void {
  ipcMain.handle('tool:list', (_event, input: unknown) => {
    const parsed = listToolsSchema.parse(input)
    return services.toolbox.list(parsed)
  })
  ipcMain.handle('tool:search', (_event, input: unknown) => {
    const parsed = searchToolsInputSchema.parse(input)
    return services.toolbox.search(parsed)
  })
  ipcMain.handle('tool:check', (_event, input: unknown) => {
    const parsed = checkToolInputSchema.parse(input)
    return services.toolbox.check(parsed)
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
  ipcMain.handle('tool:archive', async (_event, input: unknown) => {
    const parsed = toolIDSchema.parse(input)
    // An enabled tool schedule pins this tool; deleting it must not silently
    // break a recurring job. A paused schedule does not block.
    const users = await services.scheduler.usingTool(parsed.id)
    if (users.length > 0) {
      const names = users.map((schedule) => `"${schedule.name}"`).join(', ')
      throw new Error(
        `Tool "${parsed.id}" is used by ${names}. Repoint or pause the schedule first.`
      )
    }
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
  ipcMain.handle('tool:proposals', (_event, input: unknown) => {
    const parsed = listToolProposalsSchema.parse(input)
    return services.toolbox.proposals(parsed?.status)
  })
  ipcMain.handle('tool:proposal', (_event, input: unknown) => {
    const parsed = toolProposalIDSchema.parse(input)
    return services.toolbox.proposal(parsed.id)
  })
  ipcMain.handle('tool:decideProposal', (_event, input: unknown) => {
    const parsed = decideToolProposalSchema.parse(input)
    return services.toolbox.decideProposal(parsed)
  })
}
