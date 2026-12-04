import { app, BrowserWindow, Menu, Tray, nativeImage } from 'electron'
import type { SettingsService } from './settings'

/** What the tray needs from the app shell. */
export interface BackgroundHooks {
  icon: string
  settings: SettingsService
  /** Bring the main window back, creating it if it was destroyed. */
  showWindow: () => void
}

/**
 * The opt-in background shell: while the tray preference is on, closing the
 * window hides it and the scheduler keeps running. Quitting is explicit.
 */
export class BackgroundService {
  private tray: Tray | null = null
  private keep = false
  private quitting = false

  constructor(private readonly hooks: BackgroundHooks) {}

  /** Read the saved preference and show or hide the tray to match. */
  async init(): Promise<void> {
    this.keep = (await this.hooks.settings.read()).keepRunningInTray ?? false
    this.syncTray()
  }

  get keepRunning(): boolean {
    return this.keep
  }

  /** True when closing a window should hide it instead of quitting. */
  shouldHideOnClose(): boolean {
    return this.keep && !this.quitting
  }

  markQuitting(): void {
    this.quitting = true
  }

  /** Apply a preference change; disabling while hidden brings the window back. */
  async setKeepRunning(enabled: boolean): Promise<void> {
    this.keep = enabled
    this.syncTray()
    if (!enabled && !BrowserWindow.getAllWindows().some((window) => window.isVisible())) {
      this.hooks.showWindow()
    }
  }

  private syncTray(): void {
    if (this.keep) this.createTray()
    else this.destroyTray()
  }

  private createTray(): void {
    if (this.tray) return
    const icon = nativeImage.createFromPath(this.hooks.icon)
    this.tray = new Tray(icon.resize({ width: 16, height: 16 }))
    this.tray.setToolTip('Agent_ — schedules are running')
    this.tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open Agent_', click: () => this.hooks.showWindow() },
        { type: 'separator' },
        { label: 'Quit Agent_', click: () => app.quit() }
      ])
    )
    this.tray.on('click', () => this.hooks.showWindow())
    this.tray.on('double-click', () => this.hooks.showWindow())
  }

  private destroyTray(): void {
    this.tray?.destroy()
    this.tray = null
  }
}
