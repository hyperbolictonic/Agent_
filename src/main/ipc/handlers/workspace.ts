import { BrowserWindow, dialog, ipcMain, type OpenDialogOptions } from 'electron'
import { workspaceListSchema, workspacePathSchema } from '../../../shared/workspace-contracts'
import { label } from '../../../shared/labels'
import type { Services } from '../../composition'
import type { FileCapability } from '../../computer/provider'
import { requireBot } from '../require-bot'

/** Resolve the workspace files of the agent or chat an IPC input names. */
async function workspaceFiles(
  services: Services,
  input: { botID?: string; chatID?: string }
): Promise<FileCapability> {
  if (input.chatID) {
    const chat = (await services.chats.list()).find((item) => item.id === input.chatID)
    if (!chat) throw new Error('Chat not found')
    return services.workspaceForChat(chat).files
  }
  if (!input.botID) throw new Error('Provide botID or chatID')
  const bot = await requireBot(services, input.botID)
  return services.workspaceFor(bot).files
}

/** Register read-only workspace access plus the workspace-folder picker. */
export function registerWorkspaceHandlers(services: Services): void {
  ipcMain.handle('workspace:list', async (_event, input: unknown) => {
    const parsed = workspaceListSchema.parse(input)
    const files = await workspaceFiles(services, parsed)
    return files.list(parsed.path ?? '')
  })

  ipcMain.handle('workspace:read', async (_event, input: unknown) => {
    const parsed = workspaceListSchema.parse(input)
    if (!parsed.path) throw new Error('Provide a file path')
    const files = await workspaceFiles(services, parsed)
    return files.read(parsed.path)
  })

  ipcMain.handle('workspace:fileInfo', async (_event, input: unknown) => {
    const parsed = workspacePathSchema.parse(input)
    const files = await workspaceFiles(services, parsed)
    return files.info(parsed.path)
  })

  ipcMain.handle('workspace:openFile', async (_event, input: unknown) => {
    const parsed = workspacePathSchema.parse(input)
    const files = await workspaceFiles(services, parsed)
    await files.open(parsed.path)
  })

  ipcMain.handle('workspace:revealItem', async (_event, input: unknown) => {
    const parsed = workspacePathSchema.parse(input)
    const files = await workspaceFiles(services, parsed)
    await files.reveal(parsed.path)
  })

  ipcMain.handle('workspace:info', () => services.locations.info())

  ipcMain.handle('workspace:chooseFolder', async () => {
    const window = BrowserWindow.getFocusedWindow()
    const options: OpenDialogOptions = {
      title: label('settings.general.chooseFolder'),
      properties: ['openDirectory', 'createDirectory']
    }
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)
    return result.canceled ? null : (result.filePaths[0] ?? null)
  })
}
