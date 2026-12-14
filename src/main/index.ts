import { app, BrowserWindow, screen, shell } from 'electron'
import { join } from 'node:path'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import type { AppEvent } from '../shared/events'
import { createServices, type Services } from './composition'
import { BackgroundService } from './background'
import { installContextMenu } from './context-menu'
import { registerIpc } from './ipc/router'
import { backfillWorkspaceRepos } from './workspaces/repos'
import { registerWorkspaceProtocol, registerWorkspaceScheme } from './workspace-protocol'

// The product is Agent_ now, but the data folder keeps its old name so bots,
// chats, teams, settings and sessions saved before the rename still load.
app.setName('Agent_')
app.setPath('userData', join(app.getPath('appData'), 'bot-factory'))

// One instance per data folder. A second launch would share userData and let two
// processes race the JSON stores, the fork links and the workspace configs, so it
// exits before any of them is opened. The running instance is focused instead.
if (!app.requestSingleInstanceLock()) {
  app.exit(0)
}

registerWorkspaceScheme()

const services = createServices()
let mainWindow: BrowserWindow | null = null
let background: BackgroundService | null = null

if (is.dev) {
  // Overridable because a stale socket can hold the default port on Windows, and
  // then devtools never binds again until a reboot. AGENT_DEBUG_PORT moves it.
  app.commandLine.appendSwitch(
    'remote-debugging-port',
    process.env.AGENT_DEBUG_PORT ?? '9222'
  )
}

function broadcast(event: AppEvent): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app:event', event)
  }
}

function createWindow(): void {
  // Fit the first window to the display: on a 1280x720 desktop an 820px-tall
  // window opens taller than the screen, and Windows then restores it into a
  // cramped strip when it is maximised or un-minimised.
  const { workAreaSize } = screen.getPrimaryDisplay()
  mainWindow = new BrowserWindow({
    width: Math.min(1280, workAreaSize.width),
    height: Math.min(820, workAreaSize.height),
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0f1b20',
    icon,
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

  installContextMenu(mainWindow)

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.on('close', (event) => {
    if (!background?.shouldHideOnClose()) return
    event.preventDefault()
    mainWindow?.hide()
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

/** Bring the main window forward, creating it if the tray outlived it. */
function showWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow()
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

/** Legacy workspaces predate the git requirement; give them a repo at startup. */
async function backfillWorkspaces(services: Services): Promise<void> {
  const [bots, chats, projects] = await Promise.all([
    services.registry.list(),
    services.chats.list(),
    services.projects.list()
  ])
  await backfillWorkspaceRepos({ bots, chats, projects })
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.agentunderscore.app')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  services.supervisor.onEvent(broadcast)
  services.supervisor.onEvent((event) => services.scheduler.ticker.observe(event))
  services.supervisor.onStatus((status) => broadcast({ type: 'server.status', status }))

  // A run started in the background still needs the session list to refresh,
  // so schedule changes broadcast both the schedule event and the session one.
  services.scheduler.ticker.onChanged = () => {
    broadcast({ type: 'sessions.changed' })
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('schedules:changed')
    }
  }

  background = new BackgroundService({ icon, settings: services.settings, showWindow })
  services.settings.onKeepRunningInTray = (enabled) => void background?.setKeepRunning(enabled)
  void background.init()

  registerIpc(services)
  registerWorkspaceProtocol(services)
  createWindow()

  // A second launch decided the folder was taken and exited; bring this window
  // forward so the click that started it does something visible.
  app.on('second-instance', () => showWindow())

  void services.locations
    .ensureImages()
    .then(() => services.registry.ensureDefault())
    .then(() => backfillWorkspaces(services))
    .then(() => services.supervisor.start())
    .then(() => services.scheduler.ticker.start())
    .catch((error: unknown) => {
      broadcast({ type: 'error', message: error instanceof Error ? error.message : String(error) })
    })

  app.on('activate', showWindow)
})

app.on('before-quit', () => {
  background?.markQuitting()
  services.scheduler.ticker.stop()
  services.terminal.tabs.disposeAll()
  void services.toolboxBridge.close()
  void services.scheduleBridge.close()
  void services.mcpBridge.close()
  void services.supervisor.stop()
})

app.on('window-all-closed', () => {
  // With the tray preference on, the window closes into the tray so due
  // schedules keep running; Quit from the tray menu is the real exit.
  if (background?.keepRunning) return
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
