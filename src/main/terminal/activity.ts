import { BrowserWindow } from 'electron'

/** Tell every window that a shell produced output, so background tabs can mark it. */
export function broadcastTerminalActivity(id: string): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send('terminal:activity', { id })
  }
}
