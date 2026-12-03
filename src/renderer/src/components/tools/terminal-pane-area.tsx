import { cn } from 'cn'
import type { TerminalTabInfo } from '../../../../shared/terminal'
import { TerminalPaneView } from './terminal-pane-view'
import type { PaneState } from './terminal-panes'
import { paneSpanClass, usePaneGrid } from './use-pane-grid'

/** The measured pane grid; it owns the ResizeObserver for the layout breakpoint. */
export function TerminalPaneArea({
  panes,
  tabs,
  focusedPaneID,
  focusID,
  focusOrigin,
  canSplit,
  onFocusPane,
  onSplit,
  onMoveTab,
  onClosePane
}: {
  panes: PaneState[]
  tabs: TerminalTabInfo[]
  focusedPaneID: string | null
  focusID: string | null
  focusOrigin: HTMLElement | null
  canSplit: boolean
  onFocusPane: (id: string) => void
  onSplit: () => void
  onMoveTab: (id: string, paneID: string) => void
  onClosePane: (id: string) => void
}): React.JSX.Element {
  const { ref: gridRef, width, className } = usePaneGrid(panes.length)

  return (
    <div
      ref={gridRef}
      id="terminal-pane-area"
      className={cn('grid min-h-0 flex-1 gap-1 overflow-y-auto', className)}
    >
      {panes.map((pane, index) => (
        <TerminalPaneView
          key={pane.id}
          pane={pane}
          index={index}
          panes={panes}
          tabs={tabs}
          focused={pane.id === focusedPaneID}
          focusID={focusID}
          focusOrigin={focusOrigin}
          canSplit={canSplit}
          spanClass={paneSpanClass(index, panes.length, width)}
          onFocusPane={onFocusPane}
          onSplit={onSplit}
          onMoveTab={onMoveTab}
          onClosePane={onClosePane}
        />
      ))}
    </div>
  )
}
