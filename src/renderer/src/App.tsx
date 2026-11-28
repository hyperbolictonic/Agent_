import { useEffect } from 'react'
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

/** Render the application shell. */
export default function App(): React.JSX.Element {
  const init = useAppStore((state) => state.init)
  const settingsOpen = useAppStore((state) => state.settingsOpen)
  const sidebarView = useAppStore((state) => state.sidebarView)

  useEffect(() => {
    void init()
  }, [init])

  return (
    <TooltipProvider>
      <div
        className="flex h-svh w-full overflow-hidden"
        style={{ '--nav-width': '56px' } as React.CSSProperties}
      >
        <SidebarNav />
        <SidebarProvider className="h-svh w-auto min-w-0 flex-1">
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
