import { useEffect, useRef } from 'react'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AgentManager } from '@/components/agents'
import { SchedulesManager } from '@/components/schedules'
import { SettingsPane } from '@/components/settings'
import { ToolboxManager } from '@/components/toolbox'
import { AppSidebar, ChatWorkspace, SidebarColumnHandle, SidebarNav } from '@/components/shell'
import { NewSessionDialog } from '@/components/shell/new-session-dialog'
import { useAppStore } from '@/stores/app-store'
import { useLayoutStore } from '@/stores/layout-store'

/** Collapse the view sidebar while Settings is open and restore it on close. */
function useSettingsSidebar(
  settingsOpen: boolean,
  sidebarOpen: boolean,
  setSidebarOpen: (open: boolean) => void
): void {
  const sidebarBeforeSettings = useRef(true)
  const wasSettingsOpen = useRef(settingsOpen)
  useEffect(() => {
    if (settingsOpen && !wasSettingsOpen.current) {
      sidebarBeforeSettings.current = sidebarOpen
      setSidebarOpen(false)
    } else if (!settingsOpen && wasSettingsOpen.current && sidebarBeforeSettings.current) {
      // Only restore an open column; never override one opened while Settings closes.
      setSidebarOpen(true)
    }
    wasSettingsOpen.current = settingsOpen
  }, [settingsOpen, sidebarOpen, setSidebarOpen])
}

/** Render the application shell. */
export default function App(): React.JSX.Element {
  const init = useAppStore((state) => state.init)
  const settingsOpen = useAppStore((state) => state.settingsOpen)
  const sidebarView = useAppStore((state) => state.sidebarView)
  const setSidebarView = useAppStore((state) => state.setSidebarView)
  const toolboxShortcut = useAppStore((state) => state.toolboxShortcut)
  const thinkingTextSize = useAppStore((state) => state.thinkingTextSize)
  const toolTextSize = useAppStore((state) => state.toolTextSize)
  const replyHighlight = useAppStore((state) => state.replyHighlight)
  const sidebarWidth = useLayoutStore((state) => state.sidebarWidth)
  const sidebarOpen = useLayoutStore((state) => state.sidebarOpen)
  const setSidebarOpen = useLayoutStore((state) => state.setSidebarOpen)
  const columnResizing = useLayoutStore((state) => state.columnResizing)

  useEffect(() => {
    void init()
  }, [init])

  // Turning the shortcut off hides the Toolbox view, so a page left on it has
  // to move somewhere visible instead of rendering a hidden view. Settings is
  // spared: it is a pane over the page, and the switch that changes this lives
  // inside it, so the move waits until Settings closes (setSidebarView also
  // closes Settings, which would otherwise yank the pane away mid-toggle).
  useEffect(() => {
    if (sidebarView === 'toolbox' && !toolboxShortcut && !settingsOpen) {
      setSidebarView('sessions')
    }
  }, [sidebarView, toolboxShortcut, settingsOpen, setSidebarView])

  // Settings takes over the main column; collapse the view sidebar so it does
  // not reserve space, then restore the previous state when Settings closes.
  useSettingsSidebar(settingsOpen, sidebarOpen, setSidebarOpen)

  return (
    <TooltipProvider>
      <div
        className={`flex h-svh w-full overflow-hidden${columnResizing ? ' column-resizing' : ''}`}
        data-thinking-size={thinkingTextSize}
        data-tool-size={toolTextSize}
        data-reply-highlight={replyHighlight}
        style={
          {
            '--nav-width': '56px',
            '--top-bar-height': '48px'
          } as React.CSSProperties
        }
      >
        <SidebarNav />
        <SidebarProvider
          open={sidebarOpen}
          onOpenChange={setSidebarOpen}
          className="h-svh w-auto min-w-0 flex-1"
          style={{ '--sidebar-width': `${sidebarWidth}px` } as React.CSSProperties}
        >
          <AppSidebar />
          <SidebarInset className="h-svh overflow-hidden">
            {settingsOpen ? (
              <SettingsPane />
            ) : sidebarView === 'agents' ? (
              <AgentManager />
            ) : sidebarView === 'schedules' ? (
              <SchedulesManager />
            ) : sidebarView === 'toolbox' ? (
              <ToolboxManager />
            ) : (
              <ChatWorkspace />
            )}
          </SidebarInset>
        </SidebarProvider>
        {settingsOpen ? null : <SidebarColumnHandle />}
      </div>
      <NewSessionDialog />
    </TooltipProvider>
  )
}
