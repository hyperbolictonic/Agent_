import { app, BrowserWindow, shell } from 'electron'
import { join } from 'node:path'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import type { AppEvent } from '../shared/events'
import { createServices } from './composition'
import { registerIpc } from './ipc/router'

const services = createServices()
let mainWindow: BrowserWindow | null = null

if (is.dev) {
  app.commandLine.appendSwitch('remote-debugging-port', '9222')
}

function broadcast(event: AppEvent): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app:event', event)
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0a0a0a',
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    void shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.botfactory.app')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  services.supervisor.onEvent((event) => {
    broadcast(event)
    if (event.type === 'run.status' && event.status !== 'running') {
      void services.reports.captureRun(event.sessionID).then((captured) => {
        if (captured) broadcast({ type: 'teams.changed' })
      })
    }
  })
  services.supervisor.onStatus((status) => broadcast({ type: 'server.status', status }))

  registerIpc(services)
  createWindow()

  void services.registry
    .ensureDefault()
    .then(() => services.supervisor.start())
    .catch((error: unknown) => {
      broadcast({ type: 'error', message: error instanceof Error ? error.message : String(error) })
    })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => {
  void services.supervisor.stop()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
