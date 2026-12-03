import { ipcMain } from 'electron'
import {
  terminalAttachSchema,
  terminalCreateSchema,
  terminalDetachSchema,
  terminalIDSchema,
  terminalInputSchema,
  terminalRenameSchema,
  terminalRestartSchema,
  terminalResizeSchema,
  terminalTargetSchema
} from '../../../shared/terminal-contracts'
import type { Services } from '../../composition'
import { previewTail } from '../../terminal/preview'

/** Register the PTY surface behind the terminal panel. */
export function registerTerminalHandlers(services: Services): void {
  const { tabs, io } = services.terminal

  ipcMain.handle('terminal:list', (_event, input: unknown) => {
    const parsed = terminalTargetSchema.parse(input)
    return tabs.list(parsed.target)
  })

  ipcMain.handle('terminal:ensure', async (event, input: unknown) => {
    const parsed = terminalCreateSchema.parse(input)
    return tabs.ensure(parsed.target, parsed.cols, parsed.rows, event.sender, parsed.attachID)
  })

  ipcMain.handle('terminal:create', async (event, input: unknown) => {
    const parsed = terminalCreateSchema.parse(input)
    return tabs.create(parsed.target, parsed.cols, parsed.rows, event.sender, parsed.attachID)
  })

  ipcMain.handle('terminal:attach', async (event, input: unknown) => {
    const parsed = terminalAttachSchema.parse(input)
    return tabs.attach(parsed.id, parsed.cols, parsed.rows, event.sender, parsed.attachID)
  })

  ipcMain.handle('terminal:restart', async (event, input: unknown) => {
    const parsed = terminalRestartSchema.parse(input)
    return tabs.restart(parsed.id, event.sender, parsed.attachID)
  })

  ipcMain.handle('terminal:rename', (_event, input: unknown) => {
    const parsed = terminalRenameSchema.parse(input)
    tabs.rename(parsed.id, parsed.title)
  })

  ipcMain.handle('terminal:preview', (_event, input: unknown) => {
    const parsed = terminalIDSchema.parse(input)
    const session = tabs.sessions.get(parsed.id)
    return session ? previewTail(session.snapshot().buffer) : ''
  })

  ipcMain.on('terminal:close', (_event, input: unknown) => {
    const parsed = terminalIDSchema.safeParse(input)
    if (parsed.success) tabs.close(parsed.data.id)
  })

  ipcMain.on('terminal:input', (_event, input: unknown) => {
    const parsed = terminalInputSchema.safeParse(input)
    if (parsed.success) io.input(parsed.data.id, parsed.data.data)
  })

  ipcMain.on('terminal:resize', (_event, input: unknown) => {
    const parsed = terminalResizeSchema.safeParse(input)
    if (parsed.success) io.resize(parsed.data.id, parsed.data.cols, parsed.data.rows)
  })

  ipcMain.on('terminal:detach', (event, input: unknown) => {
    const parsed = terminalDetachSchema.safeParse(input)
    if (parsed.success) io.detach(parsed.data.id, event.sender, parsed.data.attachID)
  })
}
