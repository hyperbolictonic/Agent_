import { label } from '../../../../shared/labels'
import { HintText } from '@/components/common'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useEnabledToolPanels, type ResolvedToolPanel } from '@/plugins/use-modules'
import { useAppStore } from '@/stores/app-store'

/**
 * A folder tab on the panel's top edge: slanted shoulders, the bar's grey when
 * closed, and the column's own surface when open, so the open tab interrupts
 * the divider beneath it and reads as part of the panel.
 */
function PanelTab({ panel }: { panel: ResolvedToolPanel }): React.JSX.Element {
  const Icon = panel.module.icon
  const name = label(panel.module.nameKey)

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <TabsTrigger value={panel.id} aria-label={name} className="folder-tab">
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
    <aside className="flex h-full min-h-0 w-full flex-col">
      {active && Active ? (
        <Tabs
          value={active.id}
          onValueChange={setTab}
          className="flex min-h-0 flex-1 flex-col gap-0"
        >
          <div className="relative flex h-12 shrink-0 items-end px-3">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border/60"
            />
            <div className="relative z-10 flex min-w-0 items-end overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <TabsList className="h-auto w-max items-end gap-1 rounded-none bg-transparent px-1 pt-1 pb-0">
                {panels.map((panel) => (
                  <PanelTab key={panel.id} panel={panel} />
                ))}
              </TabsList>
            </div>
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
