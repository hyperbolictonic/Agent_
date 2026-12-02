import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'

/**
 * The native right-click menu for text: copy a selection, and the usual edit
 * commands inside inputs. A selection in the transcript offers copy and select
 * all; a click with nothing selected leaves the menu closed.
 */
export function installContextMenu(window: BrowserWindow): void {
  window.webContents.on('context-menu', (_event, params) => {
    const items: MenuItemConstructorOptions[] = []
    if (params.isEditable) {
      items.push(
        { role: 'cut', enabled: params.editFlags.canCut },
        { role: 'copy', enabled: params.editFlags.canCopy },
        { role: 'paste', enabled: params.editFlags.canPaste },
        { type: 'separator' },
        { role: 'selectAll' }
      )
    } else if (params.selectionText.trim().length > 0) {
      items.push({ role: 'copy' }, { type: 'separator' }, { role: 'selectAll' })
    }
    if (items.length === 0) return
    Menu.buildFromTemplate(items).popup({ window })
  })
}
