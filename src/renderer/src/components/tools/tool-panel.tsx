import { label } from '../../../../shared/labels'
import { HintText } from '@/components/common'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useEnabledToolPanels, type ResolvedToolPanel } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'

function PanelTab({ panel }: { panel: ResolvedToolPanel }): React.JSX.Element {
  const Icon = panel.module.icon
  const name = label(panel.module.nameKey)

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <TabsTrigger value={panel.id} aria-label={name} className="w-8 flex-none px-0">
            <Icon className="size-4" />
          </TabsTrigger>
        }
      />
      <TooltipContent>{name}</TooltipContent>
    </Tooltip>
  )
}

/** Resizable right-hand surface driven by the enabled tool panel modules. */
export function ToolPanel(): React.JSX.Element {
  const panels = useEnabledToolPanels()
  const stored = useAppStore((state) => state.toolPanelTab)
  const setTab = useAppStore((state) => state.setToolPanelTab)
  const active = panels.find((panel) => panel.id === stored) ?? panels[0] ?? null
  const Active = active?.component

  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-l border-border/60">
      {active && Active ? (
        <Tabs
          value={active.id}
          onValueChange={setTab}
          className="flex min-h-0 flex-1 flex-col gap-0"
        >
          <div className="flex h-12 shrink-0 items-center border-b border-border/60 px-3">
            <TabsList>
              {panels.map((panel) => (
                <PanelTab key={panel.id} panel={panel} />
              ))}
            </TabsList>
          </div>
          <TabsContent value={active.id} className="pane-fill">
            <Active />
          </TabsContent>
        </Tabs>
      ) : (
        <HintText>{label('tools.empty')}</HintText>
      )}
    </aside>
  )
}
