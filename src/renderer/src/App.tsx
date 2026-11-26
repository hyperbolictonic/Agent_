import { useEffect } from 'react'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ChatPane } from '@/components/chat'
import { AgentRail, AppSidebar, TopBar } from '@/components/shell'
import { ToolPanel } from '@/components/tools'
import { useAppStore } from '@/stores/app-store'

/** Render the application shell. */
export default function App(): React.JSX.Element {
  const init = useAppStore((state) => state.init)

  useEffect(() => {
    void init()
  }, [init])

  return (
    <TooltipProvider>
      <div
        className="flex h-svh w-full overflow-hidden"
        style={{ '--agent-rail-width': '68px' } as React.CSSProperties}
      >
        <AgentRail />
        <SidebarProvider className="h-svh w-auto min-w-0 flex-1">
          <AppSidebar />
          <SidebarInset className="h-svh overflow-hidden">
            <TopBar />
            <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
              <ResizablePanel defaultSize={72} minSize={45} className="min-h-0">
                <ChatPane />
              </ResizablePanel>
              <ResizableHandle withHandle />
              <ResizablePanel defaultSize={28} minSize={18} className="min-h-0">
                <ToolPanel />
              </ResizablePanel>
            </ResizablePanelGroup>
          </SidebarInset>
        </SidebarProvider>
      </div>
    </TooltipProvider>
  )
}
