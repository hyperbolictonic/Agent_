import { Button } from '@/components/ui/button'
import { Columns2Icon } from 'lucide-react'
import { label } from '../../../../shared/labels'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { TerminalPaneMenu } from './terminal-pane-menu'
import type { PaneState } from './terminal-panes'

/** The compact title row that only appears once a workspace is split. */
export function TerminalPaneHeader({
  pane,
  panes,
  tabs,
  canSplit,
  onSplit,
  onMoveTab,
  onClosePane
}: {
  pane: PaneState
  panes: PaneState[]
  tabs: TerminalTabInfo[]
  canSplit: boolean
  onSplit: () => void
  onMoveTab: (id: string, paneID: string) => void
  onClosePane: (id: string) => void
}): React.JSX.Element {
  const active = tabs.find((tab) => tab.id === pane.activeID)
  const title = active?.title ?? label('terminal.noTab')
  const name = canSplit ? label('terminal.splitPane') : label('terminal.maxPanes')

  return (
    <div className="flex h-7 shrink-0 items-center gap-1 border-b border-border/60 bg-background px-2">
      <span className="min-w-0 flex-1 truncate text-[10.5px] leading-[14px]" title={title}>
        {title}
      </span>
      <Button
        variant="ghost"
        size="icon-xs"
        disabled={!canSplit}
        aria-label={name}
        title={name}
        onClick={onSplit}
      >
        <Columns2Icon />
      </Button>
      <TerminalPaneMenu
        pane={pane}
        panes={panes}
        tabs={tabs}
        canSplit={canSplit}
        onSplit={onSplit}
        onMoveTab={onMoveTab}
        onClosePane={onClosePane}
      />
    </div>
  )
}
