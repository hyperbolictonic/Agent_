import { GlobeIcon, ImageIcon, TerminalIcon } from 'lucide-react'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAppStore, type ToolPanelTab } from '@/stores/app-store'

function EmptyPane({
  icon,
  title,
  description
}: {
  icon: React.ReactNode
  title: string
  description: string
}): React.JSX.Element {
  return (
    <Empty className="h-full border-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

function TerminalPane(): React.JSX.Element {
  return (
    <EmptyPane
      icon={<TerminalIcon />}
      title="Terminal"
      description="The persistent PTY pane lands next."
    />
  )
}

function BrowserPane(): React.JSX.Element {
  return (
    <EmptyPane
      icon={<GlobeIcon />}
      title="Browser"
      description="Connect the Hypagon Gateway to drive a local Chromium."
    />
  )
}

function PreviewPane(): React.JSX.Element {
  const selectedFile = useAppStore((state) => state.selectedFile)

  if (!selectedFile) {
    return (
      <EmptyPane
        icon={<ImageIcon />}
        title="No file selected"
        description="Pick a file in Explorer to preview it."
      />
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 p-3">
      <p className="truncate text-xs text-muted-foreground">{selectedFile}</p>
      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
        Image and text previews land next.
      </div>
    </div>
  )
}

/** Resizable right-hand surface for terminal, previews, and browser. */
export function ToolPanel(): React.JSX.Element {
  const tab = useAppStore((state) => state.toolPanelTab)
  const setTab = useAppStore((state) => state.setToolPanelTab)

  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-l border-border/60">
      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as ToolPanelTab)}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <div className="flex h-12 shrink-0 items-center border-b border-border/60 px-3">
          <TabsList>
            <TabsTrigger value="terminal">Terminal</TabsTrigger>
            <TabsTrigger value="preview">Preview</TabsTrigger>
            <TabsTrigger value="browser">Browser</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="terminal" className="min-h-0 flex-1">
          <TerminalPane />
        </TabsContent>
        <TabsContent value="preview" className="min-h-0 flex-1">
          <PreviewPane />
        </TabsContent>
        <TabsContent value="browser" className="min-h-0 flex-1">
          <BrowserPane />
        </TabsContent>
      </Tabs>
    </aside>
  )
}
