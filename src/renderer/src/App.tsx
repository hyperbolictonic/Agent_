import { useEffect, useRef, useState } from 'react'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AgentManager } from '@/components/agents'
import { ChatPane } from '@/components/chat'
import { SettingsPane } from '@/components/settings'
import { AppSidebar, SidebarNav, TopBar } from '@/components/shell'
import { NewSessionDialog } from '@/components/shell/new-session-dialog'
import { ToolPanel } from '@/components/tools'
import { useAppStore } from '@/stores/app-store'
import { useLayoutStore } from '@/stores/layout-store'

/** Render the application shell. */
export default function App(): React.JSX.Element {
  const init = useAppStore((state) => state.init)
  const settingsOpen = useAppStore((state) => state.settingsOpen)
  const sidebarView = useAppStore((state) => state.sidebarView)
  const sidebarWidth = useLayoutStore((state) => state.sidebarWidth)
  const sidebarResizing = useLayoutStore((state) => state.sidebarResizing)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const sidebarBeforeSettings = useRef(true)
  const wasSettingsOpen = useRef(settingsOpen)

  useEffect(() => {
    void init()
  }, [init])

  // Settings takes over the main column; collapse the view sidebar so it does
  // not reserve space, then restore the previous state when Settings closes.
  useEffect(() => {
    if (settingsOpen && !wasSettingsOpen.current) {
      sidebarBeforeSettings.current = sidebarOpen
      setSidebarOpen(false)
    } else if (!settingsOpen && wasSettingsOpen.current) {
      setSidebarOpen(sidebarBeforeSettings.current)
    }
    wasSettingsOpen.current = settingsOpen
  }, [settingsOpen, sidebarOpen])

  return (
    <TooltipProvider>
      <div
        className={`flex h-svh w-full overflow-hidden${sidebarResizing ? ' sidebar-resizing' : ''}`}
        style={{ '--nav-width': '56px' } as React.CSSProperties}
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
            ) : (
              <>
                <TopBar />
                <ResizablePanelGroup orientation="horizontal" className="pane-fill">
                  <ResizablePanel defaultSize={72} minSize={45} className="min-h-0">
                    <ChatPane />
                  </ResizablePanel>
                  <ResizableHandle withHandle />
                  <ResizablePanel defaultSize={28} minSize={18} className="min-h-0">
                    <ToolPanel />
                  </ResizablePanel>
                </ResizablePanelGroup>
              </>
            )}
          </SidebarInset>
        </SidebarProvider>
      </div>
      <NewSessionDialog />
    </TooltipProvider>
  )
}
