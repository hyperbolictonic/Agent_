import { BrowserWindow, dialog, ipcMain, type OpenDialogOptions } from 'electron'
import { workspaceListSchema } from '../../../shared/contracts'
import { label } from '../../../shared/labels'
import type { Services } from '../../composition'
import { requireBot } from '../require-bot'

/** Register read-only workspace listing plus the workspace-folder picker. */
export function registerWorkspaceHandlers(services: Services): void {
  ipcMain.handle('workspace:list', async (_event, input: unknown) => {
    const parsed = workspaceListSchema.parse(input)
    if (parsed.chatID) {
      const chat = (await services.chats.list()).find((item) => item.id === parsed.chatID)
      if (!chat) throw new Error('Chat not found')
      return services.workspaceForChat(chat).files.list(parsed.path ?? '')
    }
    if (!parsed.botID) throw new Error('Provide botID or chatID')
    const bot = await requireBot(services, parsed.botID)
    return services.workspaceFor(bot).files.list(parsed.path ?? '')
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
